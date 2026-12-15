import { useState } from "react";
import {
  ArrowRight,
  Bot,
  ChevronLeft,
  ChartNoAxesCombined,
  Radio,
  Send,
  Sprout,
} from "lucide-react";
import { t } from "./lang";
export const sections = ["farmMode", "sensorMode", "businessMode"] as const;
export type Section = (typeof sections)[number];
const icons = [Sprout, Radio, ChartNoAxesCombined];
const steps = ["tourFarm", "tourSensor", "tourBusiness"];
const actions = ["tourStart", "tourRun", "tourRevenue"];
const examples = ["tourChoice", "sensorTitle", "tourPrice"];
export function Modes({
  active,
  open,
}: {
  active: string;
  open: (section: Section) => void;
}) {
  return (
    <div className="modebar">
      {sections.map((key, i) => {
        const Icon = icons[i];
        return (
          <button
            key={key}
            aria-pressed={active === key}
            onClick={() => open(key)}
          >
            <Icon size={20} />
            {t(key)}
          </button>
        );
      })}
    </div>
  );
}
export function Tour({
  open,
}: {
  open: (page: Section, startChat?: boolean) => void;
}) {
  const [step, select] = useState(0),
    [input, write] = useState(""),
    [sent, ask] = useState(""),
    [result, answer] = useState("");
  function show(i: number) {
    select(i);
    ask("");
    answer("");
  }
  function respond(q: string) {
    const text = q.trim().toLowerCase();
    if (!text) return;
    ask(q.trim());
    write("");
    if (
      text === t("tourChoice").toLowerCase() ||
      /нужен.*датчик|need a sensor|datchik kerak/.test(text)
    ) {
      select(0);
      answer("tourChoiceAnswer");
    } else if (
      text === t("tourPrice").toLowerCase() ||
      /токен|token/.test(text)
    ) {
      select(2);
      answer("tourPriceAnswer");
    } else if (
      /реклам|agrobank|reklama|бизнес|business|доход|выруч|revenue|biznes|tushum/.test(
        text,
      )
    ) {
      select(2);
      answer("tourBusiness");
    } else if (
      /влаж|симул|датчик|moist|sensor|simul|namlik|datchik/.test(text) &&
      !/без датчик|without sensor|datchiksiz/.test(text)
    ) {
      select(1);
      answer("tourSensor");
    } else if (
      /начать|полив|участ|график|фермер|farmer|farm|irrigat|water|field|sug.or|maydon|suv|datchiksiz|без датчик/.test(
        text,
      )
    ) {
      select(0);
      answer("tourFarm");
    } else answer("tourFallback");
  }
  return (
    <main className="tour">
      <div className="intro">
        <h1>{t("entryTitle")}</h1>
        <p>{t("entryText")}</p>
      </div>
      <section className="guideWindow">
        <div className="conversation">
          <div className="guideTitle">
            <span>
              <Bot size={27} />
            </span>
            <b>SuvPilot Copilot</b>
            <small>{t("tourFree")}</small>
          </div>
          <div aria-live="polite">
            {sent ? (
              <div className="asked">{sent}</div>
            ) : (
              <p>{t("tourHello")}</p>
            )}
            <div className="guideReply">
              <small>{step + 1} / 3</small>
              <h2>{t(sections[step])}</h2>
              <p>{t(result || steps[step])}</p>
            </div>
          </div>
          <div className="line">
            {step > 0 && (
              <button
                aria-label={t("agentBack")}
                onClick={() => show(step - 1)}
              >
                <ChevronLeft />
              </button>
            )}
            <button className="primary" onClick={() => open(sections[step])}>
              {t(actions[step])}
              <ArrowRight size={18} />
            </button>
            <button onClick={() => show((step + 1) % 3)}>
              {t(step === 2 ? "tourReset" : "tourNext")}
            </button>
          </div>
          <div className="shortQuestions">
            {examples.map((k) => (
              <button key={k} onClick={() => respond(t(k))}>
                {t(k)}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              respond(input);
            }}
          >
            <input
              name="tourInput"
              maxLength={220}
              placeholder={t("tourAsk")}
              aria-label={t("tourChoose")}
              value={input}
              onChange={(e) => write(e.target.value)}
            />
            <button
              className="primary"
              aria-label={t("send")}
              disabled={!input.trim()}
            >
              <Send size={19} />
            </button>
          </form>
        </div>
        <div className="tourSide">
          <div className="fieldPhoto" role="img" aria-label={t("farm")} />
          <div className="tourSteps">
            {sections.map((key, i) => {
              const Icon = icons[i];
              return (
                <button
                  key={key}
                  aria-current={step === i ? "step" : undefined}
                  onClick={() => show(i)}
                >
                  <Icon />
                  <span>
                    <small>0{i + 1}</small>
                    {t(key)}
                  </span>
                  <ArrowRight size={18} />
                </button>
              );
            })}
          </div>
          <button
            className="createByChat"
            onClick={() => open("farmMode", true)}
          >
            <Bot />
            {t("tourNew")}
          </button>
        </div>
      </section>
    </main>
  );
}
