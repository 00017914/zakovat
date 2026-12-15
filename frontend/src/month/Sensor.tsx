import { useEffect, useState } from "react";
import {
  Activity,
  Droplets,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
} from "lucide-react";
import { api } from "../lib/api";
import { t, fmt, label, dateText, vol } from "./lang";
import {
  clock,
  today,
  windowFor,
  request,
  dates,
  type Field,
  type Day,
} from "./plan";
import { parseReadings, decision, step, type Sample } from "./model";

function initial(start: number, readings: number[]): Sample {
  return {
    minute: start,
    index: 0,
    used: 0,
    on: false,
    moisture: readings[0] ?? 21,
  };
}
export function Sensor({ f }: { f: Field }) {
  const [days, setDays] = useState<Day[]>([]),
    [error, fail] = useState(false);
  const [running, run] = useState(false),
    [auto, toggle] = useState(true);
  const [readings, load] = useState<number[]>([]),
    [fileError, invalid] = useState(false);
  const [lower, setLower] = useState(25),
    [upper, setUpper] = useState(30);
  const [override, limitTo] = useState<number | null>(null);
  const first =
    dates(today().slice(0, 7)).find(
      (d) => d >= today() && windowFor(f, d)[1] > windowFor(f, d)[0],
    ) || today();
  const [date, choose] = useState(first);
  const [start, end] = windowFor(f, date);
  const begin = (d: string) => (f.mode === "always" ? 360 : windowFor(f, d)[0]);
  const [log, record] = useState<Sample[]>([initial(begin(first), [])]);
  const s = log[log.length - 1];
  const body = JSON.stringify(request(f, date.slice(0, 7)));
  useEffect(() => {
    let active = true;
    fail(false);
    setDays([]);
    api<Day[]>("/month", { method: "POST", body })
      .then((data) => {
        if (active) setDays(data);
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
    };
  }, [body]);
  const d = days.find((x) => x.date === date);
  const need = d ? d.need * f.factor : 4 * f.area * 10;
  const limit = Math.min(f.limit ?? Infinity, override ?? need);
  const flow = f.flow || 18;
  const config = {
    start,
    end,
    lower,
    upper,
    limit,
    auto,
    readings,
    flow,
    area: f.area,
  };
  const reason = decision(s, config);
  const finished =
    reason === "sensorEnd" || reason === "sensorCap" || s.minute >= end;
  const on = running && (reason === "sensorDry" || reason === "sensorContinue");
  function tick() {
    if (!finished)
      record((prev) => [...prev, step(prev[prev.length - 1], config)]);
  }
  useEffect(() => {
    if (!running) return;
    if (finished) {
      run(false);
      return;
    }
    const timer = setTimeout(tick, 1000);
    return () => clearTimeout(timer);
  });
  function reset(data = readings, day = date) {
    run(false);
    load(data);
    record([initial(begin(day), data)]);
    invalid(false);
  }
  async function importData(file?: File) {
    if (!file) return;
    run(false);
    try {
      if (file.size > 100000) throw Error();
      reset(parseReadings(await file.text()));
    } catch {
      invalid(true);
    }
  }
  const last = log.slice(-32);
  const points = last.map((x, i) => [
    (i * 300) / Math.max(last.length - 1, 1),
    100 - x.moisture,
  ]);
  return (
    <main className="sensor">
      <h1>{t("sensorTitle")}</h1>
      <p>{t("sensorIntro")}</p>
      <div>
        <section className="panel">
          <div className="line between">
            <strong>
              {label(f)} · {t(f.crop)}
            </strong>
            <span>
              {dateText(date)} · {clock(s.minute)}
            </span>
          </div>
          <div className="sensorDisplay">
            <div
              className="dial"
              style={{
                background:
                  "conic-gradient(#116eec " + s.moisture + "%,#dce8eb 0)",
              }}
            >
              <div>
                <Droplets />
                <b>{fmt(+s.moisture.toFixed(1))}%</b>
                <small>{t("sensorValue")}</small>
              </div>
            </div>
            <div className="pump" role="status">
              <small>
                {readings.length ? t("sensorReadings") : t("sensorDemo")}
              </small>
              <h2 className={on ? "water" : ""}>
                <Activity size={22} /> {t(on ? "sensorOn" : "sensorOff")}
              </h2>
              <p>{t(reason)}</p>
            </div>
          </div>
          <label className="range">
            {t("sensorValue")}
            <input
              type="range"
              disabled={!!readings.length}
              min={0}
              max={100}
              value={Math.round(s.moisture)}
              onChange={(e) =>
                record([
                  ...log.slice(0, -1),
                  { ...s, moisture: +e.target.value },
                ])
              }
            />
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={auto}
              onChange={() => {
                toggle(!auto);
                record([...log.slice(0, -1), { ...s, on: false }]);
              }}
            />
            {t("sensorAuto")}
          </label>
          <div className="line">
            <button
              disabled={finished || (!d && !error)}
              className="primary"
              onClick={() => run(!running)}
            >
              {running ? <Pause /> : <Play />}
              {t(running ? "sensorPause" : "sensorStart")}
            </button>
            <button
              disabled={running || finished || (!d && !error)}
              onClick={tick}
            >
              <SkipForward size={17} />
              {t("sensorStep")}
            </button>
            <button onClick={() => reset()}>
              <RotateCcw size={17} />
              {t("sensorReset")}
            </button>
          </div>
          <div className="stats">
            <div>
              <small>{t("sensorUsed")}</small>
              <strong>{vol(s.used)}</strong>
            </div>
            <div>
              <small>{t("sensorRecommendation")}</small>
              <strong>{d || error ? vol(need) : "—"}</strong>
            </div>
            <div>
              <small>{t("window")}</small>
              <strong>
                {clock(start)}–{clock(end)}
              </strong>
            </div>
          </div>
          <small>
            {error
              ? t("sensorModel")
              : d?.source === "Open-Meteo"
                ? d.source
                : d
                  ? t(d.source)
                  : t("loading")}
          </small>
          <small>{t("sensorNotes")}</small>
        </section>
        <details className="panel">
          <summary>{t("settingsSimple")}</summary>
          <label>
            {t("date")}
            <input
              type="date"
              min="2000-01-01"
              max="2099-12-31"
              value={date}
              onChange={(e) => {
                const day = e.target.value;
                if (!/^20\d\d-\d\d-\d\d$/.test(day)) return;
                choose(day);
                limitTo(null);
                reset(readings, day);
              }}
            />
          </label>
          {start === end && <p role="alert">{t("sensorChoose")}</p>}
          <label className="range">
            {t("sensorLower")} · {lower}
            <input
              type="range"
              min={1}
              max={upper - 1}
              value={lower}
              onChange={(e) => setLower(+e.target.value)}
            />
          </label>
          <label className="range">
            {t("sensorUpper")} · {upper}
            <input
              type="range"
              min={lower + 1}
              max={100}
              value={upper}
              onChange={(e) => setUpper(+e.target.value)}
            />
          </label>
          <p>
            {t("flow")} · {fmt(flow)}
            {!f.flow && " · " + t("sensorNoFlow")}
          </p>
          <label>
            {t("sensorLimit")}
            <input
              type="number"
              min={0}
              max={need}
              step="any"
              value={override ?? ""}
              placeholder={String(+limit.toFixed(3))}
              onChange={(e) => {
                limitTo(
                  e.target.value === ""
                    ? null
                    : Math.max(0, Math.min(need, +e.target.value)),
                );
                reset();
              }}
            />
          </label>
          <details>
            <summary>{t("sensorImport")}</summary>
            <p>{t("sensorFormat")}</p>
            <a
              download="sensor.csv"
              href="data:text/csv;charset=utf-8,moisture%0A19%0A22%0A26%0A31%0A32%0A28%0A24"
            >
              {t("sensorExample")}
            </a>
            <input
              aria-label={t("sensorImport")}
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => {
                void importData(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            {fileError && <p role="alert">{t("sensorBad")}</p>}
          </details>
          {readings.length > 0 && (
            <>
              <p>
                {t("sensorFileLimit")} ·{" "}
                {Math.min(s.index + 1, readings.length)}/{readings.length}
              </p>
              <button onClick={() => reset([])}>{t("sensorDemo")}</button>
            </>
          )}
        </details>
      </div>
      <details className="panel">
        <summary>{t("sensorHistory")}</summary>
        <svg
          role="img"
          aria-label={t("sensorValue")}
          viewBox="-3 -3 306 106"
          style={{ width: "100%", height: 170 }}
          preserveAspectRatio="none"
        >
          <rect
            y={100 - upper}
            width="300"
            height={upper - lower}
            fill="#dcf3e3"
          />
          <polyline
            points={points.map((x) => x.join(",")).join(" ")}
            stroke="#1175a1"
            fill="none"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
          {points.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={1.6} fill="#1175a1" />
          ))}
        </svg>
        <div className="line between">
          {last.slice(-5).map((x) => (
            <div key={x.index}>
              <small>{clock(x.minute)}</small>
              <b>{fmt(+x.moisture.toFixed(1))}%</b>
              <small>{vol(x.used)}</small>
            </div>
          ))}
        </div>
      </details>
    </main>
  );
}
