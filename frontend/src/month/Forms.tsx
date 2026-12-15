import { useState, useRef } from "react";
import { api, type PlotProfile } from "../lib/api";
import { Save, Plus, X } from "lucide-react";
import { t, fmt, week, number, vol } from "./lang";
import {
  methods,
  regions,
  crops,
  stages,
  soils,
  minute,
  products,
  types,
  bounds,
  issues,
  today,
  type Task,
  type Field,
} from "./plan";

function Select({
  id,
  items,
  value,
  change,
}: {
  id: string;
  items: readonly string[];
  value: string;
  change?: (v: string) => void;
}) {
  return (
    <label>
      {t(id)}
      <select
        name={id}
        defaultValue={value}
        onChange={(e) => change?.(e.target.value)}
      >
        {items.map((i) => (
          <option value={i} key={i}>
            {t(id === "billing" && i === "area" ? "land" : i)}
          </option>
        ))}
      </select>
    </label>
  );
}
function Num({
  id,
  n,
  optional = false,
}: {
  id: string;
  n?: number | null;
  optional?: boolean;
}) {
  return (
    <label>
      {t(id)}
      <input
        name={id}
        type="text"
        inputMode="decimal"
        required={!optional}
        pattern="[0-9]+([.,][0-9]+)?"
        defaultValue={n ?? ""}
        onFocus={(e) => e.target.select()}
        onInput={(e) =>
          (e.currentTarget.value = e.currentTarget.value.replace(/\s/g, ""))
        }
      />
    </label>
  );
}
export function Settings({
  f,
  save,
  remove,
  cancel,
}: {
  f: Field;
  save: (f: Field) => void;
  remove?: () => void;
  cancel?: () => void;
}) {
  const [mode, setMode] = useState(f.mode),
    [days, setDays] = useState(f.days),
    [meter, setMeter] = useState(f.meter),
    [billing, setBilling] = useState(f.billing),
    [bad, error] = useState(false);
  const [dates, setDates] = useState(f.dates.split(" ").filter(Boolean)),
    [date, setDate] = useState(today());
  const form = useRef<HTMLFormElement>(null);
  const [hint, show] = useState("");
  async function extract() {
    const node = form.current;
    if (!node) return;
    const description = String(new FormData(node).get("describe") || "").trim();
    if (description.length < 3) {
      show("invalid");
      return;
    }
    show("loading");
    try {
      const { fields: p } = await api<{ fields: Partial<PlotProfile> }>(
        "/extract",
        { method: "POST", body: JSON.stringify({ description }) },
      );
      const assign = (name: string, value?: string | number | null) => {
        const input = node.elements.namedItem(name) as
          HTMLInputElement | HTMLSelectElement | null;
        if (
          input &&
          value != null &&
          (!(input instanceof HTMLSelectElement) ||
            Array.from(input.options).some((o) => o.value === value))
        )
          input.value = String(value);
      };
      assign("region", p.location);
      assign("crop", p.crop_type);
      assign("soil", p.soil_type);
      assign("area", p.area_ha);
      assign(
        "method",
        p.irrigation_method === "Drip"
          ? "drip"
          : p.irrigation_method === "Sprinkler"
            ? "spray"
            : p.irrigation_method
              ? "furrow"
              : null,
      );
      assign("baseline", p.baseline_irrigations_per_week);
      show(Object.values(p).some((v) => v != null) ? "verify" : "insufficient");
    } catch {
      show("error");
    }
  }
  const [stage, setStage] = useState(f.stage);
  return (
    <form
      ref={form}
      className="panel"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget),
          v = (k: string) => String(data.get(k) ?? "").trim(),
          n = (k: string) => number(data, k);
        const next = {
          ...f,
          baseline: n("baseline"),
          usual: v("usual") ? n("usual") : null,
          name: v("name"),
          region: v("region"),
          crop: v("crop"),
          area: n("area"),
          soil: v("soil"),
          method: v("method"),
          stage,
          source: v("source"),
          mode,
          days,
          dates: dates.join(" "),
          start: v("start") || f.start,
          duration: mode === "always" ? f.duration : n("duration"),
          meter,
          flow: n("flow"),
          limit: v("limit") ? n("limit") : null,
          billing,
          price: n(billing === "area" ? "flat" : "tariff"),
          factor: n("factor"),
          budget: n("budget"),
          equipment: v("equipment"),
        };
        if (
          !Number.isInteger(next.baseline) ||
          next.baseline > 14 ||
          !next.name ||
          [next.area, next.flow, next.duration, next.factor].some(
            (x) => !(x > 0 && x <= 1e7),
          ) ||
          [next.limit ?? 0, next.price, next.budget].some(
            (x) => !Number.isFinite(x) || x < 0,
          ) ||
          !Number.isInteger(next.duration) ||
          minute(next.start) + next.duration > 1440 ||
          (mode === "scheduled" && !days.length) ||
          (["irregular", "turn"].includes(mode) && !dates.length)
        ) {
          error(true);
          return;
        }
        error(false);
        save(next);
      }}
    >
      <h2>{t("farm")}</h2>
      <details>
        <summary>{t("describe")}</summary>
        <label>
          {t("describe")}
          <input name="describe" maxLength={500} />
        </label>
        <button type="button" disabled={hint === "loading"} onClick={extract}>
          {t("fill")}
        </button>
        {hint && <p>{t(hint)}</p>}
      </details>
      <div className="gridForm">
        <label>
          {t("name")}
          <input
            required
            maxLength={120}
            name="name"
            defaultValue={f.name || (f.demo ? t(f.demo) : "")}
          />
        </label>
        <Select id="region" items={regions} value={f.region} />
        <Num id="area" n={f.area} />
        <Select id="crop" items={crops} value={f.crop} />
        <Select id="stage" items={stages} value={stage} change={setStage} />
        <Select id="soil" items={soils} value={f.soil} />
        <Select id="method" items={methods} value={f.method} />
        <Select
          id="source"
          items={["canal", "well", "pond", "other"]}
          value={f.source}
        />
        <Select
          id="mode"
          items={["always", "scheduled", "turn", "irregular"]}
          value={mode}
          change={setMode}
        />
      </div>
      {mode === "scheduled" && (
        <div className="line">
          {week().map((d, i) => (
            <button
              key={i}
              type="button"
              aria-pressed={days.includes(i)}
              onClick={() =>
                setDays(
                  days.includes(i) ? days.filter((x) => x !== i) : [...days, i],
                )
              }
            >
              {d}
            </button>
          ))}
        </div>
      )}
      {["turn", "irregular"].includes(mode) && (
        <div className="line">
          <label>
            {t("confirmed")}
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <button
            type="button"
            aria-label={t("add")}
            onClick={() =>
              date && !dates.includes(date) && setDates([...dates, date].sort())
            }
          >
            <Plus />
          </button>
          {dates.map((d) => (
            <button
              type="button"
              key={d}
              onClick={() => setDates(dates.filter((x) => x !== d))}
            >
              {d} <X size={16} />
            </button>
          ))}
        </div>
      )}
      <div className="gridForm">
        {mode !== "always" && (
          <>
            <label>
              {t("start")}
              <input type="time" required name="start" defaultValue={f.start} />
            </label>
            <Num id="duration" n={f.duration} />
          </>
        )}
        <Num id="flow" n={f.flow || undefined} />
        <Num id="limit" n={f.limit} optional />
        <Select
          id="billing"
          value={billing}
          items={["volume", "area"]}
          change={setBilling}
        />
        <Num
          id={billing === "area" ? "flat" : "tariff"}
          key={billing}
          n={billing === f.billing ? f.price : 0}
        />
      </div>
      <label className="check">
        <input
          type="checkbox"
          checked={meter}
          onChange={() => setMeter(!meter)}
        />
        {t("meter")}
      </label>
      <p>{t(meter ? "flowHelp" : "unmetered")}</p>
      <details>
        <summary>{t("details")}</summary>
        <div className="gridForm">
          <Num id="baseline" n={f.baseline ?? 4} />
          <Num id="usual" n={f.usual} optional />
          <Num key={stage} id="factor" n={stage === f.stage ? f.factor : 1} />
          <Num id="budget" optional n={f.budget} />
          <label>
            {t("equipment")}
            <input
              name="equipment"
              defaultValue={f.equipment}
              maxLength={150}
            />
          </label>
        </div>
        <p>{t("formula")}</p>
      </details>
      {bad && <p role="alert">{t("invalid")}</p>}
      <div className="line">
        <button className="primary">
          <Save />
          {t("save")}
        </button>
        {cancel && (
          <button type="button" onClick={cancel}>
            {t("cancel")}
          </button>
        )}
        {remove && (
          <button
            type="button"
            className="danger"
            onClick={() => confirm(t("removeLocal")) && remove()}
          >
            {t("remove")}
          </button>
        )}
      </div>
    </form>
  );
}

