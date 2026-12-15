import { useEffect, useState } from "react";
import { Coins, ExternalLink, RotateCcw } from "lucide-react";
import { t, fmt } from "./lang";
import { autoSubscription, subscription } from "./price";
import { assumptions, forecast, launchBudget, launchCost } from "./model";
import { linkFor } from "./Overview";

const partners = [
  ["Agrobank", "bizBank", "agrobank.png", "https://agrobank.uz/"],
  [
    "Netafim · GrowSphere",
    "bizEquipment",
    "netafim.png",
    "https://www.netafim.com/en/digital-farming/growsphere-monitoring/",
  ],
  ["Fertika", "bizFert", "lux.jpg", linkFor("lux")],
];
const scenarioKey = "suvpilot.scenario.v2";
function readScenario(): typeof assumptions {
  try {
    const saved = JSON.parse(sessionStorage.getItem(scenarioKey) ?? "null");
    const valid = (x: number) => Number.isFinite(x) && x >= 0;
    if (
      saved &&
      [saved.market, saved.saving, saved.cost].every(valid) &&
      [saved.slots, saved.rates].every(
        (a) =>
          Array.isArray(a) && a.length === partners.length && a.every(valid),
      )
    )
      return {
        ...saved,
        autoPercent:
          valid(saved.autoPercent) && saved.autoPercent <= 100
            ? saved.autoPercent
            : assumptions.autoPercent,
        funding: valid(saved.funding) ? saved.funding : 0,
        fundingMonth:
          Number.isInteger(saved.fundingMonth) &&
          saved.fundingMonth >= 1 &&
          saved.fundingMonth <= 6
            ? saved.fundingMonth
            : 6,
      };
  } catch {
    return assumptions;
  }
  return assumptions;
}
export function Business() {
  const [v, set] = useState(readScenario);
  useEffect(() => {
    try {
      sessionStorage.setItem(scenarioKey, JSON.stringify(v));
    } catch {
      // Storage can be disabled in private browsing.
    }
  }, [v]);
  const [share, selectShare] = useState(10);
  const scenarios = [0.4, 5, 10].map((value) => ({
    value,
    ...forecast(v, value, 6),
  }));
  const selected = scenarios.find((r) => r.value === share)!;
  const { fees, ads, timeline, payback } = selected;
  const saved = v.saving * v.cost;
  function money(x: number) {
    return fmt(x) + " " + t("bizUnit");
  }
  function number(
    key: string,
    value: number,
    max: number,
    change: (n: number) => void,
  ) {
    return (
      <label>
        {t(key)}
        <input
          inputMode="numeric"
          type="text"
          value={value || ""}
          placeholder="0"
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            const s = e.target.value.replace(/\s/g, "");
            if (/^\d*$/.test(s) && +s <= max) change(+s);
          }}
        />
      </label>
    );
  }
  return (
    <main className="biz">
      <h1>{t("businessMode")}</h1>
      <section className="panel">
        <div className="line between">
          <h2>
            <Coins />
            {t("priceDemo")}
          </h2>
          <button
            onClick={() => {
              set(assumptions);
              selectShare(10);
            }}
          >
            <RotateCcw size={16} />
            {t("bizReset")}
          </button>
        </div>
        <p>
          {t("freeDemo")} · {t("perQuery")}
        </p>
        <div className="line">
          <b>{t("oneDemo")}</b>
        </div>
        <div className="line between">
          <b>{t("standardTier")}</b>
          <strong>
            {money(subscription)} {t("perMonthTier")}
          </strong>
        </div>
        <div className="line between">
          <b>{t("autoTier")}</b>
          <strong>
            {money(autoSubscription)} {t("perMonthTier")}
          </strong>
        </div>
        <p>{t("comparison")}</p>
      </section>
      <section className="panel">
        <h2>{t("saveTitle")}</h2>
        <div className="gridForm">
          {number("saveWater", v.saving, 100000, (n) =>
            set({ ...v, saving: n }),
          )}
          {number("saveCost", v.cost, 100000, (n) => set({ ...v, cost: n }))}
        </div>
        <p>{t("saveHint")}</p>
        <div className="revenue" aria-live="polite">
          <div>
            {t("saveGross")}
            <strong>{money(saved)}</strong>
          </div>
          <div>
            {t("saveNet")}
            <p>
              {t("standardTier")} · <b>{money(saved - subscription)}</b>
            </p>
            <p>
              {t("autoTier")} · <b>{money(saved - autoSubscription)}</b>
            </p>
          </div>
        </div>
      </section>
      <h2>
        {t("sponsorsDemo")} · {money(ads)}
      </h2>
      <p>{t("demoNotice")}</p>
      <div className="partnerGrid">
        {partners.map(([name, key, image, url], i) => (
          <article className="panel" key={name}>
            <img alt={name} src={"/products/" + image} />
            <small>{t(key)}</small>
            <h3>{name}</h3>
            <a href={url} rel="noreferrer" target="_blank">
              {t("bizOfficial")} <ExternalLink size={15} />
            </a>
            {number("bizSlots", v.slots[i], 10000, (n) =>
              set({ ...v, slots: v.slots.map((x, j) => (i === j ? n : x)) }),
            )}
            {number("bizRate", v.rates[i], 1000000000, (n) =>
              set({ ...v, rates: v.rates.map((x, j) => (i === j ? n : x)) }),
            )}
            <strong>{money(fees[i])}</strong>
          </article>
        ))}
      </div>
      <section className="panel">
        <h2>
          {t("payStart")} · {money(-launchCost)}
        </h2>
        {Object.entries(launchBudget).map(([k, amount]) => (
          <div key={k} className="line between">
            <span>{t(k)}</span>
            <b>{money(amount)}</b>
          </div>
        ))}
      </section>
      <section className="panel">
        <h2>{t("marketTitle")}</h2>
        <a
          href="https://uza.uz/fr/posts/chestvovanie-rabotnikov-selskogo-xozyaystva_665494"
          target="_blank"
          rel="noreferrer"
        >
          {t("marketSource")}
        </a>
        <div className="gridForm">
          {number("marketDemo", v.market, 1000000, (n) =>
            set({ ...v, market: n }),
          )}
        </div>
        <label className="range">
          {t("autoMix")} · {v.autoPercent}%
          <input
            type="range"
            min="0"
            max="100"
            value={v.autoPercent}
            onChange={(e) => set({ ...v, autoPercent: +e.target.value })}
          />
        </label>
        <p>{t("growthDemo")}</p>
        <p>{t("payNotice")}</p>
        <h2>{t("payTitle")}</h2>
        <small>{t("payRule")}</small>
        <p>{t("payChoose")}</p>
        <div className="partnerGrid payOptions">
          {scenarios.map((r) => (
            <button
              key={r.value}
              aria-pressed={r.value === share}
              onClick={() => selectShare(r.value)}
            >
              <b>
                {fmt(r.value)}% · {fmt(r.people)} {t("paidDemo")}
              </b>
              <span>
                {t("paySix")}
                <strong>{money(r.monthly)}</strong>
              </span>
              <span>
                {t("payTotal")}
                <strong>{money(r.timeline[5].earned)}</strong>
              </span>
              <span>
                {t(r.profit > 0 ? "payAbove" : "payLeft")}
                <strong>{money(Math.abs(r.profit))}</strong>
              </span>
              <b>
                {t("payPoint")} ·{" "}
                {r.payback ? t("payMonth") + " " + r.payback : t("payNone")}
              </b>
            </button>
          ))}
        </div>
      </section>
      <section className="panel cashFlow">
        <h2>
          {t("payMonths")} · {fmt(share)}%
        </h2>
        <div className="fundControls">
          <h3>{t("payFund")}</h3>
          <div className="gridForm">
            <label>
              {t("payMonth")}
              <select
                value={v.fundingMonth}
                onChange={(e) => set({ ...v, fundingMonth: +e.target.value })}
              >
                {timeline.map((r) => (
                  <option key={r.month} value={r.month}>
                    {r.month}
                  </option>
                ))}
              </select>
            </label>
            {number("payAmount", v.funding, 100000000000, (n) =>
              set({ ...v, funding: n }),
            )}
          </div>
          <small>{t("payHint")}</small>
        </div>
        {timeline.map((r) => (
          <article className="cashRow" key={r.month}>
            <div className="line between">
              <b>
                {t("payMonth")} {r.month} · {fmt(r.people)} {t("paidDemo")}
              </b>
              <strong>+{money(r.monthly)}</strong>
            </div>
            <div className="profitBar" aria-hidden="true">
              <span
                style={{
                  width:
                    (selected.monthly
                      ? (r.monthly / selected.monthly) * 100
                      : 0) + "%",
                }}
              />
            </div>
            <small>
              {t("standardTier")} · {fmt(r.people - r.automated)} ×{" "}
              {money(subscription)}
              <br />
              {t("autoTier")} · {fmt(r.automated)} × {money(autoSubscription)}
              <br />
              {t("casepaid")} · {money(r.subscriptions)} + {t("casesponsors")} ·{" "}
              {money(r.placements)}
            </small>
            <div>
              {t("payCumulative")} · <b>{money(r.earned)}</b>
            </div>
            {r.month === v.fundingMonth && (
              <b className="fundMark">
                {t("payFund")}
                {r.funding > 0 ? " · +" + money(r.funding) : ""}
              </b>
            )}
            {payback === r.month && (
              <b className="breakMark">{t("payPoint")}</b>
            )}
            {(r.month === 3 || r.month === 6) && (
              <small>{t(r.month === 3 ? "goal3" : "goal6")}</small>
            )}
          </article>
        ))}
        <div className="revenue" aria-live="polite">
          <div>
            {t("payPoint")}
            <strong>
              {payback ? t("payMonth") + " " + payback : t("payNone")}
            </strong>
          </div>
          <div>
            {t("payBalance")}
            <strong>{money(timeline[5].cash)}</strong>
          </div>
        </div>
      </section>
      <section className="panel">
        <h2>{t("missionTitle")}</h2>
        <p>{t("missionDemo")}</p>
      </section>
    </main>
  );
}
export function Offers() {
  return (
    <section className="offers">
      <h2>{t("newsDemo")}</h2>
      <small>{t("demoNotice")}</small>
      <div className="offerGrid">
        {partners.map(([name, , image, url], i) => (
          <a key={name} href={url} target="_blank" rel="noreferrer">
            <img alt="" src={"/products/" + image} />
            <b>{name} ↗</b>
            <span>{t(["bankDemo", "pipeDemo", "feedDemo"][i])}</span>
          </a>
        ))}
        <div>
          <span aria-hidden>🍪</span>
          <b>{t("cookieDemo")}</b>
          {t("cookieNote")}
        </div>
      </div>
    </section>
  );
}
