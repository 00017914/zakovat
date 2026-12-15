import { useEffect, useRef, useState } from "react";
import { ArrowRight, Bot, Check, Lightbulb, X } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { t } from "./lang";
import {
  act,
  reply,
  topicOf,
  type Context,
  type Proposal,
  type Reply,
} from "./agent";
import { now, type Field } from "./plan";
import { FieldGuide } from "./FieldGuide";
import { Tokens, useUsage } from "./Tokens";

import { freeTokens } from "./price";
const topics = {
  promptSchedule: ["nextQ", "agentView", "agentMove", "agentDone", "whyPlan"],
  feed: ["agentFert", "agentFeed", "promptFeed"],
  promptPlanning: [
    "agentPlan",
    "agentAdd",
    "agentCare",
    "agentFlow",
    "agentNew",
  ],
  promptQuestion: [
    "promptOwn",
    "promptSavings",
    "promptPump",
    "promptRain",
    "promptMulch",
    "howDrip",
    "priceDemo",
    "frostQ",
  ],
  promptReport: ["promptMonth", "promptCosts", "promptFeed", "waterQ"],
};
type Topic = keyof typeof topics;
type Props = {
  queued?: string;
  consumed?: () => void;
  onField?: (q: string) => void;
  inline?: boolean;
  welcome?: boolean;

  initialGuide?: boolean;
  create: (f: Field) => boolean;
  facts: string;
  lang: string;
  close: () => void;
  answers?: Record<string, string>;
  context?: Context;
  navigate?: (page: number, section?: string) => void;
  apply?: (p: Proposal) => boolean;
  recommend?: (tip: string) => void;
};
type Turn = { question: string; result: Reply; source?: string };

