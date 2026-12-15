import { defaultProfile, type SavedPlot } from "../lib/api";
export type Day = { date: string; need: number; rain: number; source: string };
export type Task = {
  scheduled?: { date: string; time: string };
  verified?: boolean;
  id: string;
  kind: "water" | "feed" | "care";
  date: string;
  time: string;
  minutes: number;
  name: string;
  kg?: number;
  cost: number;
  combo: boolean;
  actual?: number;
  done: boolean;
  cancel?: boolean;
  auto?: boolean;
  product?: string;
  volume?: number;
  note?: string;
};
export type Field = {
  baseline?: number;
  usual?: number | null;
  id: string;
  name: string;
  region: string;
  area: number;
  crop: string;
  soil: string;
  method: string;
  source: string;
  meter: boolean;
  flow: number;
  mode: string;
  days: number[];
  dates: string;
  start: string;
  duration: number;
  limit: number | null;
  stage: string;
  factor: number;
  billing: string;
  price: number;
  budget: number;
  equipment: string;
  tasks: Task[];
  made: string[];
  demo?: string;
};
export const uid = () =>
  crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join("-");
export const pad = (n: number) => String(n).padStart(2, "0");
export const clock = (n: number) => pad(Math.floor(n / 60)) + ":" + pad(n % 60);
export const minute = (v: string) =>
  Number(v.slice(0, 2)) * 60 + Number(v.slice(3, 5));
export const now = () => new Date(Date.now() + 5 * 3600000).toISOString();
export const today = () => now().slice(0, 10);
export const weekday = (date: string) =>
  (new Date(date + "T12:00:00Z").getUTCDay() + 6) % 7;
export const changeMonth = (month: string, n: number) =>
  new Date(Date.UTC(+month.slice(0, 4), +month.slice(5) + n - 1, 1))
    .toISOString()
    .slice(0, 7);
export const dates = (month: string) =>
  Array.from(
    {
      length: new Date(
        Date.UTC(+month.slice(0, 4), +month.slice(5), 0),
      ).getUTCDate(),
    },
    (_, i) => month + "-" + pad(i + 1),
  );
