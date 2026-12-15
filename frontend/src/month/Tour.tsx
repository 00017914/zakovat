import { ArrowRight, ChartNoAxesCombined, Radio, Sprout } from "lucide-react";
import { Assistant } from "./Assistant";
import { t } from "./lang";
export const sections = ["farmMode", "sensorMode", "businessMode"] as const;
export type Section = (typeof sections)[number];
const icons = [Sprout, Radio, ChartNoAxesCombined];
export function Modes({
  active,
  open,
}: {
  active: string;
  open: (s: Section) => void;
}) {
  return (
    <div className="modebar">
      {sections.map((s, i) => {
        const Icon = icons[i];
        return (
          <button key={s} aria-pressed={s === active} onClick={() => open(s)}>
            <Icon size={20} />
            {t(s)}
          </button>
        );
      })}
    </div>
  );
}
export function Tour({
  onField,
  open,
  lang,
  create,
}: {
  open: (s: Section) => void;
  lang: string;
  onField: (q: string) => void;
  create: React.ComponentProps<typeof Assistant>["create"];
}) {
  return (
    <main className="welcome">
      <div className="intro">
        <small>{t("demoOnly")} · SuvPilot</small>
        <h1>{t("welcomeDemo")}</h1>
      </div>
      <div className="duo">
        <Assistant
          inline
          welcome
          onField={onField}
          key={lang}
          lang={lang}
          facts={["meetDemo", "manualDemo", "dripDemo", "tariffs"]
            .map(t)
            .join(" ")}
          create={create}
          close={() => {}}
        />
        <div className="routes">
          {sections.map((key, i) => {
            const Icon = icons[i];
            return (
              <button key={key} onClick={() => open(key)}>
                <Icon />
                <span>
                  <b>{t(key)}</b>
                  {i < 2 && <small>{t(i ? "dripDemo" : "manualDemo")}</small>}
                </span>
                <ArrowRight />
              </button>
            );
          })}
        </div>
      </div>
    </main>
  );
}
