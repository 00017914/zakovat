import { useEffect, useState } from "react";
import { Coins, ExternalLink, RotateCcw } from "lucide-react";
import { t, fmt } from "./lang";
import { actionCost } from "./price";
import { assumptions, forecast } from "./model";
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
const scenarioKey = "suvpilot.scenario.v1";
function readScenario(): typeof assumptions {
  try {
    const saved = JSON.parse(sessionStorage.getItem(scenarioKey) ?? "null");
    const valid = (x: number) => Number.isFinite(x) && x >= 0;
    if (
      saved &&
      [saved.people, saved.actions, saved.price].every(valid) &&
      [saved.slots, saved.rates].every(
        (a) =>
          Array.isArray(a) && a.length === partners.length && a.every(valid),
      )
    )
      return saved;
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
  const { tokens, fees, ads, paid, monthly, yearly } = forecast(v);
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
      <h1>{t("bizTitle")}</h1>
      <p>{t("bizIntro")}</p>
      <div className="tip">{t("bizDemo")}</div>
      <section className="revenue" aria-live="polite">
        <div>
          <small>{t("bizMonth")}</small>
          <strong>{money(monthly)}</strong>
        </div>
        <div>
          <small>{t("bizYear")}</small>
          <strong>{money(yearly)}</strong>
        </div>
        <div className="split">
          <span
            style={{ width: (monthly ? (paid / monthly) * 100 : 0) + "%" }}
          />
          <span
            style={{ width: (monthly ? (ads / monthly) * 100 : 0) + "%" }}
          />
        </div>
        <div>
          {t("bizTokens")} · {money(paid)}
        </div>
        <div>
          {t("bizAds")} · {money(ads)}
        </div>
      </section>
      <section className="panel">
        <div className="line between">
          <h2>
            <Coins /> {t("bizTokens")}
          </h2>
          <button onClick={() => set(assumptions)}>
            <RotateCcw size={16} />
            {t("bizReset")}
          </button>
        </div>
        <div className="gridForm">
          {number("bizPeople", v.people, 100000, (n) =>
            set({ ...v, people: n }),
          )}
          {number("bizCount", v.actions, 10000, (n) =>
            set({ ...v, actions: n }),
          )}
          {number("bizPrice", v.price, 10000, (n) => set({ ...v, price: n }))}
        </div>
        <div className="line between">
          <span>
            {t("bizOne")} · {actionCost} × {money(v.price)} ={" "}
            <b>{money(actionCost * v.price)}</b>
          </span>
          <span>
            {t("bizVolume")} · <b>{fmt(tokens)}</b>
          </span>
        </div>
      </section>
      <h2>{t("bizPartners")}</h2>
      <p>{t("bizExamples")}</p>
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
      <details>
        <summary>{t("details")}</summary>
        <p>{t("bizFormula")}</p>
      </details>
    </main>
  );
}
