import { createContext, useContext, useSyncExternalStore } from "react";
import { Coins } from "lucide-react";
import { fmt, t } from "./lang";

export const TokenAccount = createContext("demo");
import { freeTokens, actionCost } from "./price";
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
  return { key, count, total: count * actionCost, record };
}
export function Tokens({ compact = false }: { compact?: boolean }) {
  const { count, total } = useUsage();
  const text = t("remaining") + " · " + fmt(Math.max(0, freeTokens - total));
  if (compact)
    return (
      <b className="usageBadge" title={text}>
        <Coins size={16} /> {fmt(Math.max(0, freeTokens - total))}
      </b>
    );
  return (
    <div className="usage" title={t("tokenInfo")}>
      <strong aria-live="polite">
        <Coins size={17} /> {text}
      </strong>
      <small>
        {count * actionCost >= freeTokens ? t("tariffs") : t("perQuery")}
      </small>
    </div>
  );
}