export function Assistant({
  queued,
  consumed,
  onField,
  initialGuide = false,
  inline = false,
  welcome = false,
  create,
  facts,
  lang,
  close,
  answers,
  context,
  navigate,
  apply,
  recommend,
}: Props) {
  const [topic, setTopic] = useState<Topic | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const { record, total, key } = useUsage();
  const tariffKey = key + ".demoSubscription";
  const [plan, setPlan] = useState<"oneDemo" | "monthDemo" | null>(() =>
    Number(localStorage.getItem(tariffKey)) > Date.now() ? "monthDemo" : null,
  );
  function choose(value: typeof plan) {
    if (value === "monthDemo")
      localStorage.setItem(tariffKey, String(Date.now() + 30 * 86400000));
    setPlan(value);
  }
  const locked = total >= freeTokens && !plan;
  function charge() {
    record();
    if (plan === "oneDemo") choose(null);
  }
  const [guide, openGuide] = useState(initialGuide);
  const [question, ask] = useState("");
  const [pending, wait] = useState("");
  const current = turns[turns.length - 1];
  const active = current?.result;
  const last = useRef<HTMLDivElement>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    last.current?.scrollIntoView({ block: "nearest" });
  }, [turns, pending]);
  function respond(q: string, result: Reply, source?: string) {
    setTurns((old) => [...old.slice(-7), { question: q, result, source }]);
    if (!result.proposal) recommend?.(result.tip);
    if (result.page != null) navigate?.(result.page, result.section);
  }
  function confirm(accept: boolean) {
    const p = active?.proposal;
    if (!p) return;
    const action = t(accept ? "agentApply" : "agentStop");
    if (!accept) {
      respond(
        action,
        reply(t("agentNo"), "agentHelp", [
          "agentView",
          "agentPlan",
          "agentPlot",
        ]),
      );
      return;
    }
    if (
      !context ||
      context.f !== p.before ||
      (p.start && p.start < now().slice(0, 16))
    ) {
      respond(action, reply(t("agentChanged")));
      return;
    }
    if (!apply?.(p)) {
      respond(action, reply(t("error")));
      return;
    }
    const flow = p.before.flow !== p.after.flow;
    charge();
    const recorded = p.after.tasks.some(
      (e) => e.done && !p.before.tasks.find((x) => x.id === e.id)?.done,
    );
    const treatment = p.after.tasks.some(
      (e) => e.kind !== "water" && !p.before.tasks.includes(e),
    );
    respond(
      action,
      reply(
        t("agentSave") + "\n" + p.text,
        flow
          ? "agentRefresh"
          : p.generated
            ? "agentPlanTip"
            : recorded
              ? "agentTipDone"
              : treatment
                ? "agentDateTip"
                : "agentSoil",
        flow
          ? ["agentPlan", "agentView", "waterQ"]
          : treatment
            ? ["agentView", "agentFert", "agentCare"]
            : ["nextQ", "waterQ", "agentFeed", "agentFert"],
      ),
    );
  }
  const handled = useRef(false);
  useEffect(() => {
    if (!queued || locked || handled.current) return;
    handled.current = true;
    consumed?.();
    void submit(queued);
  }, [queued, locked]);
  async function submit(value: string) {
    const q = value.trim();
    if (!q || pending || locked) return;
    if (q === t("promptOwn")) {
      input.current?.focus();
      return;
    }
    ask("");
    setTopic(null);
    const lower = q.toLowerCase();
    const intent = topicOf(lower);
    const savings =
      /экономить|экономлю|экономия воды|сберечь воду|save (more|water|money)|tejash|камайтир/i.test(
        q,
      );
    const pump =
      q === t("promptPump") ||
      (/насос|pump|nasos/i.test(q) &&
        /эконом|платить|затрат|расходы|cost|save|xarajat/i.test(q));
    const more =
      current?.source === "saving" &&
      /^(а )?(ещ[её]|что ещ[её]|подробнее|ещ[её] совет|more|what else|yana|batafsil)[?!. ]*$/i.test(
        q,
      );
    if (
      more ||
      pump ||
      q === t("promptSavings") ||
      (savings &&
        !/токен|подписк|subscription|token|obuna|удобрен|fertiliz/i.test(q))
    ) {
      const line =
        more || (current?.source === "saving" && !pump)
          ? t("promptMoreText")
          : pump
            ? t("promptPumpText")
            : t("promptSaveText");
      const area =
        context?.f.billing === "area" && !more && !pump
          ? "\n" + t("promptArea")
          : "";
      charge();
      respond(
        q,
        reply(line + area, "agentSoil", [
          pump ? "promptSavings" : "promptPump",
          "promptMulch",
          "promptRain",
        ]),
        "saving",
      );
      return;
    }
    if (
      q === t("agentNew") ||
      /добав.*участ|созда.*участ|add (a )?(new )?field|maydon qo.sh/i.test(q)
    ) {
      openGuide(true);
      return;
    }
    if (
      active?.proposal &&
      /^(да|да, сохранить|сохрани|yes|ok|ha|tasdiqlayman)$/i.test(q)
    ) {
      confirm(true);
      return;
    }
    if (active?.proposal && /^(нет|не надо|отмена|no|bekor|yo.q)$/i.test(q)) {
      confirm(false);
      return;
    }
    const explain =
      /объясн|что такое|почему|зачем|как работает|как эконом|как сэконом|why|what is|how does|explain|nega|nima|qanday ishl|tushuntir/i.test(
        q,
      );
    if (onField && intent && intent !== "frost" && !explain) {
      onField(q);
      return;
    }
    const answer =
      /как понять|пора ли|как провер|когда поливать лучше|how (can i |do i )?(tell|check)|qanday tekshir|qanday bil/i.test(
        q,
      ) && /почв|земл|полив|влажн|soil|water|tuproq|sug.or/i.test(q)
        ? "soilDemo"
        : /кубометр|куб воды|cubic met|kub metr/i.test(q) &&
            (explain || welcome)
          ? "cubeDemo"
          : /гектар|hectare|gektar/i.test(q) && explain
            ? "hectareDemo"
            : q === t("priceDemo") ||
                /токен|подписк|тариф|token|subscription|obuna/i.test(q)
              ? "tariffs"
              : q === t("howDrip") ||
                  ((explain || welcome) &&
                    /автополив|капельн|датчик|drip|sensor|auto water|tomchi|datchik/i.test(
                      q,
                    ))
                ? "dripAnswer"
                : q === t("whyPlan") ||
                    (explain && /расписан|график|schedule|jadval/i.test(q))
                  ? "whyAnswer"
                  : "";
    if (answer) {
      charge();
      respond(
        q,
        reply(
          t(answer),
          "agentHelp",
          ["whyPlan", "howDrip", "priceDemo"].filter((k) => t(k) !== q),
        ),
      );
      return;
    }

    if (!welcome && !explain && !context && intent && intent !== "frost") {
      respond(q, reply(t("agentFirst"), "agentHelp", ["agentNew", "frostQ"]));
      return;
    }
    if (!explain && context && answers) {
      const result = act(q, context, answers, active?.expecting);
      if (result) {
        if (
          result.page != null ||
          intent.startsWith("prompt") ||
          intent === "nextQ" ||
          intent === "feed" ||
          (intent === "waterQ" && context.days.length)
        )
          charge();
        respond(q, result);
        return;
      }
    }
    wait(q);
    const controller = new AbortController();
    request.current = controller;
    const timeout = setTimeout(() => controller.abort(), 18000);
    try {
      const r = await api<{ answer: string; source: string; topic?: string }>(
        "/month/ask",
        {
          method: "POST",
          body: JSON.stringify({
            question: q,
            locale: lang,
            facts: [
              facts,
              ...turns
                .slice(-2)
                .map((x) => x.question + " → " + x.result.text.slice(0, 350)),
            ]
              .join("\n")
              .slice(-6000),
          }),
          signal: controller.signal,
        },
      );
      if (request.current !== controller) return;
      if (explain || !intent) r.topic = undefined;
      if (
        (["openai", "guide", "faq"].includes(r.source) && r.answer) ||
        (r.topic &&
          answers?.[r.topic] &&
          !(r.topic === "water" && !context?.days.length))
      )
        charge();
      const tip =
        r.source === "guide" || intent === "frost"
          ? "agentFrost"
          : r.topic === "feed"
            ? "agentFertTip"
            : r.source === "offline"
              ? "agentHelp"
              : context?.f.meter
                ? "agentSoil"
                : "agentWaterHelp";
      respond(
        q,
        reply(
          (r.topic && answers?.[r.topic]) || r.answer || t("error"),
          tip,
          context
            ? ["nextQ", "agentView", "agentFert", "agentFeed"]
            : ["agentNew", "frostQ"],
        ),
        r.source,
      );
    } catch (err) {
      if (request.current === controller) {
        respond(
          q,
          reply(
            err instanceof ApiError && err.status === 429
              ? t("limitAI")
              : t("error"),
            "agentHelp",
            ["agentView", "waterQ", "agentPlan"],
          ),
        );
        ask(q);
      }
    } finally {
      clearTimeout(timeout);
      wait("");
    }
  }
  const suggestions = topic
    ? topics[topic]
    : active?.expecting
      ? active.suggestions
      : (active?.suggestions.slice(0, 3) ?? []);
  return (
    <aside
      className={inline ? "panel agent inlineAgent" : "floating agent"}
      aria-label={t("ai")}
    >
      <div className="line between">
        <h3>
          <Bot /> Copilot
        </h3>
        {!inline && (
          <button onClick={close} aria-label={t("close")}>
            <X />
          </button>
        )}
      </div>
      <Tokens />
      {plan && (
        <small>
          {t("demoOnly")} · {t(plan)}
        </small>
      )}
      {guide ? (
        <FieldGuide
          create={(field) => {
            if (locked || !create(field)) return false;
            charge();
            return true;
          }}
          cancel={() => openGuide(false)}
        />
      ) : (
        <>
          <div className="dialogue" aria-live="polite">
            {!turns.length && !pending && (
              <p>
                {t(
                  welcome
                    ? "meetDemo"
                    : inline
                      ? "farmWelcome"
                      : context
                        ? "agentHello"
                        : "agentFirst",
                )}
              </p>
            )}
            {turns.map((turn, i) => (
              <div
                key={i}
                className="turn"
                ref={i === turns.length - 1 ? last : undefined}
              >
                <strong>{turn.question}</strong>
                <p>{turn.result.text}</p>
                {turn.source === "guide" && (
                  <a
                    href="https://www.extension.arizona.edu/publication/frost-protection"
                    target="_blank"
                    rel="noreferrer"
                  >
                    {t("guideSource")}
                  </a>
                )}
                {(!inline || turn.result.proposal) && (
                  <div className="tip">
                    <b>
                      <Lightbulb size={16} /> {t("agentTip")}
                    </b>
                    <br />
                    {turn.result.tip}
                  </div>
                )}
              </div>
            ))}
            {pending && (
              <div ref={last} role="status">
                {pending} · {t("loading")}
              </div>
            )}
          </div>
          {locked ? (
            <div className="line">
              <b>{t("chooseDemo")}</b>
              {(["oneDemo", "monthDemo"] as const).map((p) => (
                <button key={p} onClick={() => choose(p)}>
                  {t(p)}
                </button>
              ))}
            </div>
          ) : (
            !pending &&
            (active?.proposal ? (
              <div className="line">
                <button className="primary" onClick={() => confirm(true)}>
                  <Check size={18} />
                  {t("agentApply")}
                </button>
                <button onClick={() => confirm(false)}>{t("agentStop")}</button>
              </div>
            ) : (
              <div className="suggestions">
                {!active?.expecting && (
                  <div className="promptTopics">
                    {(Object.keys(topics) as Topic[]).map((k) => (
                      <button
                        key={k}
                        aria-pressed={topic === k}
                        onClick={() => {
                          setTopic(topic === k ? null : k);
                          if (k === "promptQuestion") input.current?.focus();
                        }}
                      >
                        {t(k)}
                      </button>
                    ))}
                  </div>
                )}
                {active?.expecting && (
                  <button
                    onClick={() =>
                      respond(
                        t("promptBack"),
                        reply(t("farmWelcome"), "agentHelp", []),
                      )
                    }
                  >
                    {t("promptBack")}
                  </button>
                )}
                {topic && welcome && topic !== "promptQuestion" && (
                  <small>{t("promptField")}</small>
                )}
                {!topic && !active?.expecting && suggestions.length > 0 && (
                  <small>{t("agentTry")}</small>
                )}
                {active?.slot && (
                  <button onClick={() => submit(active.slot!)}>
                    {t("agentSlot")} · {active.slot}
                  </button>
                )}
                {suggestions.map((key) => (
                  <button key={key} onClick={() => submit(t(key))}>
                    {t(key)}
                  </button>
                ))}
              </div>
            ))
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit(question);
            }}
          >
            <input
              required
              ref={input}
              name="question"
              placeholder={t("ask")}
              aria-label={t("ask")}
              autoComplete="off"
              maxLength={500}
              disabled={!!pending}
              value={question}
              onChange={(e) => ask(e.target.value)}
            />
            <button
              disabled={locked || !!pending || !question.trim()}
              className="primary"
              aria-label={t("send")}
            >
              <ArrowRight />
            </button>
          </form>
        </>
      )}
    </aside>
  );
}
