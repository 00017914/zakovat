import {
  generate,
  issues,
  summary,
  task,
  now,
  minute,
  clock,
  windowFor,
  dates,
  volume,
  sum,
  products,
  pad,
  type Field,
  type Day,
  type Task,
} from "./plan";
import { t, vol, fmt, dateText, label } from "./lang";

export type Context = { f: Field; month: string; days: Day[]; failed: boolean };
export type Proposal = {
  before: Field;
  after: Field;
  text: string;
  target: number;
  start?: string;
  generated?: boolean;
};
export type Reply = {
  text: string;
  tip: string;
  suggestions: string[];
  proposal?: Proposal;
  page?: number;
  section?: string;
  expecting?: string;
  slot?: string;
  topic?: string;
};
export function reply(
  text: string,
  tip = "agentHelp",
  suggestions = ["agentPlan", "nextQ", "waterQ"],
): Reply {
  return { text, tip: t(tip), suggestions };
}
export function topicOf(q: string) {
  const preset = [
    "promptMonth",
    "promptFeed",
    "promptCosts",
    "agentPlan",
    "agentView",
    "agentAdd",
    "agentDone",
    "agentFert",
    "agentFeed",
    "agentCare",
    "agentMove",
    "agentFlow",
    "waterQ",
    "nextQ",
  ].find(
    (k) =>
      t(k)
        .toLowerCase()
        .replace(/[’‘ʻʼ`]/g, "'") === q.replace(/[’‘ʻʼ`]/g, "'"),
  );
  if (preset) return preset;
  if (
    /отч[её]т|итоги.*месяц|monthly report|month.*summary|oylik hisobot|oy yakuni/.test(
      q,
    )
  )
    return "promptMonth";
  if (
    /сколько.*потратил|расходы за месяц|what did i spend|qancha sarfladim/.test(
      q,
    )
  )
    return "promptCosts";
  if (/(какие удобр|что).*вн[её]с|what fertiliz.*apply/.test(q))
    return "promptFeed";
  if (/замороз|мороз|холод|sovuq|frost|freeze|ayoz/.test(q)) return "frost";
  if (/покаж|откро|перей|вывед|och|ko.rsat|open|show|go to/.test(q)) {
    if (/удобр|подкорм|o.g.it|fertili/.test(q)) return "agentFert";
    if (/настро|участ|maydon|settings|field/.test(q)) return "agentPlot";
    if (/главн|bosh sahifa|home/.test(q)) return "agentHome";
    if (/распис|график|календар|jadval|schedule|calendar/.test(q))
      return "agentView";
  }
  if (/^(не |не надо|don.t |do not |cancel|отмен)/.test(q)) return "";
  if (
    /(запланир|добав|запиши).*(удобр|подкорм)|o.g.itlashni rejala|schedule fertili/.test(
      q,
    )
  )
    return "agentFeed";
  if (
    /(запланир|добав|запиши).*обработ|ishlov berishni rejala|schedule plant treatment/.test(
      q,
    )
  )
    return "agentCare";
  if (
    /перенес|перенос|сдвин|ko.chir|reschedule|move (the |my )?(next )?(irrigation|watering)/.test(
      q,
    )
  )
    return "agentMove";
  if (
    /я полил|полив (провед|выполн|осуществ|сделан)|отметь.*полив|sug.ordim|sug.orish.*bajar|finished watering|i watered|mark.*(irrigation|water).*done/.test(
      q,
    )
  )
    return "agentDone";
  if (
    /добав.*полив|запланируй полив|назначь полив|sug.orish.*qo.sh|add (an )?(irrigation|watering)/.test(
      q,
    )
  )
    return "agentAdd";
  if (
    /(состав|созда|сдела|пересчит|постро|обнов|спланир|рассчита).*(график|распис|полив)|jadval.*tuz|plan irrigation|(?:create|build|recalculate).*schedule/.test(
      q,
    )
  )
    return "agentPlan";
  if (
    /(измени|поменя|установ|задай).*(расход|подач|поток)|oqim.*o.zgartir|(?:set|change).*flow/.test(
      q,
    )
  )
    return "agentFlow";
  if (/график|расписание|jadval|schedule/.test(q) && q.length < 18)
    return "agentView";
  if (
    /^(когда.*полив|следующий полив|keyingi sug.orish|when.*irrigation)/.test(q)
  )
    return "nextQ";
  if (/сколько.*вод|объ.м воды|qancha suv|how much water/.test(q))
    return "waterQ";
  if (/сколько.*удобр|какие удобр|o.g.it.*qancha|how much fertili/.test(q))
    return "feed";
  return "";
}
export function act(
  input: string,
  context: Context,
  answers: Record<string, string>,
  expecting = "",
  stamp = now(),
): Reply | undefined {
  const { f, month, days, failed } = context;
  const q = input
    .trim()
    .toLowerCase()
    .replace(/[’‘ʻʼ\`]/g, "'");
  const topic =
    topicOf(q) ||
    (/^\d|завтра|сегодня|tomorrow|today|bugun|ertaga/.test(q) ? expecting : "");
  const s = summary(f, month, days, stamp);
  const current = stamp.slice(0, 10),
    at = stamp.slice(0, 16);
  const upcoming = s.water.find((e) => !e.done && e.date + "T" + e.time >= at);
  const advice = s.gap > 0 ? "agentDry" : "agentSoil";
  const view = ["agentView", "nextQ", "waterQ"];
  const describe = (e: Task) =>
    dateText(e.date) +
    " · " +
    e.time +
    " · " +
    e.minutes +
    " " +
    t("waterMinutes") +
    " · ≈ " +
    vol(volume(f, e));
  function propose(
    after: Field,
    text: string,
    target = 1,
    start?: string,
    generated = false,
    tip = "agentCheck",
  ): Reply {
    return {
      ...reply(label(f) + "\n" + text + "\n" + t("agentReview"), tip, []),
      proposal: { before: f, after, text, target, start, generated },
    };
  }
  if (!topic && ["agentFeed", "agentCare"].includes(expecting)) {
    const example = dates(month).find((d) => d + "T09:00" > at);
    if (!example) return reply(t("past"), "agentHelp", view);
    if (input.length > 120)
      return reply(t("invalid"), "agentHelp", [expecting]);
    return {
      ...reply(t("agentDateTime") + " " + example + " 09:00", "agentDateTip", [
        "agentView",
      ]),
      expecting: expecting + "|" + input,
    };
  }
  if (topic.startsWith("agentFeed|") || topic.startsWith("agentCare|")) {
    const name = topic.slice(topic.indexOf("|") + 1);
    const kind = topic.startsWith("agentFeed") ? "feed" : "care";
    const match = q.match(
      /^(\d{4}-\d{2}-\d{2}|\d{1,2}\.\d{1,2}|завтра|сегодня|today|tomorrow|ertaga|bugun)\s+(?:в |at )?(\d{1,2}):(\d\d)$/,
    );
    const retry = {
      ...reply(t("invalid") + " · " + month + " · 09:00", "agentDateTip", [
        "agentView",
      ]),
      expecting,
    };
    if (!match || +match[2] > 23 || +match[3] > 59) return retry;
    const d = match[1],
      parts = d.split(".");
    const date =
      parts.length === 2
        ? month.slice(0, 4) + "-" + pad(+parts[1]) + "-" + pad(+parts[0])
        : /завтра|tomorrow|ertaga/.test(d)
          ? new Date(Date.parse(current) + 86400000).toISOString().slice(0, 10)
          : /сегодня|today|bugun/.test(d)
            ? current
            : d;
    const time = pad(+match[2]) + ":" + match[3];
    if (
      !dates(month).includes(date) ||
      date + "T" + time <= at ||
      s.events.some(
        (x) => x.date === date && x.time === time && x.kind === kind,
      )
    )
      return retry;
    const product =
      kind === "feed"
        ? products.find((k) => t(k).toLowerCase() === name.toLowerCase()) ||
          "other"
        : undefined;
    const entry = { ...task(date, time, kind), product, name };
    return propose(
      { ...f, tasks: [...f.tasks, entry] },
      t(kind) + " · " + name + " · " + dateText(date) + " " + time,
      1,
      date + "T" + time,
      false,
      "agentDateTip",
    );
  }
  switch (topic) {
    case "promptMonth":
    case "promptCosts":
    case "promptFeed": {
      const feeds = s.done.filter((e) => e.kind === "feed");
      const items = topic === "promptFeed" ? feeds : s.done;
      const lines = [
        label(f) +
          " · " +
          dateText(month + "-01", { month: "long", year: "numeric" }),
        t("promptDetails"),
      ];
      if (topic === "promptMonth")
        lines.push(
          t("water") +
            " · " +
            t("done") +
            " " +
            s.water.filter((e) => e.done).length +
            " / " +
            s.water.length,
          t("actual") + " · " + vol(s.actual),
          t("planned") + " · " + vol(s.planned),
          t("feed") + " · " + t("done") + " " + feeds.length,
          t("care") +
            " · " +
            t("done") +
            " " +
            s.done.filter((e) => e.kind === "care").length,
        );
      if (!items.length) lines.push(t("promptEmpty"));
      if (topic === "promptFeed")
        for (const e of feeds)
          lines.push(
            dateText(e.date) +
              " · " +
              (e.product && e.product !== "other"
                ? t(e.product)
                : e.name || t("feed")) +
              (e.kg != null ? " · " + fmt(e.kg) + " " + t("kg") : ""),
          );
      if (topic === "promptCosts")
        for (const k of ["water", "feed", "care"])
          lines.push(
            t(k) +
              " · " +
              fmt(sum(items.filter((e) => e.kind === k).map((e) => e.cost))) +
              " " +
              t("bizUnit"),
          );
      lines.push(
        t("promptRecorded") +
          " · " +
          fmt(sum(items.map((e) => e.cost))) +
          " " +
          t("bizUnit"),
      );
      return reply(
        lines.join("\n"),
        "agentSoil",
        ["promptMonth", "promptFeed", "promptCosts", "waterQ"].filter(
          (k) => k !== topic,
        ),
      );
    }
    case "agentFeed":
    case "agentCare":
      return {
        ...reply(
          t(topic === "agentFeed" ? "agentProduct" : "agentTreatment"),
          "agentDateTip",
          topic === "agentFeed"
            ? products.filter((x) => x !== "other")
            : ["agentCareExample"],
        ),
        expecting: topic,
      };
    case "agentHome":
      return {
        ...reply(t("home") + " · " + label(f), advice, [
          "waterQ",
          "agentView",
          "agentFert",
        ]),
        page: 0,
      };
    case "agentPlot":
      return {
        ...reply(t("farm") + " · " + label(f), "agentHours", [
          "agentFlow",
          "agentPlan",
          "agentHome",
        ]),
        page: 2,
      };
    case "agentFert":
      return {
        ...reply(answers.feed, "agentFertTip", [
          "agentView",
          "agentHome",
          "waterQ",
        ]),
        page: 0,
        section: "nutrition",
      };
    case "agentView":
      return {
        ...reply(
          t("schedule") +
            " · " +
            dateText(month + "-01", { month: "long", year: "numeric" }) +
            "\n" +
            (s.water.length ? answers.next : t("scheduleEmpty")),
          s.conflicts ? "review" : advice,
          upcoming
            ? ["agentMove", "agentDone", "agentAdd"]
            : ["agentPlan", "agentAdd", "agentHome"],
        ),
        page: 1,
      };
    case "nextQ":
      return reply(
        answers.next,
        upcoming ? "agentWaterHelp" : "agentPlanTip",
        upcoming
          ? ["agentMove", "agentView", "agentDone"]
          : ["agentPlan", "agentAdd", "agentView"],
      );
    case "waterQ":
      return reply(answers.water, advice, [
        "agentPlan",
        "agentView",
        "agentPlot",
      ]);
    case "feed":
      return reply(answers.feed, "agentFertTip", [
        "agentFert",
        "agentView",
        "waterQ",
      ]);
    case "agentPlan": {
      if (!f.flow)
        return reply(t("noFlow"), "agentHours", ["agentFlow", "agentPlot"]);
      if (!days.length)
        return reply(t(failed ? "error" : "loading"), "agentHelp", [
          "agentPlan",
          "agentView",
        ]);
      const tasks = generate(f, days, stamp);
      const fresh = tasks
        .filter((e) => e.auto && !f.tasks.includes(e))
        .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
      if (!fresh.length)
        return reply(t("noSlots"), "agentHours", ["agentPlot", "agentView"]);
      const after = {
        ...f,
        tasks,
        made: Array.from(new Set([...f.made, month])),
      };
      if (after.tasks.some((e) => e.combo && !issues(f, e) && issues(after, e)))
        return reply(t("agentTogether"), "review", ["agentView"]);
      return propose(
        after,
        dateText(month + "-01", { month: "long", year: "numeric" }) +
          " · " +
          t("water") +
          " × " +
          fresh.length +
          " · ≈ " +
          vol(sum(fresh.map((e) => volume(f, e)))) +
          "\n" +
          t("next") +
          " · " +
          describe(fresh[0]) +
          "\n" +
          t("agentReplace"),
        1,
        fresh[0].date + "T" + fresh[0].time,
        true,
        s.gap > 0 ? "agentDry" : "agentCheck",
      );
    }
    case "agentFlow": {
      const raw = q.match(/-?\d+(?:[.,]\d+)?/g);
      const flow = raw?.length === 1 ? Number(raw[0].replace(",", ".")) : 0;
      if (flow <= 0 || flow > 1e7 || /мин|minute|l\/|л\/|сек/.test(q))
        return {
          ...reply(t("agentNeedFlow"), "agentRefresh", ["agentPlot"]),
          expecting: topic,
        };
      const after = { ...f, flow };
      if (after.tasks.some((e) => !issues(f, e) && issues(after, e)))
        return reply(t("blocked"), "agentHours", ["agentPlot", "agentView"]);
      return propose(
        after,
        t("flow") + " · " + fmt(f.flow) + " → " + fmt(flow),
        0,
        undefined,
        false,
        "agentRefresh",
      );
    }
    case "agentDone": {
      const done = s.water
        .filter((e) => !e.done && e.date + "T" + e.time <= at)
        .slice(-1)[0];
      if (!done) return reply(t("agentNoDue"), "agentPlanTip", view);
      return propose(
        {
          ...f,
          tasks: f.tasks.map((e) =>
            e.id === done.id
              ? { ...e, done: true, auto: false, volume: volume(f, e) }
              : e,
          ),
        },
        t("watered") + " · " + describe(done),
        1,
        undefined,
        false,
        "agentDoneTip",
      );
    }
    case "agentMove":
    case "agentAdd": {
      const moving = topic === "agentMove";
      if (moving && !upcoming)
        return reply(t("noPending"), "agentHelp", ["agentPlan", "agentAdd"]);
      if (!f.flow)
        return reply(t("noFlow"), "agentHours", ["agentFlow", "agentPlot"]);
      const old = moving ? upcoming : undefined;
      const duration = q.match(/(\d+)\s*(?:мин|min|daqiqa)/)?.[1];
      const minutes = Number(duration ?? old?.minutes ?? 30);
      const time = q.match(/(?:^|\s)(\d{1,2}):(\d{2})(?!\d)/);
      const explicit = q.match(/\d{4}-\d{2}-\d{2}/)?.[0];
      const local = q.match(/(\d{1,2})\.(\d{1,2})(?:\.(\d{4}))?/);
      const tomorrow = new Date(Date.parse(current) + 86400000)
        .toISOString()
        .slice(0, 10);
      const date =
        explicit ||
        (local
          ? (local[3] || month.slice(0, 4)) +
            "-" +
            pad(+local[2]) +
            "-" +
            pad(+local[1])
          : /завтра|tomorrow|ertaga/.test(q)
            ? tomorrow
            : /сегодня|today|bugun/.test(q)
              ? current
              : undefined);
      const when = time ? pad(+time[1]) + ":" + time[2] : undefined;
      const e = { ...(old ?? task(current, "00:00")), minutes, auto: false };
      const noSlot = () =>
        reply(t("agentNoSlot"), "agentHours", ["agentPlot", "agentView"]);
      if (
        minutes < 1 ||
        minutes > 1440 ||
        (when && (+time![1] > 23 || +time![2] > 59)) ||
        (date && !dates(month).includes(date))
      )
        return reply(t("invalid") + " · " + month, "agentCheck", [
          "agentView",
          topic,
        ]);
      const choices = dates(month).filter(
        (d) => d >= current && (!date || d === date),
      );
      let choice: Task | undefined;
      for (const d of choices) {
        const [lo, hi] = windowFor(f, d);
        const from = when
          ? minute(when)
          : Math.max(
              lo,
              d === current ? minute(at.slice(11)) + 1 : 0,
              f.mode === "always" ? 360 : lo,
            );
        for (let i = from; i + minutes <= hi; i += 15) {
          const candidate = { ...e, date: d, time: clock(i) };
          if (
            d + "T" + candidate.time > at &&
            (!old || old.date !== d || old.time !== candidate.time) &&
            !issues(f, candidate)
          ) {
            choice = candidate;
            break;
          }
          if (when) break;
        }
        if (choice) break;
      }
      if (!choice)
        return date || when
          ? reply(t("blocked"), "agentHours", [topic, "agentView", "agentPlot"])
          : noSlot();
      if (!date && !when)
        return {
          ...reply(t("agentNeedTime") + "\n" + describe(choice), "agentCheck", [
            "agentView",
          ]),
          expecting: topic,
          slot:
            choice.date +
            " " +
            choice.time +
            " " +
            minutes +
            " " +
            t("waterMinutes"),
        };
      const after = {
        ...f,
        tasks: old
          ? f.tasks.map((x) => (x.id === old.id ? choice! : x))
          : [...f.tasks, choice],
      };
      if (after.tasks.some((x) => x.combo && !issues(f, x) && issues(after, x)))
        return reply(t("agentTogether"), "review", ["agentView"]);
      return propose(
        after,
        (old ? describe(old) + " → " : "") + describe(choice),
        1,
        choice.date + "T" + choice.time,
      );
    }
  }
}
