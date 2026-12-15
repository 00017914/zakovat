import { useEffect, useState } from "react";
import {
  Droplets,
  Sprout,
  Flower2,
  Plus,
  Check,
  CalendarDays,
  AlertTriangle,
  ChevronRight,
  CloudSun,
} from "lucide-react";
import { Assistant } from "./Assistant";
import { api, type RecommendationResult } from "../lib/api";
import { Bank, showBank } from "./Campaign";
import { Totals, Nutrition } from "./Overview";
import { Editor } from "./Forms";
import { t, fmt, vol, dateText, week, product } from "./lang";
import {
  summary,
  request,
  dates,
  types,
  volume,
  issues,
  generate,
  today,
  now,
  task,
  weekday,
  windowFor,
  clock,
  sum,
  status,
  type Day,
  type Task,
  type Field,
} from "./plan";

const icons = { water: Droplets, feed: Sprout, care: Flower2 };
type Props = {
  create: (f: Field) => boolean;
  f: Field;
  month: string;
  tab: number;
  update: (f: Field) => boolean;
  go: (n: number, keepAgent?: boolean) => void;
  queued: string;
  consumed: () => void;
  simple?: boolean;
  chat: boolean;
  close: () => void;
  lang: string;
};
export function Planner({
  create,
  f,
  month,
  tab,
  update,
  go,
  queued,
  consumed,
  simple = false,
  chat,
  close,
  lang,
}: Props) {
  const calendar = dates(month),
    current = today(),
    stamp = now().slice(0, 16);
  const [date, choose] = useState(
    current.startsWith(month) ? current : calendar[0],
  );
  const [editor, edit] = useState<Task | null>(null),
    [bank, popup] = useState(false);
  const [days, set] = useState<Day[]>([]),
    [error, warn] = useState(false),
    [retry, reload] = useState(0);
  const tipKey = "suvpilot.tip." + f.id + "." + month + "." + lang;
  const [lastTip, rememberTip] = useState(() => sessionStorage.getItem(tipKey));
  useEffect(() => rememberTip(sessionStorage.getItem(tipKey)), [tipKey]);
  const [notice, notify] = useState("");
  const body = JSON.stringify(request(f, month));
  useEffect(() => {
    let active = true;
    set([]);
    warn(false);
    api<Day[]>("/month", { method: "POST", body })
      .then((d) => {
        if (active) set(d);
      })
      .catch(() => {
        if (active) warn(true);
      });
    return () => {
      active = false;
    };
  }, [body, retry]);
  const [demoReady, markReady] = useState(false);
  useEffect(() => {
    if (days.length) markReady(true);
    if (
      !simple ||
      !days.length ||
      days[0].date.slice(0, 7) !== month ||
      f.made.includes(month) ||
      f.tasks.some((x) => x.date.startsWith(month) && !x.done)
    )
      return;
    const tasks = generate(f, days);
    if (tasks.length > f.tasks.length)
      update({ ...f, tasks, made: [...f.made, month] });
  }, [simple, days, month, f]);
  const s = summary(f, month, days);
  const {
    events,
    water,
    done,
    need,
    planned,
    actual,
    available,
    gap,
    next,
    conflicts,
  } = s;
  const made = f.made.includes(month),
    past = month < current.slice(0, 7);
  const [list, showList] = useState(true);
  const overdue = events.filter(
    (e) => !e.done && e.date + "T" + e.time < stamp,
  ).length;
  const forecast = days.filter((d) => d.source === "Open-Meteo").length;
  const sample = days.some((d) => d.source === "sample");
  const counts = types.map(
    (kind) => events.filter((e) => e.kind === kind).length,
  );
  const previous = new Date(Date.parse(month + "-01") - 30 * 86400000)
    .toISOString()
    .slice(0, 10);
  const used = sum(
    f.tasks
      .filter(
        (e) =>
          e.kind === "water" &&
          e.done &&
          !e.cancel &&
          e.date >= previous &&
          e.date < month + "-01",
      )
      .map((e) => volume(f, e)),
  );
  const groups = new Map<string, number>();
  for (const e of events)
    if (e.kind === "care" && e.kg != null) {
      const key = product(e) + " · " + t(e.done ? "done" : "left");
      groups.set(key, (groups.get(key) || 0) + e.kg);
    }
  const show = (e: Task) =>
    [
      t(e.kind),
      product(e),
      dateText(e.date),
      e.time,
      e.kind === "water"
        ? vol(volume(f, e))
        : e.kg != null
          ? fmt(e.kg) + " " + t("kg")
          : "",
      e.combo ? t("combo") : "",
    ]
      .filter(Boolean)
      .join(" · ");
  const tips = [
    ...(used && actual !== used
      ? [t("historyWater") + " · " + vol(used) + ". " + t("historyTip")]
      : []),
    ...(counts[2]
      ? [
          t("care") +
            " · " +
            done.filter((e) => e.kind === "care").length +
            " / " +
            counts[2] +
            ". " +
            t("careTip"),
        ]
      : []),
    ...(f.stage !== "unknown"
      ? [t(f.stage) + " × " + fmt(f.factor) + ". " + t("checkStage")]
      : []),
    ...(conflicts
      ? [t("conflict") + " · " + conflicts + ". " + t("review")]
      : []),
    ...(overdue ? [t("overdue") + " · " + overdue + ". " + t("reminder")] : []),
    ...(days.length
      ? [
          gap > 0
            ? t("gap") + " · " + vol(gap) + ". " + t("notEnough")
            : t("difference") +
              " · " +
              vol(planned + actual - need) +
              ". " +
              (planned + actual > need ? t("moreWater") : t("balance")),
        ]
      : []),
    ...events
      .filter((e) => e.kind === "feed")
      .map(
        (e) => dateText(e.date) + " · " + product(e) + " — " + t(status(f, e)),
      ),
    ...(counts[1] ? [t("check")] : []),
  ];
  const facts = [
    t("area") + " " + fmt(f.area),
    t("flow") + " " + fmt(f.flow),
    t("budget") + " " + fmt(f.budget),
    t("equipment") + " " + f.equipment,
    t("forecast") + " " + fmt(forecast) + " " + t("days"),
    sample ? t("sample") : t("climate"),
    dateText(month + "-01", { month: "long", year: "numeric" }),
    t(f.region),
    t(f.crop),
    t(f.stage),
    t(f.soil),
    t(f.method),
    t(f.source),
    t(f.mode),
    t("need") + " " + (days.length ? vol(need) : t("insufficient")),
    t("available") + " " + vol(available),
    t("planned") + " " + vol(planned),
    t("actual") + " " + vol(actual),
    t("historyWater") + " " + vol(used),
    ...types.map(
      (k, i) =>
        t(k) +
        " " +
        counts[i] +
        " " +
        t("done") +
        " " +
        done.filter((e) => e.kind === k).length,
    ),
    next ? show(next) : t("empty"),
    ...tips,
  ]
    .join(". ")
    .slice(0, 5500);
  function save(e: Task) {
    const tasks = f.tasks.some((x) => x.id === e.id)
      ? f.tasks.map((x) => (x.id === e.id ? e : x))
      : [...f.tasks, e];
    update({ ...f, tasks });
    edit(null);
    notify("saved");
    if (e.date.startsWith(month)) choose(e.date);
  }
  function build() {
    const tasks = generate(f, days);
    const fresh = tasks
      .filter((e) => e.auto && !f.tasks.includes(e))
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    if (!fresh.length) {
      if (tasks.length !== f.tasks.length) {
        update({ ...f, tasks, made: f.made.filter((m) => m !== month) });
      }
      notify("noSlots");
      go(1);
      return;
    }
    update({ ...f, tasks, made: Array.from(new Set([...f.made, month])) });
    choose(fresh[0].date);
    notify("savedPlan");
    showList(true);
    edit(null);
    go(1);
    if (showBank(f)) popup(true);
  }
  const primary =
    (made || water.some((e) => !e.done)) && tab === 0 ? (
      <button
        className="primary"
        onClick={() => {
          showList(true);
          go(1);
        }}
      >
        {t("view")}
        <ChevronRight />
      </button>
    ) : past ? (
      <p>{t("past")}</p>
    ) : !f.flow ? (
      <button className="primary" onClick={() => go(2)}>
        {t("noFlow")}
      </button>
    ) : (
      <button className="primary" disabled={!days.length} onClick={build}>
        <CalendarDays />
        {t(made ? "redo" : "create")}
      </button>
    );
  const metrics = (
    <div className="metrics">
      {types.map((kind, i) => {
        const Icon = icons[kind];
        return (
          <div key={kind} className={kind}>
            <Icon />
            <strong>{counts[i]}</strong>
            <span>{t(kind)}</span>
            <small>
              {t("planQty")} ·{" "}
              {events.filter((e) => e.kind === kind && !e.done).length}
              <br />
              {t("done")} · {done.filter((e) => e.kind === kind).length}
            </small>
          </div>
        );
      })}
    </div>
  );
  function complete(e: Task) {
    if (e.kind !== "water") {
      save({ ...e, done: !e.done });
      return;
    }
    if (e.done) {
      save({
        ...e,
        ...e.scheduled,
        scheduled: undefined,
        done: false,
        actual: undefined,
        volume: undefined,
      });
      return;
    }
    const when = now().slice(0, 16);
    const early = e.date + "T" + e.time > when;
    if (early && !confirm(t("early"))) return;
    save({
      ...e,
      auto: false,
      done: true,
      volume: volume(f, e),
      ...(early
        ? {
            scheduled: { date: e.date, time: e.time },
            date: when.slice(0, 10),
            time: when.slice(11),
          }
        : {}),
    });
  }
  function row(e: Task, history = false) {
    if (!history && editor?.id === e.id && list)
      return (
        <Editor
          key={e.id}
          f={f}
          item={editor}
          save={save}
          close={() => edit(null)}
        />
      );
    const Icon = icons[e.kind];
    return (
      <article
        key={e.id}
        className={
          "event " +
          (e.cancel || e.done ? "done" : issues(f, e) ? "problem" : e.kind)
        }
      >
        <strong>
          <Icon />
          {show(e)}{" "}
          {e.done
            ? t("done")
            : e.cancel
              ? t("cancelled")
              : issues(f, e)
                ? t("conflict")
                : ""}
        </strong>
        {simple && e.kind === "water" && (
          <small>
            {fmt(e.minutes)} {t("waterMinutes")}
          </small>
        )}
        {!simple && e.kind === "water" && (
          <p>
            {fmt(e.minutes)} {t("waterMinutes")} · {t(f.method)} · {t(f.source)}
          </p>
        )}
        {e.scheduled && (
          <small>
            {t("original")} · {dateText(e.scheduled.date)} {e.scheduled.time}
          </small>
        )}
        {e.note && <p>{e.note}</p>}
        {e.cost > 0 && (
          <small>
            {t("cost")} · {fmt(e.cost)}
          </small>
        )}
        {!history && (
          <div className="line">
            <button
              className={
                e.kind === "water" && !e.done ? "primary complete" : ""
              }
              disabled={
                e.kind !== "water" && !e.done && e.date + "T" + e.time > stamp
              }
              onClick={() => complete(e)}
            >
              <Check size={16} />
              {t(e.done ? "undo" : e.kind === "water" ? "watered" : "done")}
            </button>
            <button
              onClick={() => {
                choose(e.date);
                edit(e);
              }}
            >
              {t("edit")}
            </button>
            {!e.done && (
              <button onClick={() => save({ ...e, cancel: true })}>
                {t("cancel")}
              </button>
            )}
          </div>
        )}
      </article>
    );
  }
  return (
    <>
      {simple ? (
        <section className="panel shortPlan">
          <h2>{t("schedule")}</h2>
          <p>{t("planShort")}</p>
          {error ? (
            <button onClick={() => reload(retry + 1)}>{t("retry")}</button>
          ) : !days.length ? (
            <p>{t("loading")}</p>
          ) : null}
          {water
            .filter((e) => !e.done)
            .sort(
              (a, b) =>
                Number(a.date + "T" + a.time < stamp) -
                Number(b.date + "T" + b.time < stamp),
            )
            .slice(0, 2)
            .map((e) => row(e))}
          {!water.some((e) => !e.done) &&
            (made ? <p>{t("noPending")}</p> : primary)}
          <div className="line">
            <button onClick={() => go(1)}>{t("moreDemo")}</button>
            <button onClick={() => go(2)}>{t("settingsSimple")}</button>
          </div>
        </section>
      ) : (
        tab !== 2 && (
          <>
            {error ? (
              <p role="alert">
                {t("error")}{" "}
                <button onClick={() => reload(retry + 1)}>{t("retry")}</button>
              </p>
            ) : !days.length ? (
              <p role="status">{t("loading")}</p>
            ) : null}
            {tab === 0 ? (
              <>
                <section className="hero">
                  <div>
                    <span>
                      <Droplets />
                      {t("need")}
                    </span>
                    <h1>{days.length ? "≈ " + vol(need) : "—"}</h1>
                    <p>
                      <CloudSun />
                      {t("forecast")} · {forecast} {t("days")}
                    </p>
                    <small>
                      {sample
                        ? t("sample")
                        : days.length > forecast
                          ? t("climate")
                          : ""}
                    </small>
                  </div>
                  <div className="heroAction">{primary}</div>
                </section>
                <div className="line shortcuts">
                  <button
                    onClick={() =>
                      document
                        .getElementById("month-calculation")
                        ?.scrollIntoView()
                    }
                  >
                    <Droplets />
                    {t("monthly")}
                  </button>
                  <button
                    onClick={() =>
                      document.getElementById("nutrition")?.scrollIntoView()
                    }
                  >
                    <Sprout />
                    {t("calcFeed")}
                  </button>
                  <button
                    onClick={() => {
                      showList(true);
                      go(1);
                    }}
                  >
                    <CalendarDays />
                    {t("schedule")}
                  </button>
                </div>
                {metrics}
                {!next && <p>{t("noPending")}</p>}
                {next && (
                  <button
                    className="upcoming"
                    onClick={() => {
                      choose(next.date);
                      showList(false);
                      go(1);
                    }}
                  >
                    <CalendarDays />
                    <span>
                      <small>{t("next")}</small>
                      {show(next)}
                    </span>
                    <ChevronRight />
                  </button>
                )}
              </>
            ) : (
              <>
                <section className="panel">
                  <div className="line between">
                    <h2>{t("calendar")}</h2>
                    {primary}
                  </div>
                  <small>{t("planHint")}</small>
                  <small>
                    {t("need")} · {days.length ? vol(need) : "—"}
                  </small>
                  {notice && <p role="status">{t(notice)}</p>}
                  <div className="line views">
                    <button
                      aria-pressed={list}
                      onClick={() => {
                        showList(true);
                        edit(null);
                      }}
                    >
                      {t("schedule")}
                    </button>
                    <button
                      aria-pressed={!list}
                      onClick={() => {
                        showList(false);
                        edit(null);
                      }}
                    >
                      {t("byDate")}
                    </button>
                  </div>
                  {list ? (
                    <>
                      <div className="line between">
                        <strong>
                          {t("water")} · {water.filter((e) => e.done).length} /{" "}
                          {water.length}
                        </strong>
                        <button
                          onClick={() => {
                            const [a, b] = windowFor(f, date);
                            edit({
                              ...task(
                                date,
                                clock(f.mode === "always" ? 360 : a),
                              ),
                              minutes: Math.min(30, b - a || 30),
                            });
                          }}
                        >
                          <Plus />
                          {t("add")}
                        </button>
                      </div>
                      {editor && !events.some((e) => e.id === editor.id) && (
                        <Editor
                          key={editor.id}
                          f={f}
                          item={editor}
                          save={save}
                          close={() => edit(null)}
                        />
                      )}
                      {!events.length && <p>{t("scheduleEmpty")}</p>}
                      <div className="scheduleRows">
                        {events.map((e) => row(e))}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="legend">
                        {[...types, "done", "conflict"].map((k) => {
                          const Icon =
                            k === "done"
                              ? Check
                              : k === "conflict"
                                ? AlertTriangle
                                : icons[k as Task["kind"]];
                          return (
                            <span
                              key={k}
                              className={k === "conflict" ? "problem" : k}
                            >
                              <Icon size={16} />
                              {t(k)}
                            </span>
                          );
                        })}
                      </div>
                      <div className="calendar">
                        {week().map((name, i) => (
                          <small key={i}>{name}</small>
                        ))}
                        {calendar.map((d, i) => {
                          const list = events.filter((e) => e.date === d);
                          const kinds = [
                            ...new Set(
                              list.map((e) =>
                                e.done
                                  ? "done"
                                  : issues(f, e)
                                    ? "problem"
                                    : e.kind,
                              ),
                            ),
                          ];
                          return (
                            <button
                              key={d}
                              style={
                                !i
                                  ? { gridColumnStart: weekday(d) + 1 }
                                  : undefined
                              }
                              aria-pressed={date === d}
                              className={d === current ? "today" : ""}
                              onClick={() => {
                                choose(d);
                                edit(null);
                                notify("");
                              }}
                              aria-label={[dateText(d), ...list.map(show)].join(
                                ", ",
                              )}
                            >
                              {i + 1}
                              <span>
                                {kinds.map((k) => {
                                  const Icon =
                                    k === "done"
                                      ? Check
                                      : k === "problem"
                                        ? AlertTriangle
                                        : icons[k as Task["kind"]];
                                  return (
                                    <Icon key={k} className={k} size={16} />
                                  );
                                })}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      <div className="line between">
                        <h3>
                          {dateText(date)}{" "}
                          {date === current ? "· " + t("today") : ""}
                        </h3>
                        <button
                          onClick={() => {
                            const [a, b] = windowFor(f, date);
                            edit({
                              ...task(
                                date,
                                clock(f.mode === "always" ? 360 : a),
                              ),
                              minutes: Math.min(30, b - a || 30),
                            });
                          }}
                        >
                          <Plus />
                          {t("add")}
                        </button>
                      </div>
                      {days
                        .filter((d) => d.date === date)
                        .map((d) => (
                          <small key={date}>
                            {t("dayNeed")} · {vol(d.need * f.factor)} ·{" "}
                            {t("rain")} {fmt(d.rain)} ·{" "}
                            {d.source === "Open-Meteo" ? d.source : t(d.source)}{" "}
                            · {t("window")}{" "}
                            {windowFor(f, date).map(clock).join("–")}
                          </small>
                        ))}
                      {editor ? (
                        <Editor
                          key={editor.id}
                          f={f}
                          item={editor}
                          save={save}
                          close={() => edit(null)}
                        />
                      ) : events.some((e) => e.date === date) ? (
                        events.filter((e) => e.date === date).map((e) => row(e))
                      ) : (
                        <p>{t("empty")}</p>
                      )}
                    </>
                  )}
                </section>
                {metrics}
              </>
            )}
            <Totals f={f} s={s} month={month} ready={!!days.length} />
            <Nutrition f={f} date={date} water={water} save={save} />
            <section className="panel">
              <h2>{t("tips")}</h2>
              {lastTip && (
                <div className="tip">
                  <b>{t("agentLast")}</b>
                  <p>{lastTip}</p>
                </div>
              )}
              <small>{t("monthHint")}</small>
              <div className="stats">
                {[
                  ["done", done.length],
                  ["left", events.length - done.length],
                  ...[...groups].map(([name, n]) => [
                    name,
                    fmt(n) + " " + t("kg"),
                  ]),
                ].map(([k, v], i) => (
                  <div key={i}>
                    <small>{i < 2 ? t(String(k)) : k}</small>
                    <strong>{v}</strong>
                  </div>
                ))}
              </div>
              {!f.meter && <small>{t("unmetered")}</small>}
              {tips.map((tip, i) => (
                <p key={i} className="tip">
                  {tip}
                </p>
              ))}
              {sample && <p role="alert">{t("sampleNote")}</p>}
              <button onClick={() => window.print()}>{t("report")}</button>
              <details>
                <summary>{t("details")}</summary>
                <p>{t("formula")}</p>
                <p>
                  {t(f.stage)} × {fmt(f.factor)} · {t(f.source)} · {t(f.mode)} ·{" "}
                  {t("flow")} {fmt(f.flow)}
                </p>
                <p>
                  {t("historyWater")} · {vol(used)}
                </p>
                <p>
                  {t("cost")} ·{" "}
                  {fmt(
                    (f.billing === "area" ? f.area : actual + planned) *
                      f.price,
                  )}{" "}
                  · {t(f.billing === "area" ? "land" : "volume")}
                </p>
                <Week key={body} body={body} />
                <p>
                  {t("spent")} · {fmt(sum(done.map((e) => e.cost)))}
                </p>
              </details>
              <details>
                <summary>
                  {t("history")} · {done.length}
                </summary>
                {!f.tasks.some(
                  (e) => e.date.startsWith(month) && (e.done || e.cancel),
                ) && <p>{t("empty")}</p>}
                {f.tasks
                  .filter(
                    (e) => e.date.startsWith(month) && (e.done || e.cancel),
                  )
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .map((e) => row(e, true))}
              </details>
            </section>
          </>
        )
      )}
      {bank && !chat && tab === 1 && f.method !== "drip" && (
        <Bank close={() => popup(false)} />
      )}
      {(simple || chat) && (
        <Assistant
          inline={simple}
          queued={demoReady || error ? queued : ""}
          consumed={consumed}
          create={create}
          key={lang}
          facts={facts}
          context={{ f, month, days, failed: error }}
          recommend={(tip) => {
            rememberTip(tip);
            sessionStorage.setItem(tipKey, tip);
          }}
          navigate={(page, section) => {
            if (simple && section === "nutrition") page = 1;
            if (page === 1) showList(true);
            go(page, true);
            if (section)
              requestAnimationFrame(() =>
                document
                  .getElementById(section)
                  ?.scrollIntoView({ block: "start" }),
              );
          }}
          apply={(p) => {
            if (!update(p.after)) return false;
            showList(true);
            edit(null);
            notify("saved");
            go(p.target, true);
            if (p.generated && showBank(f)) popup(true);
            return true;
          }}
          lang={lang}
          close={close}
          answers={{
            next: (() => {
              const upcoming = water.find(
                (e) => !e.done && e.date + "T" + e.time >= stamp,
              );
              return upcoming
                ? show(upcoming) +
                    (issues(f, upcoming) ? " · " + t("review") : "")
                : t("noPending");
            })(),
            water: days.length
              ? [
                  t("need") + " · ≈ " + vol(need),
                  t("planned") + " · " + vol(planned),
                  t("actual") + " · " + vol(actual),
                  sample ? t("sample") : t("climate"),
                ].join("\n")
              : t("insufficient"),
            feed: [
              t("perMonthFeed") + " · " + counts[1],
              ...events
                .filter((e) => e.kind === "feed")
                .slice(0, 4)
                .map((e) => show(e) + " · " + t(status(f, e))),
              t("check"),
            ].join("\n"),
          }}
        />
      )}
    </>
  );
}
function Week({ body }: { body: string }) {
  const [r, set] = useState<RecommendationResult | null>(null),
    [message, warn] = useState("");
  async function load() {
    warn("loading");
    try {
      set(
        await api<RecommendationResult>("/recommendations", {
          method: "POST",
          headers: { "X-SuvPilot-Persist": "false" },
          body,
        }),
      );
      warn("");
    } catch {
      warn("error");
    }
  }
  return (
    <div>
      <button disabled={message === "loading"} onClick={load}>
        {t("week")}
      </button>
      {message && <p>{t(message)}</p>}
      {r && (
        <>
          <p>
            {t("weekNote")}{" "}
            {r.forecast[0]?.source !== "Open-Meteo" && t("sample")}
          </p>
          <p>
            {t("baseline")} · {r.field_profile.baseline_irrigations_per_week} ·{" "}
            {vol(r.summary.baseline_weekly_water_m3)} →{" "}
            {vol(r.summary.weekly_recommended_m3)}
          </p>
          <p>
            {t("benefit")} · {vol(r.scenario.additional_saving_m3)}
          </p>
        </>
      )}
    </div>
  );
}