export function Editor({
  f,
  item,
  save,
  close,
}: {
  f: Field;
  item: Task;
  save: (e: Task) => void;
  close: () => void;
}) {
  const [e, set] = useState(item),
    [bad, error] = useState("");
  const update = (patch: Partial<Task>) => {
    error("");
    set({ ...e, ...patch });
  };
  const irrig = e.kind === "water",
    feed = e.kind === "feed",
    b = bounds(f, e);
  const [duration, setDuration] = useState(String(e.minutes)),
    [kg, setKg] = useState(String(e.kg ?? ""));
  return (
    <form
      className="panel editor"
      onSubmit={(ev) => {
        ev.preventDefault();
        const data = new FormData(ev.currentTarget);
        const next = {
          ...e,
          auto: false,
          minutes: irrig ? number(data, "minutes") : 0,
          name: String(data.get("name") ?? "").trim(),
          cost: number(data, "cost"),
          actual: data.get("measured")
            ? number(data, "measured")
            : irrig && !f.meter
              ? item.actual
              : undefined,
          kg: data.get("amount") ? number(data, "amount") : undefined,
          volume:
            irrig && item.done
              ? Number(duration) === item.minutes
                ? item.volume
                : (number(data, "minutes") * f.flow) / 60
              : undefined,
          note: String(data.get("notes") ?? "").trim(),
          verified: data.has("confirmUse"),
        };
        if (
          (item.done && next.date > today()) ||
          (irrig &&
            (!Number.isInteger(next.minutes) ||
              next.minutes <= 0 ||
              minute(next.time) + next.minutes > 1440)) ||
          (!irrig && (!feed || next.product === "other") && !next.name) ||
          (next.kg != null && !(next.kg > 0)) ||
          [next.actual ?? 0, next.kg ?? 0, next.cost].some(
            (x) => !Number.isFinite(x) || x < 0,
          )
        ) {
          error("invalid");
          return;
        }
        if (issues(f, next) || (feed && e.combo && e.product === "universal")) {
          error("blocked");
          return;
        }
        save(next);
      }}
    >
      <div className="line between">
        <h3>{t(f.tasks.some((x) => x.id === e.id) ? "edit" : "add")}</h3>
        <button type="button" onClick={close} aria-label={t("close")}>
          <X />
        </button>
      </div>
      <div className="gridForm">
        <Select
          id="type"
          items={types}
          value={e.kind}
          change={(v) => {
            setKg("");
            update({
              kind: v as Task["kind"],
              product: v === "feed" ? "lux" : undefined,
              combo: false,
              name: "",
            });
          }}
        />
        <label>
          {t("date")}
          <input
            type="date"
            min="2000-01-01"
            max="2099-12-31"
            required
            value={e.date}
            onChange={(ev) => update({ date: ev.target.value })}
          />
        </label>
        <label>
          {t("time")}
          <input
            type="time"
            required
            value={e.time}
            onChange={(ev) => update({ time: ev.target.value })}
          />
        </label>
        {irrig ? (
          <>
            <label>
              {t("minutes")}
              <input
                name="minutes"
                inputMode="numeric"
                pattern="[0-9]+"
                required
                value={duration}
                onChange={(ev) => setDuration(ev.target.value)}
              />
            </label>
            {f.meter && e.done && <Num id="measured" optional n={e.actual} />}
            {f.meter && !e.done && <small>{t("flowHelp")}</small>}
            <p>≈ {vol((f.flow * Number(duration || 0)) / 60)}</p>
          </>
        ) : (
          <>
            {feed && (
              <Select
                id="product"
                value={e.product || "other"}
                items={products}
                change={(v) => {
                  setKg("");
                  update({ product: v, name: "" });
                }}
              />
            )}
            {(!feed || e.product === "other" || !e.product) && (
              <label>
                {t("product")}
                <input
                  name="name"
                  required
                  defaultValue={e.name}
                  maxLength={120}
                />
              </label>
            )}
            {feed && !b && (
              <label>
                {t("rate")}
                <input
                  type="text"
                  key={e.product}
                  inputMode="decimal"
                  pattern="[0-9]+([.,][0-9]+)?"
                  onChange={(ev) => {
                    const rate = Number(ev.target.value.replace(",", "."));
                    setKg(
                      rate > 0 ? String(+(rate * f.area * 10).toFixed(5)) : "",
                    );
                  }}
                />
              </label>
            )}
            <label>
              {t("amount")}
              <input
                name="amount"
                inputMode="decimal"
                pattern="[0-9]+([.,][0-9]+)?"
                value={kg}
                onChange={(ev) => setKg(ev.target.value)}
              />
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={e.combo}
                onChange={() => update({ combo: !e.combo })}
              />
              {t("combo")}
            </label>
          </>
        )}
        <Num id="cost" optional n={e.cost} />
        <label>
          {t("notes")}
          <input name="notes" maxLength={240} defaultValue={item.note} />
        </label>
      </div>
      {b && (
        <div className="tip" key={e.product}>
          <strong>
            {fmt(b[0])} – {fmt(b[1])} {t("kg")}
          </strong>
          <p>{t("perLabel")}</p>
          <a
            target="_blank"
            rel="noreferrer"
            href={
              "https://fertika.com/product/dom-sad-i-ogorod/udobreniya/sad-i-ogorod/prod-" +
              (e.product === "lux" ? 21 : 0) +
              "/"
            }
          >
            {t("more")}
          </a>
          <label className="check">
            <input
              type="checkbox"
              name="confirmUse"
              defaultChecked={item.verified && item.product === e.product}
            />
            {t("confirmUse")}
          </label>
        </div>
      )}
      {bad && <p role="alert">{t(bad)}</p>}
      <button className="primary">{t("save")}</button>
    </form>
  );
}
