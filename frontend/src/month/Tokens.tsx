import { createContext, useContext, useSyncExternalStore } from "react";
import { Coins } from "lucide-react";
import { fmt, t } from "./lang";

export const TokenAccount = createContext("demo");
import { actionCost } from "./price";
export { actionCost };
const changed = "suvpilot:usage";
function subscribe(notify: () => void) {
  window.addEventListener(changed, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(changed, notify);
    window.removeEventListener("storage", notify);
  };
}
function read(key: string) {
  const n = Number(localStorage.getItem(key));
  return Number.isSafeInteger(n) && n >= 0 ? n : 0;
}
export function useUsage() {
  const key = "suvpilot.actions." + useContext(TokenAccount);
  const count = useSyncExternalStore(subscribe, () => read(key));
  function record() {
    localStorage.setItem(key, String(read(key) + 1));
    window.dispatchEvent(new Event(changed));
  }
  return { count, total: count * actionCost, record };
}
export function Tokens({ compact = false }: { compact?: boolean }) {
  const { count, total } = useUsage();
  const text = t("tokensUsed") + " · " + fmt(total);
  if (compact)
    return (
      <b className="usageBadge" title={text}>
        <Coins size={16} /> {fmt(total)}
      </b>
    );
  return (
    <div className="usage" title={t("tokenInfo")}>
      <strong aria-live="polite">
        <Coins size={17} /> {text}
      </strong>
      <small>
        {t("tokenActions")} · {fmt(count)} · {t("tokensPer")} · {actionCost}
      </small>
    </div>
  );
}
