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
        ? {}
        : name === "./plan"
          ? plan
          : req(name),
  );
  return out;
}
const plan = compile("src/month/plan.ts");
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
