import { useState } from "react";
import { ExternalLink, Sprout, Calculator } from "lucide-react";
import { t, fmt, vol, product, dateText } from "./lang";
import { bounds, task, summary, type Field, type Task } from "./plan";
import { Editor } from "./Forms";
import { Picture } from "./Campaign";

const catalog = ["lux", "universal"];
export function linkFor(key: string) {
  return (
    "https://fertika.com/product/dom-sad-i-ogorod/udobreniya/sad-i-ogorod/prod-" +
    (key === "lux" ? "21" : "0") +
    "/"
  );
}
export function Totals({
  f,
  s,
  month,
  ready,
}: {
  f: Field;
  s: ReturnType<typeof summary>;
  month: string;
  ready: boolean;
}) {
  const total = s.actual + s.planned;
  const amount = (f.billing === "area" ? f.area : total) * f.price;
  const feed = s.events.filter((e) => e.kind === "feed");
  const groups = new Map<
    string,
    { done: number; left: number; unknown: number; min: number; max: number }
  >();
  for (const e of feed) {
    const k = product(e);
    const line = groups.get(k) || {
      done: 0,
      left: 0,
      unknown: 0,
      min: 0,
      max: 0,
    };
    const estimate = e.verified && !e.done ? bounds(f, e) : undefined;
    if (e.kg == null && estimate) {
      line.min += estimate[0];
      line.max += estimate[1];
    } else if (e.kg == null) line.unknown++;
    else if (e.done) line.done += e.kg;
    else line.left += e.kg;
    groups.set(k, line);
  }
  return (
    <section className="panel totals" id="month-calculation">
      <h2>
        {t("monthly")} ·{" "}
        {dateText(month + "-01", { month: "long", year: "numeric" })}
      </h2>
      <div className="stats">
        <div>
          <small>{t("need")}</small>
          <strong>{ready ? "≈ " + vol(s.need) : "—"}</strong>
        </div>
        <div>
          <small>{t("available")}</small>
          <strong>{f.flow ? vol(s.available) : "—"}</strong>
        </div>
        <div className={s.gap > 0 ? "problem" : ""}>
          <small>{t("gap")}</small>
          <strong>{ready && f.flow ? vol(s.gap) : "—"}</strong>
        </div>
        <div>
          <small>{t("planned")}</small>
          <strong>≈ {vol(s.planned)}</strong>
        </div>
        <div>
          <small>{t("actual")}</small>
          <strong>
            {s.water.some((e) => e.done && e.actual == null) ? "≈ " : ""}
            {vol(s.actual)}
          </strong>
        </div>
        <div>
          <small>{t("allWater")}</small>
          <strong>≈ {vol(total)}</strong>
        </div>
      </div>
      <div className="line between">
        <span>{t("fee")}</span>
        <strong>{f.price ? fmt(amount) : t("tariffMissing")}</strong>
      </div>
      <h3>
        {t("perMonthFeed")} · {feed.length}
      </h3>
      {[...groups].map(([name, g]) => (
        <div key={name} className="line between">
          <b>{name}</b>
          <span>
            {t("done")} · {fmt(g.done)} {t("kg")} / {t("planQty")} ·{" "}
            {g.max
              ? "≈ " + fmt(g.left + g.min) + " – " + fmt(g.left + g.max)
              : fmt(g.left)}{" "}
            {t("kg")}
          </span>
          {!!g.unknown && (
            <small>
              {t("noAmount")} · {g.unknown}
            </small>
          )}
        </div>
      ))}
    </section>
  );
}
export function Nutrition({
  f,
  date,
  water,
  save,
}: {
  f: Field;
  date: string;
  water: Task[];
  save: (e: Task) => void;
}) {
  const [editor, edit] = useState<Task | null>(null);
  const [saved, confirm] = useState(false);
  function open(key: string) {
    const watering = water.find((w) => !w.done && w.date >= date);
    edit({
      ...task(watering?.date || date, watering?.time || "06:00", "feed"),
      product: key,
    });
    confirm(false);
    requestAnimationFrame(() =>
      document
        .querySelector("#nutrition form")
        ?.scrollIntoView({ block: "start" }),
    );
  }
  return (
    <section id="nutrition" className="panel">
      <div className="line between">
        <h2>
          <Sprout /> {t("calcFeed")}
        </h2>
        <button className="primary" onClick={() => open("lux")}>
          <Calculator />
          {t("openCalc")}
        </button>
      </div>
      <strong>
        {t(f.crop)} · {t("area")} {fmt(f.area)}
      </strong>
      {saved && <p role="status">{t("saved")}</p>}
      {editor && (
        <Editor
          key={editor.id}
          f={f}
          item={editor}
          save={(e) => {
            save(e);
            edit(null);
            confirm(true);
          }}
          close={() => edit(null)}
        />
      )}
      <h3>{t("recommend")}</h3>
      <div className="line">
        <Picture kind="drip" />
        <a
          href="https://www.fao.org/4/s8684e/s8684e07.htm"
          target="_blank"
          rel="noreferrer"
        >
          {t("drip")} · FAO <ExternalLink size={16} />
        </a>
      </div>
      <div className="products">
        {catalog.map((key) => {
          const b = bounds(f, { ...task(date, "06:00", "feed"), product: key });
          return (
            <article key={key}>
              <img
                width="100"
                height="116"
                src={"/products/" + key + ".jpg"}
                alt={t(key)}
              />
              <div>
                <h3>{t(key)}</h3>
                <p>{t(key + "Use")}</p>
                {b ? (
                  <>
                    <small>{t("oneUse")}</small>
                    <strong>
                      {fmt(b[0])} – {fmt(b[1])} {t("kg")}
                    </strong>
                  </>
                ) : (
                  <small>{t("manualRate")}</small>
                )}
              </div>
              <div className="line">
                <a href={linkFor(key)} target="_blank" rel="noreferrer">
                  {t("guide")} <ExternalLink size={15} />
                </a>
                <button onClick={() => open(key)}>{t("calcFeed")}</button>
              </div>
            </article>
          );
        })}
      </div>
      <small>{t("estimatedRange")}</small>
    </section>
  );
}