export const methods = ["ditch", "furrow", "drip", "spray", "other"];
export const crops = [
  "Tomato",
  "Cucumber",
  "Cotton",
  "Wheat",
  "Orchard",
  "Greenhouse greens",
  "Urban lawn / park",
];
export const regions = [
  "Tashkent",
  "Samarkand",
  "Bukhara",
  "Namangan",
  "Andijan",
  "Fergana",
  "Karshi",
  "Nukus",
  "Almaty",
  "Bishkek",
  "Dushanbe",
];
export const soils = ["Loamy", "Sandy", "Clay"];
export const stages = ["unknown", "young", "growing", "flower", "ripe"];
export const types = ["water", "feed", "care"] as const;
export const products = [
  "lux",
  "universal",
  "urea",
  "ammonium",
  "potassium",
  "mono",
  "superphosphate",
  "ammophos",
  "humus",
  "compost",
  "other",
];
export const task = (
  date: string,
  time: string,
  kind: Task["kind"] = "water",
): Task => ({
  id: uid(),
  date,
  time,
  kind,
  minutes: 30,
  name: "",
  cost: 0,
  combo: false,
  done: false,
});
export function field(p?: SavedPlot): Field {
  return {
    baseline: p?.baseline_irrigations_per_week ?? 4,
    usual: p?.baseline_water_per_event_m3,
    id: uid(),
    name: p?.name ?? "",
    region: p?.location ?? "Tashkent",
    area: p?.area_ha ?? 1,
    crop: p?.crop_type ?? "Tomato",
    soil: p?.soil_type ?? "Loamy",
    method:
      p?.irrigation_method === "Drip"
        ? "drip"
        : p?.irrigation_method === "Sprinkler"
          ? "spray"
          : "furrow",
    source: "canal",
    meter: false,
    flow: 0,
    mode: "always",
    days: [0, 1, 2, 3, 4, 5, 6],
    dates: "",
    start: "06:00",
    duration: 180,
    limit: null,
    stage: "unknown",
    factor: 1,
    billing: "volume",
    price: p?.cost_per_m3 ?? 0,
    budget: 0,
    equipment: "",
    tasks: [],
    made: [],
  };
}
export function demos() {
  const first = {
    ...field(),
    demo: "qibray",
    flow: 18,
    area: 0.25,
    billing: "area",
    method: "ditch",
  };
  const date = today().slice(0, 8) + "01";
  first.tasks = [
    { ...task(date, "06:00"), done: true, minutes: 40, volume: 12 },
    {
      ...task(date, "06:00", "feed"),
      product: "humus",
      combo: true,
      done: true,
    },
  ];
  return [
    first,
    {
      ...field(),
      demo: "dry",
      region: "Nukus",
      crop: "Cotton",
      method: "ditch",
      flow: 10,
      mode: "scheduled",
      days: [1, 4],
      duration: 90,
      start: "07:00",
    },
  ];
}
export function request(f: Field, month: string) {
  return {
    ...defaultProfile,
    baseline_irrigations_per_week: f.baseline ?? 4,
    baseline_water_per_event_m3: f.usual ?? null,
    cost_per_m3: f.billing === "area" ? 0 : f.price,
    name: f.name || "Demo",
    location: f.region,
    crop_type: f.crop,
    crop_types: [f.crop],
    area_unit: "ha",
    area_value: f.area,
    area_ha: f.area,
    soil_type: f.soil,
    irrigation_method:
      f.method === "drip"
        ? "Drip"
        : f.method === "spray"
          ? "Sprinkler"
          : "Flood / furrow",
    month,
  };
}
export function windowFor(f: Field, date: string) {
  if (f.mode === "always") return [0, 1440];
  const ok =
    f.mode === "scheduled"
      ? f.days.includes(weekday(date))
      : f.dates.split(/[\s,]+/).includes(date);
  const start = minute(f.start);
  return [start, ok ? Math.min(1440, start + f.duration) : start];
}
export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
export const volume = (f: Field, e: Task) =>
  e.actual ?? e.volume ?? (e.minutes * f.flow) / 60;
