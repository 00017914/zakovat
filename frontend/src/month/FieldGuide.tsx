import { useState } from "react";
import { field, regions, soils, methods, crops, type Field } from "./plan";
import { fmt, t } from "./lang";

const steps = [
  ["name", "agentName", ["agentExample"]],
  ["region", "region", regions],
  ["area", "agentArea", ["0.5", "1", "2"]],
  ["crop", "crop", crops],
  ["soil", "soil", soils],
  ["method", "method", methods],
  ["source", "source", ["canal", "well", "pond", "other"]],
  ["meter", "agentMeter", ["yes", "no"]],
  ["flow", "agentNeedFlow", ["5", "10", "20"]],
  ["mode", "mode", ["always", "scheduled", "turn", "irregular"]],
  ["billing", "billing", ["land", "volume"]],
] as const;
function display(item: string) {
  return Number(item) ? fmt(Number(item)) : t(item);
}
export function FieldGuide({
  create,
  cancel,
}: {
  create: (f: Field) => boolean;
  cancel: () => void;
}) {
  const [draft, set] = useState(() => field());
  const [step, move] = useState(0);
  const [answer, edit] = useState("");
  const [error, warn] = useState(false);
  const review = step === steps.length;
  const [key, prompt, options] = steps[Math.min(step, steps.length - 1)];
  function go(n: number) {
    move(n);
    edit("");
    warn(false);
  }
  function enter(value: string) {
    const input = value.trim();
    const match = options.find(
      (v) =>
        display(v).toLowerCase() === input.toLowerCase() ||
        v.toLowerCase() === input.toLowerCase(),
    );
    const number = Number(input.replace(",", "."));
    if (key === "area" || key === "flow") {
      if (!/^\d+([,.]\d+)?$/.test(input) || number <= 0 || number > 1e7)
        return warn(true);
      set({ ...draft, [key]: number });
    } else if (key === "name") {
      if (!input || input.length > 120) return warn(true);
      set({ ...draft, name: input });
    } else {
      if (!match) return warn(true);
      set({
        ...draft,
        [key]:
          key === "meter" ? match === "yes" : match === "land" ? "area" : match,
        days: key === "mode" && match !== "always" ? [] : draft.days,
      });
    }
    go(step + 1);
  }
  return (
    <div className="guide" key={step}>
      <small>
        {Math.min(step + 1, steps.length)} / {steps.length} · {t("new")}
      </small>
      {review ? (
        <>
          <h3>{draft.name}</h3>
          <p>
            {t(draft.region)} · {t("area")} {fmt(draft.area)} · {t(draft.crop)}{" "}
            · {t(draft.soil)}
          </p>
          <p>
            {t(draft.method)} · {t(draft.source)} · {t(draft.mode)} ·{" "}
            {t("flow")} {fmt(draft.flow)} · {t("meter")} —{" "}
            {t(draft.meter ? "yes" : "no")} ·{" "}
            {t(draft.billing === "area" ? "land" : "volume")}
          </p>
          <p className="tip">
            {t(draft.mode === "always" ? "agentSettingsTip" : "agentSupply")}
          </p>
          <button
            className="primary"
            onClick={() => {
              if (!create(draft)) warn(true);
            }}
          >
            {t("agentApply")}
          </button>
        </>
      ) : (
        <>
          <h3>{t(prompt)}</h3>
          <p className="tip">
            {t(
              key === "name"
                ? "agentChooseName"
                : key === "area"
                  ? "agentAreaTip"
                  : key === "flow"
                    ? "agentWaterHelp"
                    : "agentSelect",
            )}
          </p>
          <div className="suggestions">
            {options.map((option) => (
              <button key={option} onClick={() => enter(display(option))}>
                {display(option)}
              </button>
            ))}
          </div>
          <form
            onSubmit={(ev) => {
              ev.preventDefault();
              enter(answer);
            }}
          >
            <input
              required
              aria-label={t(prompt)}
              value={answer}
              maxLength={120}
              onChange={(ev) => edit(ev.target.value)}
            />
            <button className="primary">{t("send")}</button>
          </form>
        </>
      )}
      {error && <p role="alert">{t(review ? "error" : "invalid")}</p>}
      <div className="line">
        {step > 0 && (
          <button onClick={() => go(step - 1)}>{t("agentBack")}</button>
        )}
        <button onClick={cancel}>{t("agentStop")}</button>
      </div>
    </div>
  );
}
