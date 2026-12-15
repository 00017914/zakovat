import { useEffect, useState } from "react";
import {
  Droplets,
  Home,
  CalendarDays,
  MapPinned,
  Bot,
  ChevronLeft,
  ChevronRight,
  Plus,
  ArrowRight,
  Languages,
  Leaf,
} from "lucide-react";
import {
  api,
  getAuthToken,
  setAuthToken,
  type AuthUser,
  type SavedPlot,
} from "../lib/api";
import { langs, setLocale, initialLang, t, label, dateText } from "./lang";
import { today, demos, field, task, changeMonth, type Field } from "./plan";
import { Settings } from "./Forms";
import { Planner } from "./Planner";
import { Assistant } from "./Assistant";
import { TokenAccount, Tokens } from "./Tokens";
import { Campaign } from "./Campaign";
import "./monthly.css";
import { Tour, Modes, sections, type Section } from "./Tour";
import { Sensor } from "./Sensor";
import { Business, Offers } from "./Business";
import "./portal.css";

type Screen = Section | "tour" | "login";
function screenFromHash(): Screen {
  const target = window.location.hash.slice(1);
  return (
    sections.find((x) => x === target) ||
    (target === "login" ? "login" : "tour")
  );
}

type State = { fields: Field[]; revision: number; dirty?: boolean };
const post = (body: unknown) => ({
  method: "POST",
  body: JSON.stringify(body),
});
const pages = ["home", "calendar", "farm"];
const icons = [Home, CalendarDays, MapPinned];
function imported(plot: SavedPlot, user: string) {
  const f = field(plot);
  const old = localStorage.getItem(
    JSON.stringify(["farm-log", user, f.name, f.region]),
  );
  if (old)
    f.tasks = JSON.parse(old).map(
      (e: {
        date: string;
        note: string;
        cost: number;
        combined: boolean;
        done: boolean;
      }) => ({
        ...task(e.date, "06:00", "feed"),
        name: e.note,
        product: "other",
        cost: e.cost,
        combo: e.combined,
        done: e.done,
      }),
    );
  return f;
}
function Logo() {
  return (
    <span className="logo">
      <span>
        <Leaf size={22} />
        <Droplets size={14} />
      </span>
      SuvPilot
    </span>
  );
}
export default function Monthly() {
  const [queued, queue] = useState("");
  const [screen, screenTo] = useState<Screen>(screenFromHash);
  const [startGuide, guide] = useState(false);
  const [sample] = useState(() => demos()[1]);
  const [lang, language] = useState(initialLang);
  const [owner, user] = useState<AuthUser | null>(null),
    [state, set] = useState<State | null>(null);
  const [tab, page] = useState(0),
    [index, select] = useState(0),
    [month, period] = useState(today().slice(0, 7));
  const [newField, create] = useState<Field | null>(null),
    [chat, assist] = useState(false);
  const [busy, loading] = useState(!!getAuthToken()),
    [error, warn] = useState(""),
    [register, mode] = useState(false);
  const [sync, message] = useState(""),
    [retry, refresh] = useState(0);
  const [ready, boot] = useState(
    !getAuthToken() && sessionStorage.getItem("suvpilot-demo") === "1",
  );
  const key = "suvpilot.fields." + (owner?.email || "demo");
  const fields = state?.fields || [],
    f = fields[index];
  function go(i: number, keepAgent = false) {
    page(i);
    create(null);
    if (!keepAgent) assist(false);
    window.scrollTo(0, 0);
  }
  function enter(a: AuthUser | null) {
    sessionStorage.setItem("suvpilot-demo", a ? "0" : "1");
    user(a);
    select(0);
    go(0);
    warn("");
    message("");
    boot(true);
  }
  function open(section: Screen, wizard = false) {
    queue("");
    if (section === "farmMode" && !wizard) {
      go(0);
      if (!owner) {
        select(0);
        period(today().slice(0, 7));
      }
    }
    if ((section === "farmMode" || section === "tour") && !ready && !busy)
      enter(null);
    if (section === "login" && ready && !owner) {
      set(null);
      boot(false);
      sessionStorage.removeItem("suvpilot-demo");
    }
    guide(wizard);
    assist(wizard);
    create(wizard ? field() : null);
    if (wizard) page(2);
    if (screenFromHash() !== section)
      history.pushState(null, "", "#" + section);
    screenTo(section);
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    function back() {
      queue("");
      screenTo(screenFromHash());
      assist(false);
      guide(false);
      create(null);
    }
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);
  useEffect(() => {
    if (
      (screen === "farmMode" || screen === "tour" || screen === "sensorMode") &&
      !busy &&
      !ready
    )
      enter(null);
    if (screen === "login" && owner && ready) open("farmMode");
  }, [screen, ready, owner, busy]);
  useEffect(() => {
    setLocale(lang);
  }, [lang]);
  useEffect(() => {
    if (!getAuthToken()) return;
    let active = true;
    api<{ user: AuthUser }>("/auth/me")
      .then((r) => {
        if (active) enter(r.user);
      })
      .catch(() => {
        if (active) warn("authError");
      })
      .finally(() => {
        if (active) loading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!ready) return;
    let active = true;
    async function load() {
      const local = localStorage.getItem(key);
      const cached: State | null = local ? JSON.parse(local) : null;
      if (!owner) {
        const next = cached || { fields: demos(), revision: 0 };
        const old = next.fields[1];
        if (old?.demo === "dry") {
          const original: Field = {
            ...field(),
            id: old.id,
            demo: "dry",
            region: "Nukus",
            crop: "Cotton",
            method: "ditch",
            flow: 10,
            mode: "scheduled",
            days: [1, 4],
            duration: 90,
            start: "07:00",
          };
          if (JSON.stringify(original) === JSON.stringify(old))
            next.fields[1] = sample;
        }
        localStorage.setItem(key, JSON.stringify(next));
        set(next);
        return;
      }
      try {
        const remote = await api<State>("/calendar");
        if (cached?.dirty || (cached && cached.revision > remote.revision)) {
          if (active) set(cached);
          return;
        }
        if (!remote.revision) {
          const plots = await api<SavedPlot[]>("/plots");
          remote.fields = plots.map((p) => imported(p, owner!.email));
        }
        if (active) {
          localStorage.setItem(key, JSON.stringify(remote));
          set(remote);
        }
      } catch {
        if (active) {
          if (cached) {
            set(cached);
            message("offline");
          } else warn("error");
        }
      }
    }
    load().catch(() => active && warn("error"));
    return () => {
      active = false;
    };
  }, [key, ready, retry]);
  const [sending, send] = useState(false);
  useEffect(() => {
    if (!state?.dirty || !owner || sending || sync === "offline") return;
    const pending = state;
    send(true);
    message("sync");
    api<{ revision: number }>("/calendar", { ...post(pending), method: "PUT" })
      .then((r) => {
        set((current) => {
          if (!current || current.revision !== pending.revision) return current;
          const next = {
            ...current,
            dirty: current.fields !== pending.fields,
            revision: r.revision,
          };
          localStorage.setItem(key, JSON.stringify(next));
          return next;
        });
        message("saved");
      })
      .catch(() => message("offline"))
      .finally(() => send(false));
  }, [owner, state, sending, sync, key]);
  function commit(next: Field[]) {
    const updated = {
      fields: next,
      revision: state?.revision || 0,
      dirty: !!owner,
    };
    try {
      localStorage.setItem(key, JSON.stringify(updated));
    } catch {
      warn("error");
      return false;
    }
    set(updated);
    message(owner ? "sync" : "saved");
    return true;
  }
  function update(next: Field) {
    return commit(fields.map((x) => (x.id === next.id ? next : x)));
  }
  function createFromChat(next: Field) {
    if (fields.length >= 100 || !commit([...fields, next])) return false;
    select(fields.length);
    period(today().slice(0, 7));
    go(next.mode === "always" ? 0 : 2, true);
    return true;
  }
  async function logout() {
    if (owner) await api("/auth/logout", { method: "POST" }).catch(() => null);
    sessionStorage.removeItem("suvpilot-demo");
    setAuthToken(null);
    set(null);
    user(null);
    boot(false);
    warn("");
    go(0);
    open("tour");
  }
  const languages = (
    <div className="languages" aria-label={t("language")}>
      <Languages size={18} />
      {langs.map((l) => (
        <button
          key={l}
          aria-pressed={lang === l}
          onClick={() => {
            setLocale(l);
            language(l);
          }}
        >
          {l.slice(0, 2).toUpperCase()}
        </button>
      ))}
    </div>
  );
  const assistant = (
    <button
      className="helper"
      aria-label={t("ai")}
      onClick={() => assist(!chat)}
    >
      <Bot />
      <span>{t("ai")}</span>
      <Tokens compact />
    </button>
  );
  const portalHeader = (
    <div className="portalHeader">
      <button className="brand" onClick={() => open("tour")}>
        <Logo />
      </button>
      {screen !== "tour" && (
        <button className="tourBtn" onClick={() => open("tour")}>
          {t("tour")}
        </button>
      )}
      {languages}
      {owner ? (
        <button onClick={logout} disabled={sending}>
          {t("logout")}
        </button>
      ) : (
        <button
          className="primary"
          onClick={() => open("login")}
          disabled={busy}
        >
          {t("login")}
        </button>
      )}
      {screen !== "tour" && <Modes active={screen} open={open} />}
    </div>
  );
  if (
    screen === "tour" ||
    screen === "sensorMode" ||
    screen === "businessMode"
  ) {
    return (
      <div className="sp portal">
        {portalHeader}
        {screen === "tour" ? (
          <TokenAccount.Provider value={owner?.email || "demo"}>
            <Tour
              onField={(q) => {
                open("farmMode");
                queue(q);
                assist(true);
              }}
              open={open}
              lang={lang}
              create={(next) => {
                if (!ready || !state || !createFromChat(next)) return false;
                history.pushState(null, "", "#farmMode");
                screenTo("farmMode");
                return true;
              }}
            />
          </TokenAccount.Provider>
        ) : screen === "businessMode" ? (
          <Business />
        ) : (
          <>
            <Sensor
              f={
                fields.find(
                  (x) => x.demo === "autoPlot" && x.method === "drip",
                ) || sample
              }
            />
            <div className="nextDemo">
              <button className="primary" onClick={() => open("businessMode")}>
                {t("pitchDemo")}
                <ArrowRight />
              </button>
            </div>
          </>
        )}
      </div>
    );
  }
  if (!ready || screen === "login")
    return (
      <div className="sp login">
        <section>
          <Logo />
          <button onClick={() => open("tour")}>{t("tour")}</button>
          {languages}
          <h1>{t("intro")}</h1>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              loading(true);
              warn("");
              try {
                const r = await api<{ user: AuthUser; token: string }>(
                  register ? "/auth/register" : "/auth/login",
                  post({
                    email: String(data.get("email")).trim(),
                    password: data.get("password"),
                  }),
                );
                setAuthToken(r.token);
                enter(r.user);
                screenTo("farmMode");
                history.replaceState(null, "", "#farmMode");
              } catch {
                warn("authError");
              } finally {
                loading(false);
              }
            }}
          >
            <label>
              {t("email")}
              <input required type="email" name="email" autoComplete="email" />
            </label>
            <label>
              {t("password")}
              <input
                required
                type="password"
                name="password"
                autoComplete={register ? "new-password" : "current-password"}
                minLength={6}
              />
            </label>
            {error && <p role="alert">{t(error)}</p>}
            <button disabled={busy} className="primary">
              {t(busy ? "loading" : register ? "register" : "login")}
              <ArrowRight />
            </button>
          </form>
          <button disabled={busy} onClick={() => mode(!register)}>
            {t(register ? "login" : "register")}
          </button>
          <button
            disabled={busy}
            className="demoBtn"
            onClick={() => {
              setAuthToken(null);
              enter(null);
              screenTo("farmMode");
              history.replaceState(null, "", "#farmMode");
            }}
          >
            {t("guest")}
          </button>
        </section>
      </div>
    );
  if (!owner && tab === 0 && f?.demo === "qibray" && !newField)
    return (
      <div className="sp portal">
        {portalHeader}
        <main>
          <div className="line between">
            <h2>
              {t("farmMode")} · {label(f)}
            </h2>
            <small>
              {t(f.crop)} · {t("demoOnly")}
            </small>
          </div>
          <div className="duo">
            <Planner
              queued={queued}
              consumed={() => queue("")}
              simple
              create={createFromChat}
              key={f.id + month}
              f={f}
              month={month}
              tab={tab}
              update={update}
              go={go}
              chat={false}
              close={() => assist(false)}
              lang={lang}
            />
          </div>
          <Offers />
          <div className="nextDemo">
            <button className="primary" onClick={() => open("sensorMode")}>
              {t("switchDemo")}
              <ArrowRight />
            </button>
          </div>
        </main>
      </div>
    );
  return (
    <div className="sp">
      {portalHeader}
      <header>
        <div>
          <nav>
            {pages.map((p, i) => {
              const Icon = icons[i];
              return (
                <button
                  key={p}
                  aria-current={i === tab ? "page" : undefined}
                  onClick={() => go(i)}
                >
                  <Icon />
                  {t(p)}
                </button>
              );
            })}
          </nav>
        </div>
      </header>
      <TokenAccount.Provider value={owner?.email || "demo"}>
        <main>
          {error && (
            <p role="alert">
              {t(error)}{" "}
              <button
                onClick={() => {
                  warn("");
                  refresh(retry + 1);
                }}
              >
                {t("retry")}
              </button>
            </p>
          )}
          {!state && !error && <p>{t("loading")}</p>}
          {state && (
            <>
              <div className="line between">
                <div>
                  <small>
                    {t("hello")}
                    {owner ? ", " + owner.email.split("@")[0] : ""}!
                  </small>
                  {f ? (
                    <div className="line fieldName">
                      <select
                        aria-label={t("change")}
                        value={index}
                        onChange={(e) => {
                          const i = +e.target.value;
                          if (fields[i].demo === "autoPlot") {
                            open("sensorMode");
                            return;
                          }
                          select(i);
                          create(null);
                          assist(false);
                        }}
                      >
                        {fields.map((x, i) => (
                          <option key={x.id} value={i}>
                            {label(x)}
                          </option>
                        ))}
                      </select>
                      <span>
                        {t(f.region)} · {t(f.crop)}
                      </span>
                    </div>
                  ) : (
                    <h2>{t("setup")}</h2>
                  )}
                </div>
                {f && tab !== 2 && (
                  <div className="month">
                    <button
                      aria-label={t("previous")}
                      disabled={month === "2000-01"}
                      onClick={() => period(changeMonth(month, -1))}
                    >
                      <ChevronLeft />
                    </button>
                    <strong>
                      {dateText(month + "-01", {
                        month: "long",
                        year: "numeric",
                      })}
                    </strong>
                    <button
                      disabled={month === "2099-12"}
                      aria-label={t("nextMonth")}
                      onClick={() => period(changeMonth(month, 1))}
                    >
                      <ChevronRight />
                    </button>
                  </div>
                )}
              </div>
              {f?.demo && (
                <small className="demo">
                  {t("demo")} {t("local")}
                </small>
              )}
              {sync && (
                <small role="status">
                  {t(sync)}{" "}
                  {sync === "offline" && (
                    <button
                      onClick={() => {
                        message("");
                        if (!state.dirty) refresh(retry + 1);
                      }}
                    >
                      {t("retry")}
                    </button>
                  )}
                </small>
              )}
              {(!f || tab === 2) && (
                <>
                  <div className="line between">
                    {languages}
                    {f && !newField && (
                      <button onClick={() => create(field())}>
                        <Plus />
                        {t("new")}
                      </button>
                    )}
                  </div>
                  <Settings
                    key={newField?.id || f?.id || "new"}
                    f={newField || f || field()}
                    cancel={newField ? () => create(null) : undefined}
                    remove={
                      !newField && f
                        ? () => {
                            commit(fields.filter((x) => x.id !== f.id));
                            select(0);
                            go(0);
                          }
                        : undefined
                    }
                    save={(next) => {
                      if (newField || !f) {
                        commit([...fields, next]);
                        select(fields.length);
                      } else update(next);
                      go(0);
                    }}
                  />
                </>
              )}
              {f && (
                <>
                  <Planner
                    queued={queued}
                    consumed={() => queue("")}
                    create={createFromChat}
                    key={f.id + month}
                    f={f}
                    month={month}
                    tab={tab}
                    update={update}
                    go={go}
                    chat={chat && !newField}
                    close={() => assist(false)}
                    lang={lang}
                  />
                  <Campaign key={f.id + tab} f={f} tab={tab} />
                </>
              )}
              {assistant}
              {chat && (!f || newField) && (
                <Assistant
                  initialGuide={startGuide}
                  create={createFromChat}
                  key={lang}
                  facts={t("setup")}
                  lang={lang}
                  close={() => assist(false)}
                />
              )}
            </>
          )}
        </main>
      </TokenAccount.Provider>
    </div>
  );
}