export const irrigation = (e: Task) => e.kind === "water" && !e.cancel;
export function issues(f: Field, e: Task, list = f.tasks) {
  if (e.cancel || e.done) return false;
  const same = list.filter(
    (o) => o.id !== e.id && o.date === e.date && irrigation(o),
  );
  if (e.kind !== "water")
    return (
      e.combo &&
      !same.some(
        (o) =>
          minute(o.time) <= minute(e.time) &&
          minute(e.time) < minute(o.time) + o.minutes,
      )
    );
  const [lo, hi] = windowFor(f, e.date),
    t = minute(e.time);
  return (
    !f.flow ||
    t < lo ||
    t + e.minutes > hi ||
    same.some(
      (o) => minute(o.time) < t + e.minutes && minute(o.time) + o.minutes > t,
    ) ||
    (f.limit != null &&
      sum(same.map((o) => volume(f, o))) + volume(f, e) > f.limit + 1e-7)
  );
}
export function capacity(f: Field, date: string) {
  const [a, b] = windowFor(f, date);
  return Math.min(f.limit ?? Infinity, ((b - a) * f.flow) / 60);
}
export function generate(f: Field, days: Day[], stamp = now()) {
  if (!days.length || !f.flow) return f.tasks;
  const month = days[0].date.slice(0, 7),
    current = stamp.slice(0, 10);
  const result = f.tasks.filter(
    (e) =>
      !(
        e.auto &&
        !e.done &&
        !e.cancel &&
        e.date.startsWith(month) &&
        e.date >= current
      ),
  );
  let balance = 0;
  for (const d of days) {
    if (d.date < current) continue;
    const [a, b] = windowFor(f, d.date);
    const booked = result
      .filter((e) => irrigation(e) && e.date === d.date)
      .sort((x, y) => x.time.localeCompare(y.time));
    const used = sum(booked.map((e) => volume(f, e)));
    balance += d.need * f.factor - used;
    let left = (f.limit ?? Infinity) - used;
    const earliest = d.date === current ? minute(stamp.slice(11, 16)) + 1 : 0;
    let start = Math.max(a, earliest);
    const slots: number[][] = [];
    for (const e of booked) {
      const t = minute(e.time);
      if (t > start) slots.push([start, Math.min(t, b)]);
      start = Math.max(start, t + e.minutes);
    }
    if (start < b) slots.push([start, b]);
    if (f.mode === "always") {
      const morning = slots.find(([x, y]) => x <= 360 && y > 360);
      if (morning) {
        const [x, y] = morning;
        slots.splice(slots.indexOf(morning), 1, [360, y], [x, 360]);
      }
    }
    for (const [x, y] of slots) {
      const minutes = Math.min(
        y - x,
        Math.floor((left * 60) / f.flow + 1e-8),
        Math.round((balance * 60) / f.flow),
      );
      if (minutes <= 0) continue;
      const amount = (minutes * f.flow) / 60;
      result.push({ ...task(d.date, clock(x)), minutes, auto: true });
      balance -= amount;
      left -= amount;
    }
  }
  return result;
}
export function summary(f: Field, month: string, days: Day[], stamp = now()) {
  const events = f.tasks
    .filter((e) => e.date.startsWith(month) && !e.cancel)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const water = events.filter(irrigation),
    done = events.filter((e) => e.done);
  const need = sum(days.map((d) => d.need * f.factor));
  const available = sum(dates(month).map((date) => capacity(f, date)));
  const planned = sum(water.filter((e) => !e.done).map((e) => volume(f, e)));
  const actual = sum(water.filter((e) => e.done).map((e) => volume(f, e)));
  const next = events.find(
    (e) => !e.done && e.date + "T" + e.time >= stamp.slice(0, 16),
  );
  let unmet = 0;
  for (const d of days) {
    const [start, end] = windowFor(f, d.date);
    const minutes = Math.max(
      0,
      end -
        Math.max(
          start,
          d.date === stamp.slice(0, 10) ? minute(stamp.slice(11, 16)) + 1 : 0,
        ),
    );
    const supplied = sum(
      water.filter((e) => e.date === d.date && e.done).map((e) => volume(f, e)),
    );
    const potential =
      d.date < stamp.slice(0, 10)
        ? 0
        : Math.min(
            (minutes * f.flow) / 60,
            Math.max(0, (f.limit ?? Infinity) - supplied),
          );
    if (d.date >= stamp.slice(0, 10))
      unmet = Math.max(0, unmet + d.need * f.factor - supplied - potential);
  }
  const gap = Math.max(need - available, unmet);
  return {
    events,
    water,
    done,
    need,
    planned,
    actual,
    available,
    gap: Math.max(0, gap),
    next,
    conflicts: events.filter((e) => issues(f, e)).length,
  };
}
export function bounds(f: Field, e: Task) {
  if (e.kind !== "feed" || !["Tomato", "Cucumber"].includes(f.crop)) return;
  const area = f.area * 10;
  if (e.product === "lux") return [2 * area, 10 * area];
  if (e.product === "universal" && !e.combo)
    return f.crop === "Tomato"
      ? [60 * area, 80 * area]
      : [120 * area, 160 * area];
}
export function status(f: Field, e: Task) {
  const b = bounds(f, e);
  return !e.verified || !b || e.kg == null
    ? "insufficient"
    : e.kg < b[0]
      ? "low"
      : e.kg > b[1]
        ? "high"
        : "normal";
}
