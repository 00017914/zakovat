import {
  actionCost,
  autoSubscription,
  subscription,
  freeTokens,
  queryPrice,
} from "./price";
export const launchBudget = {
  salaryDemo: 36000000,
  hostDemo: 6000000,
  promoDemo: 8000000,
  reserveDemo: 3000000,
};
export const launchCost = Object.values(launchBudget).reduce(
  (sum, cost) => sum + cost,
  0,
);
export const assumptions = {
  market: 5600,
  autoPercent: 0,
  fundingMonth: 6,
  funding: 0,
  saving: 100,
  cost: 500,
  slots: [1, 2, 2],
  rates: [1800000, 850000, 650000],
};
export function charge(tokens: number) {
  return (
    Math.max(0, Math.ceil((tokens - freeTokens) / actionCost)) * queryPrice
  );
}
export function forecast(v: typeof assumptions, share: number, months: 3 | 6) {
  const fees = v.slots.map((n, i) => n * v.rates[i]);
  const ads = fees.reduce((a, b) => a + b, 0);
  const timeline = [];
  let balance = -launchCost;
  let paid = 0,
    sponsors = 0,
    people = 0,
    monthly = 0;
  for (let month = 1; month <= months; month++) {
    people = Math.round((((v.market * share) / 100) * month) / 6);
    const placements = month <= 3 ? ads / 2 : ads;
    const automated = Math.round((people * v.autoPercent) / 100);
    const subscriptions =
      (people - automated) * subscription + automated * autoSubscription;
    paid += subscriptions;
    sponsors += placements;
    monthly = subscriptions + placements;
    balance += monthly;
    const funding = month === v.fundingMonth ? v.funding : 0;
    timeline.push({
      month,
      people,
      automated,
      subscriptions,
      placements,
      monthly,
      balance,
      earned: paid + sponsors,
      funding,
      cash: balance + (month >= v.fundingMonth ? v.funding : 0),
    });
  }
  const payback =
    timeline.find((row) => row.balance >= 0)?.month ??
    (months === 6 && monthly > 0 ? 6 + Math.ceil(-balance / monthly) : null);
  return {
    people,
    fees,
    ads,
    paid,
    sponsors,
    costs: launchCost,
    timeline,
    payback,
    monthly,
    profit: balance,
  };
}
export function parseReadings(csv: string) {
  const lines = csv.trim().split(/\r?\n/);
  const delim = lines[0].includes(";") ? ";" : ",";
  const header = lines[0]
    .toLowerCase()
    .split(delim)
    .map((x) => x.trim());
  const col = header.indexOf("moisture");
  const values = lines.slice(col < 0 ? 0 : 1).map((line) => {
    const s = line.split(delim)[Math.max(0, col)]?.trim().replace(",", ".");
    if (!s || !/^\d+(\.\d+)?$/.test(s) || Number(s) > 100) throw Error();
    return Number(s);
  });
  if (values.length < 2 || values.length > 288) throw Error();
  return values;
}
export type Config = {
  flow: number;
  area: number;
  start: number;
  end: number;
  lower: number;
  upper: number;
  limit: number;
  auto: boolean;
  readings: number[];
};
export type Sample = {
  minute: number;
  moisture: number;
  used: number;
  on: boolean;
  index: number;
};
export function decision(s: Sample, c: Config) {
  if (
    s.minute >= 1440 ||
    (c.readings.length > 0 && s.index >= c.readings.length)
  )
    return "sensorEnd";
  if (!c.auto) return "sensorWait";
  if (s.used >= c.limit) return "sensorCap";
  if (s.minute < c.start || s.minute >= c.end) return "sensorClosed";
  if (s.moisture >= c.upper) return "sensorTarget";
  if (s.on) return "sensorContinue";
  return s.moisture <= c.lower ? "sensorDry" : "sensorHold";
}
export function step(s: Sample, c: Config): Sample {
  const reason = decision(s, c);
  if (reason === "sensorEnd") return s;
  const on = reason === "sensorDry" || reason === "sensorContinue";
  const duration = Math.min(5, 1440 - s.minute);
  const amount = on
    ? Math.min(
        c.limit - s.used,
        (c.flow * Math.min(duration, c.end - s.minute)) / 60,
      )
    : 0;
  const used = Math.min(c.limit, s.used + amount);
  const moisture = c.readings.length
    ? c.readings[Math.min(s.index + 1, c.readings.length - 1)]
    : Math.max(
        0,
        Math.min(
          100,
          s.moisture + (amount > 0 ? amount / (c.area * 10) : -0.15),
        ),
      );
  return {
    minute: s.minute + duration,
    index: s.index + 1,
    moisture,
    used,
    on:
      on && used < c.limit && moisture < c.upper && s.minute + duration < c.end,
  };
}
