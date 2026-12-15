const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const ts = require("typescript");
const { createRequire } = require("node:module");
function compile(file) {
  const full = path.resolve(file);
  const { outputText } = ts.transpileModule(fs.readFileSync(full, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      jsx: ts.JsxEmit.ReactJSX,
    },
  });
  const out = {};
  const req = createRequire(full);
  Function(
    "exports",
    "require",
    outputText,
  )(out, (name) =>
    name === "../lib/api"
      ? { defaultProfile: {} }
      : name === "./lang"
        ? {
            t: (k) => k,
            vol: String,
            fmt: String,
            dateText: String,
            label: (x) => x.name,
          }
        : name === "./plan"
          ? plan
          : name === "./price"
            ? compile("src/month/price.ts")
            : req(name),
  );
  return out;
}
const plan = compile("src/month/plan.ts");
const model = compile("src/month/model.ts");
const income = model.forecast(model.assumptions, 10, 6);
assert.equal(income.people, 560);
const mixed = model.forecast({ ...model.assumptions, autoPercent: 25 }, 10, 6);
assert.equal(mixed.timeline[5].automated, 140);
assert.equal(mixed.monthly, 17400000);
assert.equal(mixed.timeline[5].subscriptions, 420 * 20000 + 140 * 30000);
const automated = model.forecast(
  { ...model.assumptions, autoPercent: 100 },
  10,
  6,
);
assert.equal(automated.paid, 58800000);
assert.equal(automated.payback, 5);
assert.equal(automated.profit, 27400000);
for (const [share, month] of [
  [0.4, 12],
  [5, 8],
  [10, 6],
]) {
  const result = model.forecast(model.assumptions, share, 6);
  assert.equal(result.payback, month);
  assert.equal(result.timeline.length, 6);
  let balance = -53000000;
  for (const row of result.timeline) {
    balance += row.monthly;
    assert.equal(row.balance, balance);
    assert.equal(row.earned, row.balance + 53000000);
  }
}
const funded = model.forecast(
  { ...model.assumptions, funding: 10000000, fundingMonth: 4 },
  10,
  6,
);
assert.equal(funded.profit, income.profit);
assert.equal(funded.payback, income.payback);
assert.equal(funded.timeline[2].cash, funded.timeline[2].balance);
assert.equal(funded.timeline[5].cash, 17800000);
const empty = { ...model.assumptions, market: 0, slots: [0, 0, 0] };
assert.equal(model.forecast(empty, 10, 6).payback, null);
assert.equal(
  model.forecast({ ...empty, slots: [1, 0, 0], rates: [42000000, 0, 0] }, 10, 6)
    .payback,
  3,
);
assert.equal(income.ads, 4800000);
assert.equal(income.sponsors, 21600000);
for (const [share, three, six] of [
  [0.4, -45360000, -29840000],
  [5, -40200000, -11800000],
  [10, -34600000, 7800000],
]) {
  const early = model.forecast(model.assumptions, share, 3);
  const late = model.forecast(model.assumptions, share, 6);
  assert.equal(early.costs, 53000000);
  assert.equal(late.costs, early.costs);
  assert.equal(early.profit, three);
  assert.equal(late.profit, six);
  assert.equal(early.monthly, early.people * 20000 + 2400000);
  assert.equal(late.monthly, late.people * 20000 + 4800000);
}
assert.equal(income.profit, income.paid + income.sponsors - income.costs);
assert.equal(model.forecast(model.assumptions, 0.4, 3).people, 11);
assert.equal(model.forecast(model.assumptions, 5, 6).people, 280);
assert.equal(model.charge(200), 0);
assert.equal(model.charge(210), 1000);
assert.throws(() => model.parseReadings("moisture\n120\n20"));
assert.throws(() => model.parseReadings("moisture\n7\nNaN"));
const readings = model.parseReadings(
  "minute,moisture\n0,19\n5,26\n10,31\n15,21",
);
const cfg = {
  auto: true,
  area: 1,
  flow: 12,
  lower: 25,
  upper: 30,
  start: 360,
  end: 390,
  limit: 8,
  readings,
};
const first = { minute: 360, used: 0, moisture: 19, on: false, index: 0 };
const second = model.step(first, cfg);
assert.equal(second.used, 1);
assert.equal(model.decision(second, cfg), "sensorContinue");
const third = model.step(second, cfg);
assert.equal(third.moisture, 31);
assert.equal(model.step(third, cfg).used, 2);
assert.equal(model.step(first, { ...cfg, auto: false }).used, 0);
assert.equal(model.step(first, { ...cfg, start: 370 }).used, 0);
assert.equal(model.step(first, { ...cfg, end: 362 }).used, 0.4);
assert.equal(model.step(first, { ...cfg, limit: 0.25 }).used, 0.25);
const {
  field,
  task,
  generate,
  dates,
  summary,
  issues,
  volume,
  weekday,
  minute,
  status,
} = plan;
const data = new Map();
global.localStorage = {
  getItem: (k) => data.get(k),
  setItem: (k, v) => data.set(k, v),
};
const { campaign, showBank } = compile("src/month/Campaign.tsx");
const f = {
  ...field(),
  method: "ditch",
  mode: "scheduled",
  days: [1, 4],
  start: "07:00",
  duration: 90,
  flow: 10,
  limit: 12,
};
const month = "2028-02";
const days = dates(month).map((date) => ({ date, need: 40 }));
assert.equal(days.length, 29);
const stamp = "2028-02-01T07:15:00";
const manual = task(days[0].date, "07:30");
f.tasks = [manual];
const planned = generate(f, days, stamp);
assert.ok(planned.includes(manual));
assert.ok(planned.length > 2);
for (const e of planned) {
  assert.ok(f.days.includes(weekday(e.date)));
  assert.ok(minute(e.time) >= 420 && minute(e.time) + e.minutes <= 510);
  assert.ok(!issues(f, e, planned));
  assert.ok(
    planned
      .filter((x) => x.date === e.date)
      .reduce((n, x) => n + volume(f, x), 0) <= 12.000001,
  );
}
f.tasks = planned;
const s = summary(f, month, days);
assert.ok(s.gap > 0);
manual.done = true;
assert.equal(summary(f, month, days).actual, 5);
assert.equal(summary(f, month, days).planned, s.planned - 5);
assert.equal(
  status(f, { kind: "feed", product: "lux", kg: 2000 }),
  "insufficient",
);
assert.equal(
  status(f, { verified: true, kind: "feed", product: "lux", kg: 2000 }),
  "high",
);
assert.equal(
  generate({ ...f, tasks: [], mode: "turn", dates: "" }, days, stamp).length,
  0,
);
assert.equal(campaign(f, 0).kind, "meter");
assert.equal(campaign({ ...f, meter: true }, 0).kind, "drip");
assert.equal(showBank({ ...f, method: "drip" }), false);
assert.equal(showBank(f), true);
assert.equal(showBank(f), false);
assert.equal(showBank({ ...f, id: "another" }), true);
const keys = Object.keys(require("../src/locales/en.json")).sort();
const { act, topicOf } = compile("src/month/agent.ts");
for (const locale of ["ru", "uz-Latn", "en"]) {
  const words = require("../src/locales/" + locale + ".json");
  for (const intent of [
    "agentPlan",
    "agentFeed",
    "agentCare",
    "agentView",
    "agentHome",
    "agentPlot",
    "agentAdd",
    "agentDone",
    "agentMove",
    "agentFlow",
    "agentFert",
    "nextQ",
    "waterQ",
  ]) {
    assert.equal(
      topicOf(words[intent].toLowerCase()),
      intent,
      locale + ":" + intent,
    );
  }
}
const field1 = { ...f, tasks: [] };
const run = (msg, field = field1, expect = "") =>
  act(msg, { f: field, month, days }, {}, expect, stamp);
