import { useState } from "react";
import { X, ExternalLink } from "lucide-react";
import { t } from "./lang";
import { today, type Field } from "./plan";
export function campaign(f: Field, tab: number) {
  const options = [];
  if (!f.meter) options.push("meter");
  if (["ditch", "furrow"].includes(f.method)) options.push("drip");
  if (f.mode !== "always") options.push("timer");
  if (f.tasks.some((e) => e.kind === "feed" && !e.cancel)) options.push("feed");
  if (!options.length || f.soil === "Sandy") options.push("sensor");
  const kind = options[tab % options.length];
  return {
    kind,
    name: (
      {
        meter: "Aqua Demo",
        drip: "Tomchi Demo",
        timer: "Vaqt Demo",
        sensor: "Agro Demo",
        feed: "Hosil Demo",
      } as Record<string, string>
    )[kind],
  };
}
export function showBank(f: Field) {
  const key = "suvpilot.bank." + f.id + "." + today().slice(0, 7);
  if (f.method === "drip" || localStorage.getItem(key)) return false;
  localStorage.setItem(key, "1");
  return true;
}
export function Picture({ kind }: { kind: string }) {
  return (
    <svg viewBox="0 0 160 115" width="140" aria-hidden="true">
      <rect width="160" height="115" rx="18" fill="#e5f2ec" />
      {kind === "drip" ? (
        <>
          <path d="M0 92Q80 75 160 92V115H0" fill="#bb8752" />
          {[32, 80, 128].map((x) => (
            <g key={x} transform={"translate(" + x + " 85)"}>
              <path
                d="M0 0Q-24 -3 -23 -23Q-2 -21 0 0Q2 -30 22 -30Q21 -3 0 0"
                fill="#409867"
              />
              <path d="M0 -36q-10 -2 0 -16q10 14 0 16" fill="#199be1" />
            </g>
          ))}
          <path d="M0 23H160" stroke="#244c46" strokeWidth="13" />
          {[32, 80, 128].map((x) => (
            <rect
              key={x}
              x={x - 8}
              y="13"
              width="16"
              height="20"
              rx="3"
              fill="#167ba4"
            />
          ))}
        </>
      ) : kind === "feed" ? (
        <>
          <path
            d="M52 17H108L106 28Q124 56 112 100H48Q36 56 54 28Z"
            fill="#379168"
          />
          <rect x="45" y="40" width="70" height="37" fill="white" />
          <path d="M65 65Q65 44 94 46Q90 71 65 65" fill="#379168" />
        </>
      ) : (
        <>
          <path
            d={kind === "sensor" ? "M72 66V110M88 66V110" : "M0 60H160"}
            stroke="#468b95"
            strokeWidth={kind === "sensor" ? 6 : 22}
          />
          <circle
            cx="80"
            cy="56"
            r="38"
            fill="white"
            stroke="#225956"
            strokeWidth="9"
          />
          <path
            d="M56 51a25 25 0 0 1 48 0"
            fill="none"
            stroke="#269bbb"
            strokeWidth="6"
          />
          <path d="M80 55L98 40" stroke="#cc633e" strokeWidth="5" />
          <rect x="64" y="65" width="32" height="11" rx="3" fill="#235354" />
        </>
      )}
    </svg>
  );
}
export function Campaign({ f, tab }: { f: Field; tab: number }) {
  const { kind, name } = campaign(f, tab);
  const [show, set] = useState(false);
  return (
    <aside className="campaign">
      <Picture kind={kind} />
      <div>
        <small>
          {t("ad")} · {name}
        </small>
        <h3>{t(kind === "drip" ? kind : kind + "Ad")}</h3>
        <p>{t(kind + "Why")}</p>
        {show && <p>{t("offer")}</p>}
      </div>
      <button aria-expanded={show} onClick={() => set(!show)}>
        {t(show ? "close" : "more")}
      </button>
    </aside>
  );
}
export function Bank({ close }: { close: () => void }) {
  return (
    <aside className="floating bank">
      <button className="exit" aria-label={t("close")} onClick={close}>
        <X />
      </button>
      <small>{t("ad")} · Agrobank</small>
      <Picture kind="drip" />
      <h3>{t("title")}</h3>
      <p>{t("finance")}</p>
      <small>{t("notice")}</small>
      <div className="line">
        <a
          className="primary"
          href="https://agrobank.uz/"
          rel="noreferrer"
          target="_blank"
          onClick={close}
        >
          {t("more")} <ExternalLink size={16} />
        </a>
        <button onClick={close}>{t("later")}</button>
      </div>
    </aside>
  );
}