const logField = {
  ...field1,
  tasks: [
    { ...task(month + "-01", "06:00"), volume: 17, done: true, cost: 500 },
    {
      ...task(month + "-02", "08:00", "feed"),
      name: "Compost",
      done: true,
      cost: 300,
    },
    { ...task(month + "-03", "08:00"), done: true, cancel: true, cost: 900 },
    { ...task(month + "-04", "09:00"), cost: 700 },
  ],
};
assert.match(run("Отчёт за месяц", logField).text, /actual · 17/);
assert.match(
  run("Сколько потратил за месяц?", logField).text,
  /promptRecorded · 800/,
);
assert.match(run("Что я уже внёс за месяц?", logField).text, /Compost/);
assert.ok(run("Составь график на месяц").proposal.after.tasks.length > 0);
assert.equal(field1.tasks.length, 0);
assert.ok(!run("Добавь полив завтра в 23:00").proposal);
const ask = run("Добавь полив");
const feeding = run("Запланируй подкормку");
const datePrompt = run("Биогумус", field1, feeding.expecting);
const scheduled = run("2028-02-06 10:30", field1, datePrompt.expecting).proposal
  .after.tasks[0];
assert.equal(scheduled.kind, "feed");
assert.equal(scheduled.name, "Биогумус");
assert.equal(scheduled.kg, undefined);
assert.ok(
  !run(
    "2028-02-06 10:30",
    { ...field1, tasks: [scheduled] },
    datePrompt.expecting,
  ).proposal,
);
assert.ok(ask.slot);
const added = run(ask.slot, field1, ask.expecting).proposal.after;
assert.equal(added.tasks.length, 1);
assert.equal(added.tasks[0].minutes, 30);
assert.ok(!run("Я полил участок", added).proposal);
assert.equal(
  run("Перенеси следующий полив 04.02 в 07:30", added).proposal.after.tasks[0]
    .date,
  "2028-02-04",
);
assert.ok(
  run("Я полил участок", { ...f, tasks: [task("2028-02-01", "07:00")] })
    .proposal.after.tasks[0].done,
);
assert.equal(run("12,5", field1, "agentFlow").proposal.after.flow, 12.5);
for (const lang of ["ru", "uz-Latn"]) {
  const d = require("../src/locales/" + lang + ".json");
  assert.deepEqual(Object.keys(d).sort(), keys);
  assert.ok(Object.values(d).every(Boolean));
  if (lang === "uz-Latn") assert.ok(!/[а-яё]/i.test(JSON.stringify(d)));
}
console.log(
  "Calendar, activity totals, campaigns and " +
    keys.length +
    " translations passed",
);
