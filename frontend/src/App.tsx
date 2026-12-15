import { useEffect, useState } from "react";
import type { ComponentType, InputHTMLAttributes, ReactNode } from "react";
import { FarmInputs, FarmPanel, type Farm } from "./Farm";
import {
  Activity,
  BarChart3,
  Bot,
  CalendarDays,
  CheckCircle2,
  ClipboardCopy,
  CloudSun,
  Download,
  Droplets,
  Gauge,
  Leaf,
  Loader2,
  MapPinned,
  MessageSquare,
  PiggyBank,
  Send,
  ShieldCheck,
  LogIn,
  LogOut,
  Sprout,
  SunMedium,
  Target,
  Trash2,
  TrendingDown,
  UserCircle2,
  UserPlus,
  Waves,
  Zap,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  api,
  guestOverviewProfile,
  getAuthToken,
  setAuthToken,
  type AuthUser,
  defaultProfile,
  type Metadata,
  type PlotProfile,
  type PortfolioResult,
  type RecommendationResult,
  type SavedPlot,
} from "./lib/api";

type Tab =
  | "Overview"
  | "Create Plan"
  | "AI Copilot"
  | "Impact Dashboard"
  | "Portfolio View"
  | "Roadmap";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
  source?: string;
};

type AuthMode = "login" | "register";

type AreaUnit = "m2" | "ha";
type CropCategoryId =
  | "vegetables"
  | "grains"
  | "technical"
  | "orchards"
  | "landscaping";

type PlanFormState = {
  name: string;
  location: string;
  cropCategory: CropCategoryId;
  cropTypes: string[];
  areaUnit: AreaUnit;
  areaValue: string;
  soilType: string;
  irrigationMethod: string;
  baselineIrrigations: string;
  baselineWaterPerEvent: string;
  costPerM3: string;
};

const tabs: Tab[] = [
  "Overview",
  "Create Plan",
  "AI Copilot",
  "Impact Dashboard",
  "Portfolio View",
  "Roadmap",
];

const tabLabels: Record<Tab, string> = {
  Overview: "Обзор",
  "Create Plan": "Создать план",
  "AI Copilot": "AI-копилот",
  "Impact Dashboard": "Эффект",
  "Portfolio View": "Портфель",
  Roadmap: "Дорожная карта",
};

const samplePrompts = [
  "Почему завтра стоит отложить полив?",
  "Как сократить расход воды на этой неделе?",
  "Какой день самый рискованный?",
  "Сгенерируй короткий отчет для водного управления.",
  "Что изменится, если перейти на капельное орошение?",
];

const riskOrder = { High: 3, Medium: 2, Low: 1 };
const riskLabels = {
  High: "Высокий",
  Medium: "Средний",
  Low: "Низкий",
};
const riskClasses = {
  High: "bg-rose-50 text-rose-700 border-rose-200",
  Medium: "bg-amber-50 text-amber-700 border-amber-200",
  Low: "bg-emerald-50 text-emerald-700 border-emerald-200",
};
const priorityFill = {
  High: "#e11d48",
  Medium: "#d97706",
  Low: "#16a34a",
};

const sourceLabels: Record<string, string> = {
  local: "локально",
  openai: "OpenAI",
  fallback: "шаблон",
  error: "ошибка",
};

const locationLabels: Record<string, string> = {
  Tashkent: "Ташкент",
  Samarkand: "Самарканд",
  Bukhara: "Бухара",
  Namangan: "Наманган",
  Andijan: "Андижан",
  Fergana: "Фергана",
  Karshi: "Карши",
  Nukus: "Нукус",
  Almaty: "Алматы",
  Bishkek: "Бишкек",
  Dushanbe: "Душанбе",
};

const cropLabels: Record<string, string> = {
  Cotton: "Хлопок",
  Wheat: "Пшеница",
  Tomato: "Томаты",
  Cucumber: "Огурцы",
  Orchard: "Сад",
  "Greenhouse greens": "Тепличная зелень",
  "Urban lawn / park": "Городской газон / парк",
};

const cropCategoryLabels: Record<CropCategoryId, string> = {
  vegetables: "Овощи",
  grains: "Зерновые",
  technical: "Технические",
  orchards: "Сады",
  landscaping: "Озеленение",
};

const cropCatalog: Record<CropCategoryId, string[]> = {
  vegetables: ["Tomato", "Cucumber", "Greenhouse greens"],
  grains: ["Wheat"],
  technical: ["Cotton"],
  orchards: ["Orchard"],
  landscaping: ["Urban lawn / park"],
};

const soilLabels: Record<string, string> = {
  Sandy: "Песчаная",
  Loamy: "Суглинистая",
  Clay: "Глинистая",
};

const irrigationLabels: Record<string, string> = {
  "Flood / furrow": "Бороздовый / поверхностный",
  Sprinkler: "Дождевание",
  Drip: "Капельное",
};

const areaUnitLabels: Record<AreaUnit, string> = {
  m2: "м2",
  ha: "га",
};

const impactRiskFilters = [
  { value: "all", label: "Все риски" },
  { value: "High", label: "Высокий" },
  { value: "Medium", label: "Средний" },
  { value: "Low", label: "Низкий" },
] as const;

const portfolioPriorityFilters = [
  { value: "all", label: "Все приоритеты" },
  { value: "High", label: "Высокий" },
  { value: "Medium", label: "Средний" },
  { value: "Low", label: "Низкий" },
] as const;

const numberFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 1,
});
const wholeFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 0,
});

function fmt(value?: number | null, suffix = "") {
  if (value === undefined || value === null || Number.isNaN(value)) return "0";
  return `${numberFormatter.format(value)}${suffix}`;
}

function fmtWhole(value?: number | null, suffix = "") {
  if (value === undefined || value === null || Number.isNaN(value)) return "0";
  return `${wholeFormatter.format(value)}${suffix}`;
}

function emptyPortfolio(): PortfolioResult {
  return {
    plots: [],
    summary: {
      total_plots: 0,
      total_water_saved_m3: 0,
      total_cost_saved_uzs: 0,
      total_co2_saved_kg: 0,
      priority_counts: {
        High: 0,
        Medium: 0,
        Low: 0,
      },
    },
  };
}

function App() {
  const [activeTab, setActiveTab] = useState<Tab>("Overview");
  const [metadata, setMetadata] = useState<Metadata | null>(null);
  const [profile, setProfile] = useState<PlotProfile>(defaultProfile);
  const [result, setResult] = useState<RecommendationResult | null>(null);
  const [portfolio, setPortfolio] = useState<PortfolioResult | null>(null);
  const [savedPlots, setSavedPlots] = useState<SavedPlot[]>([]);
  const [naturalText, setNaturalText] = useState(
    "У меня теплица с томатами 1,5 гектара рядом с Ташкентом, суглинистая почва, капельное орошение, обычно поливаем 4 раза в неделю."
  );
  const [extractMessage, setExtractMessage] = useState("");
  const [chatInput, setChatInput] = useState(samplePrompts[1]);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "Спросите о плане полива, рискованных днях, экономии или о том, как объяснить рекомендацию управляющему.",
      source: "local",
    },
  ]);
  const [report, setReport] = useState("");
  const [toast, setToast] = useState("");
  const [apiError, setApiError] = useState("");
  const [loadingPlan, setLoadingPlan] = useState(false);
  const [loadingExtract, setLoadingExtract] = useState(false);
  const [loadingChat, setLoadingChat] = useState(false);
  const [loadingReport, setLoadingReport] = useState(false);
  const [loadingPortfolio, setLoadingPortfolio] = useState(false);
  const [deletingPlotId, setDeletingPlotId] = useState<number | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [authOpen, setAuthOpen] = useState(false);
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [loadingAuth, setLoadingAuth] = useState(false);

  useEffect(() => {
    void loadInitialData();
  }, []);

  async function loadInitialData() {
    setApiError("");
    setToast("");
    let currentUser: AuthUser | null = null;
    if (getAuthToken()) {
      currentUser = await loadSession();
    }
    try {
      const meta = await api<Metadata>("/metadata");
      setMetadata(meta);
    } catch (error) {
      setApiError(readError(error));
    }
    if (currentUser) {
      setResult(null);
      setProfile(defaultProfile);
      setPortfolio(emptyPortfolio());
      await Promise.all([loadSavedPlots(), loadPortfolio(true)]);
      return;
    }

    setSavedPlots([]);
    setProfile(defaultProfile);
    await createPlan(guestOverviewProfile, false, false, false);
    await loadPortfolio(false);
  }

  async function loadSession(): Promise<AuthUser | null> {
    try {
      const response = await api<{ user: AuthUser }>("/auth/me");
      setAuthUser(response.user);
      return response.user;
    } catch {
      setAuthToken(null);
      setAuthUser(null);
      return null;
    }
  }

  async function createPlan(
    nextProfile = profile,
    jumpToImpact = true,
    persist = true,
    syncProfile = true
  ) {
    setLoadingPlan(true);
    setApiError("");
    try {
      const recommendation = await api<RecommendationResult>("/recommendations", {
        method: "POST",
        headers: {
          "X-SuvPilot-Persist": persist ? "true" : "false",
        },
        body: JSON.stringify(nextProfile),
      });
      setResult(recommendation);
      if (syncProfile) {
        setProfile(recommendation.field_profile);
      }
      if (authUser && persist) {
        await Promise.all([loadSavedPlots(), loadPortfolio(true)]);
      }
      if (jumpToImpact) setActiveTab("Impact Dashboard");
    } catch (error) {
      setApiError(readError(error));
    } finally {
      setLoadingPlan(false);
    }
  }

  async function loadSavedPlots() {
    try {
      const response = await api<SavedPlot[]>("/plots");
      setSavedPlots(response);
    } catch (error) {
      setSavedPlots([]);
      setApiError(readError(error));
    }
  }

  async function loadPortfolio(useUserPortfolio = Boolean(authUser)) {
    setLoadingPortfolio(true);
    if (useUserPortfolio) {
      setPortfolio(emptyPortfolio());
    }
    try {
      const response = await api<PortfolioResult>(
        useUserPortfolio ? "/portfolio" : "/portfolio/demo"
      );
      setPortfolio(response);
    } catch (error) {
      if (useUserPortfolio) {
        setPortfolio(emptyPortfolio());
      }
      setApiError(readError(error));
    } finally {
      setLoadingPortfolio(false);
    }
  }

  async function deleteSavedPlot(plotId: number, plotName: string) {
    if (!authUser) return;
    const confirmed =
      typeof window === "undefined"
        ? true
        : window.confirm(`Удалить участок «${plotName}» из вашего профиля?`);
    if (!confirmed) return;

    setDeletingPlotId(plotId);
    setApiError("");
    try {
      await api<{ status: string; plot_id: number }>(`/plots/${plotId}`, {
        method: "DELETE",
      });
      if (result?.plot_id === plotId) {
        setResult(null);
        setReport("");
      }
      await Promise.all([loadSavedPlots(), loadPortfolio(true)]);
      setToast(`Участок «${plotName}» удален из профиля.`);
    } catch (error) {
      setApiError(readError(error));
    } finally {
      setDeletingPlotId(null);
    }
  }

  function openAuth(mode: AuthMode) {
    setAuthMode(mode);
    setAuthError("");
    setAuthPassword("");
    if (mode === "register" && !authEmail) {
      setAuthEmail("");
    }
    setAuthOpen(true);
  }

  async function submitAuth() {
    if (!authEmail.trim() || !authPassword.trim()) {
      setAuthError("Введите email и пароль.");
      return;
    }

    setLoadingAuth(true);
    setAuthError("");
    setApiError("");
    try {
      const response = await api<{ token: string; user: AuthUser }>(
        authMode === "login" ? "/auth/login" : "/auth/register",
        {
          method: "POST",
          body: JSON.stringify({
            email: authEmail.trim(),
            password: authPassword,
          }),
        }
      );
      setAuthToken(response.token);
      setAuthUser(response.user);
      setAuthOpen(false);
      setResult(null);
      setProfile(defaultProfile);
      setSavedPlots([]);
      setPortfolio(emptyPortfolio());
      await Promise.all([loadSavedPlots(), loadPortfolio(true)]);
      setActiveTab("Overview");
      setToast(
        authMode === "login"
          ? "Вы вошли в систему. Планы теперь можно сохранять по пользователю."
          : "Аккаунт создан. Планы теперь сохраняются в вашем профиле."
      );
    } catch (error) {
      setAuthError(readError(error));
    } finally {
      setLoadingAuth(false);
    }
  }

  async function logout() {
    try {
      await api("/auth/logout", { method: "POST" });
    } catch {
      // Keep local logout reliable even if the backend session is gone.
    } finally {
      setAuthToken(null);
      setAuthUser(null);
      setSavedPlots([]);
      setPortfolio(null);
      setToast("Вы вышли из системы.");
      setActiveTab("Overview");
      setProfile(defaultProfile);
      await createPlan(guestOverviewProfile, false, false, false);
      await loadPortfolio(false);
    }
  }

  async function extractFields() {
    setLoadingExtract(true);
    setExtractMessage("");
    try {
      const response = await api<{
        source: string;
        fields: Partial<PlotProfile>;
        message: string;
      }>("/extract", {
        method: "POST",
        body: JSON.stringify({ description: naturalText }),
      });
      const extracted = compactExtractedFields(response.fields);
      const selectedCrop =
        (extracted.crop_type as string | undefined) || profile.crop_type;
      setProfile((current) => ({
        ...current,
        ...extracted,
        crop_types: selectedCrop ? [selectedCrop] : current.crop_types,
        crop_category: selectedCrop ? cropCategoryFor(selectedCrop) : current.crop_category,
      }));
      setExtractMessage(response.message);
    } catch (error) {
      setExtractMessage(readError(error));
    } finally {
      setLoadingExtract(false);
    }
  }

  async function sendChat(question = chatInput) {
    if (!result || !question.trim()) return;
    const trimmed = question.trim();
    setMessages((current) => [...current, { role: "user", content: trimmed }]);
    setChatInput("");
    setLoadingChat(true);
    try {
      const response = await api<{ source: string; answer: string }>("/copilot", {
        method: "POST",
        body: JSON.stringify({ question: trimmed, result }),
      });
      setMessages((current) => [
        ...current,
        { role: "assistant", content: response.answer, source: response.source },
      ]);
    } catch (error) {
      setMessages((current) => [
        ...current,
        { role: "assistant", content: readError(error), source: "error" },
      ]);
    } finally {
      setLoadingChat(false);
    }
  }

  async function generateAIReport() {
    if (!result) return;
    setLoadingReport(true);
    try {
      const response = await api<{
        source: string;
        report_text: string;
        report_id: number;
      }>("/reports", {
        method: "POST",
        body: JSON.stringify({ result, run_id: result.run_id }),
      });
      setReport(response.report_text);
      setToast(
        response.source === "openai"
          ? `AI-отчет создан и сохранен как #${response.report_id}.`
          : `Шаблонный отчет создан и сохранен как #${response.report_id}.`
      );
    } catch (error) {
      setToast(readError(error));
    } finally {
      setLoadingReport(false);
    }
  }

  async function copyReport() {
    if (!report) return;
    try {
      await navigator.clipboard.writeText(report);
      setToast("Отчет скопирован в буфер обмена.");
    } catch {
      setToast("Буфер обмена недоступен в этом браузере.");
    }
  }

  function downloadReport() {
    if (!report) return;
    const blob = new Blob([report], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `suvpilot-report-${result?.field_profile.name || "plot"}.md`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const locationOptions = Object.keys(metadata?.locations || {
    Tashkent: {},
    Samarkand: {},
    Bukhara: {},
    Namangan: {},
    Andijan: {},
    Fergana: {},
    Karshi: {},
    Nukus: {},
    Almaty: {},
    Bishkek: {},
    Dushanbe: {},
  });
  const soilOptions = Object.keys(metadata?.soil_factors || {
    Sandy: 1.15,
    Loamy: 1,
    Clay: 0.9,
  });
  const irrigationOptions = Object.keys(metadata?.irrigation_efficiency || {
    "Flood / furrow": 0.55,
    Sprinkler: 0.7,
    Drip: 0.9,
  });

  return (
    <div className="min-h-screen bg-[#f5f7f4] text-ink">
      <header className="border-b border-emerald-900/10 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-start lg:justify-between lg:px-8">
          <button
            onClick={() => setActiveTab("Overview")}
            className="flex items-center gap-3 text-left"
          >
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-emerald-700 text-white">
              <Waves className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-lg font-semibold">SuvPilot AI</span>
              <span className="block text-sm text-slate-500">
                AI-копилот орошения для вододефицитных регионов
              </span>
            </span>
          </button>
          <div className="flex w-full flex-col gap-3 lg:w-auto lg:items-end">
            <div className="flex flex-wrap items-center justify-end gap-2">
              {authUser ? (
                <>
                  <div className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-700">
                    <UserCircle2 className="h-4 w-4 text-emerald-700" />
                    <span className="max-w-[220px] truncate">{authUser.email}</span>
                  </div>
                  <button
                    onClick={() => void logout()}
                    className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:border-emerald-300 hover:text-emerald-800"
                  >
                    <LogOut className="h-4 w-4" />
                    Выйти
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => openAuth("login")}
                    className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:border-emerald-300 hover:text-emerald-800"
                  >
                    <LogIn className="h-4 w-4" />
                    Войти
                  </button>
                  <button
                    onClick={() => openAuth("register")}
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800"
                  >
                    <UserPlus className="h-4 w-4" />
                    Регистрация
                  </button>
                </>
              )}
            </div>
            <nav className="flex gap-2 overflow-x-auto pb-1">
              {tabs.map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${
                    activeTab === tab
                      ? "bg-emerald-700 text-white shadow-sm"
                      : "bg-white text-slate-600 hover:bg-emerald-50 hover:text-emerald-800"
                  }`}
                >
                  {tabLabels[tab]}
                </button>
              ))}
            </nav>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {apiError && (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            {apiError}
          </div>
        )}
        {toast && (
          <div className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            <CheckCircle2 className="h-4 w-4" />
            {toast}
          </div>
        )}

        {result?.supply && (activeTab === "Overview" || activeTab === "Impact Dashboard") &&
          <FarmPanel key={JSON.stringify([authUser?.email,result.field_profile.name])}
            owner={authUser?.email ?? "guest"} result={result} />}
        {activeTab === "Overview" && (
          <Overview
            authUser={authUser}
            result={result}
            portfolio={portfolio}
            savedPlots={savedPlots}
            setActiveTab={setActiveTab}
            loadingPlan={loadingPlan}
            createPlan={() => createPlan(profile)}
          />
        )}
        {activeTab === "Create Plan" && (
          <CreatePlan
            profile={profile}
            setProfile={setProfile}
            locationOptions={locationOptions}
            soilOptions={soilOptions}
            irrigationOptions={irrigationOptions}
            naturalText={naturalText}
            setNaturalText={setNaturalText}
            extractFields={extractFields}
            extractMessage={extractMessage}
            loadingExtract={loadingExtract}
            createPlan={createPlan}
            loadingPlan={loadingPlan}
            result={result}
          />
        )}
        {activeTab === "AI Copilot" && (
          <Copilot
            result={result}
            messages={messages}
            chatInput={chatInput}
            setChatInput={setChatInput}
            sendChat={sendChat}
            loadingChat={loadingChat}
            report={report}
            generateAIReport={generateAIReport}
            loadingReport={loadingReport}
            copyReport={copyReport}
            downloadReport={downloadReport}
          />
        )}
        {activeTab === "Impact Dashboard" && (
          <ImpactDashboard
            result={result}
            setActiveTab={setActiveTab}
          />
        )}
        {activeTab === "Portfolio View" && (
          <PortfolioView
            authUser={authUser}
            portfolio={portfolio}
            loadingPortfolio={loadingPortfolio}
            refresh={() => loadPortfolio(Boolean(authUser))}
            onDeletePlot={(plotId, plotName) => void deleteSavedPlot(plotId, plotName)}
            deletingPlotId={deletingPlotId}
          />
        )}
        {activeTab === "Roadmap" && <Roadmap />}
      </main>

      <AuthModal
        open={authOpen}
        mode={authMode}
        email={authEmail}
        password={authPassword}
        error={authError}
        loading={loadingAuth}
        onClose={() => setAuthOpen(false)}
        onModeChange={(mode) => {
          setAuthMode(mode);
          setAuthError("");
        }}
        onEmailChange={setAuthEmail}
        onPasswordChange={setAuthPassword}
        onSubmit={() => void submitAuth()}
      />
    </div>
  );
}

function Overview({
  authUser,
  result,
  portfolio,
  savedPlots,
  setActiveTab,
  loadingPlan,
  createPlan,
}: {
  authUser: AuthUser | null;
  result: RecommendationResult | null;
  portfolio: PortfolioResult | null;
  savedPlots: SavedPlot[];
  setActiveTab: (tab: Tab) => void;
  loadingPlan: boolean;
  createPlan: () => void;
}) {
  const summary = result?.summary;
  const today = result?.daily_recommendations[0];

  if (authUser) {
    return (
      <div className="space-y-6">
        <section className="grid gap-6 lg:grid-cols-[1fr_0.9fr]">
          <div className="rounded-lg border border-emerald-900/10 bg-white p-6 shadow-soft sm:p-8">
            <div className="mb-5 inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-medium text-blue-800">
              <UserCircle2 className="h-4 w-4" />
              Личный кабинет
            </div>
            <h1 className="max-w-3xl text-3xl font-semibold leading-tight text-ink sm:text-4xl">
              Добро пожаловать в SuvPilot AI
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-7 text-slate-600">
              Здесь вы можете создавать собственные планы полива, сохранять участки
              по имени и постепенно собирать свой портфель без демо-данных.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                onClick={() => setActiveTab("Create Plan")}
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800"
              >
                <Sprout className="h-4 w-4" />
                Новый план полива
              </button>
              <button
                onClick={() => setActiveTab("Portfolio View")}
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:border-emerald-300 hover:text-emerald-800"
              >
                <MapPinned className="h-4 w-4" />
                Мой портфель
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-[#0f2f2a] p-6 text-white shadow-soft">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm text-emerald-100">Последний активный план</p>
                <h2 className="mt-1 text-2xl font-semibold">
                  {result?.field_profile.name || "Пока нет сохраненного расчета"}
                </h2>
              </div>
              <CloudSun className="h-8 w-8 text-cyan-200" />
            </div>
            {today ? (
              <>
                <div className="mt-6 grid grid-cols-2 gap-3">
                  <MiniStat label="План на неделю" value={fmt(summary?.weekly_recommended_m3, " м3")} />
                  <MiniStat label="Экономия воды" value={fmt(summary?.weekly_saving_m3, " м3")} />
                  <MiniStat label="Экономия энергии" value={fmt(summary?.energy_saved_kwh, " кВт·ч")} />
                  <MiniStat label="CO2 предотвращено" value={fmt(summary?.co2_saved_kg, " кг")} />
                </div>
                <div className="mt-6 rounded-lg border border-white/15 bg-white/10 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm text-emerald-100">Сегодня</span>
                    <RiskPill risk={today.risk} />
                  </div>
                  <p className="mt-2 text-lg font-semibold">
                    {fmt(today.recommended_water_m3, " м3")} рекомендовано
                  </p>
                  <p className="mt-2 text-sm leading-6 text-emerald-50">
                    {today.recommendation}
                  </p>
                </div>
              </>
            ) : (
              <div className="mt-6 rounded-lg border border-white/15 bg-white/10 p-4 text-sm leading-6 text-emerald-50">
                После первого расчета здесь появятся ваш актуальный план, дневной риск
                и ключевые показатели эффекта.
              </div>
            )}
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          <MetricCard
            icon={MapPinned}
            label="Сохраненные участки"
            value={fmtWhole(savedPlots.length)}
            detail="Уникальность считается по названию участка"
            tone="slate"
          />
          <MetricCard
            icon={Droplets}
            label="Экономия воды по портфелю"
            value={fmt(portfolio?.summary.total_water_saved_m3, " м3")}
            detail="Сумма по вашим сохраненным расчетам"
            tone="emerald"
          />
          <MetricCard
            icon={PiggyBank}
            label="Экономия бюджета"
            value={`${fmtWhole(portfolio?.summary.total_cost_saved_uzs)} сум`}
            detail="По вашему текущему портфелю"
            tone="amber"
          />
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-lg border border-emerald-900/10 bg-white p-6 shadow-soft sm:p-8">
          <div className="mb-5 inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800">
            <ShieldCheck className="h-4 w-4" />
            Детерминированный расчет + AI-консультация
          </div>
          <h1 className="max-w-3xl text-4xl font-semibold leading-tight text-ink sm:text-5xl">
            SuvPilot AI
          </h1>
          <p className="mt-3 max-w-2xl text-xl font-medium text-emerald-800">
            AI-копилот орошения для вододефицитных регионов
          </p>
          <p className="mt-4 max-w-3xl text-base leading-7 text-slate-600">
            SuvPilot объединяет прогноз погоды, параметры культуры и почвы,
            прозрачные расчеты расхода воды и LLM-копилота, чтобы команды
            сокращали потери воды на фермах, в теплицах, парках, кампусах,
            отелях и муниципальных службах.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              onClick={createPlan}
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800"
            >
              {loadingPlan ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sprout className="h-4 w-4" />
              )}
              Создать план полива
            </button>
            <button
              onClick={() => setActiveTab("Portfolio View")}
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:border-emerald-300 hover:text-emerald-800"
            >
              <MapPinned className="h-4 w-4" />
              Вид для водного управления
            </button>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-[#0f2f2a] p-6 text-white shadow-soft">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm text-emerald-100">Живой снимок полива</p>
              <h2 className="mt-1 text-2xl font-semibold">
                {result?.field_profile.name || "Демо-участок"}
              </h2>
            </div>
            <CloudSun className="h-8 w-8 text-cyan-200" />
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <MiniStat label="План на неделю" value={fmt(summary?.weekly_recommended_m3, " м3")} />
            <MiniStat label="Экономия воды" value={fmt(summary?.weekly_saving_m3, " м3")} />
            <MiniStat label="Экономия энергии" value={fmt(summary?.energy_saved_kwh, " кВт·ч")} />
            <MiniStat label="CO2 предотвращено" value={fmt(summary?.co2_saved_kg, " кг")} />
          </div>
          <div className="mt-6 rounded-lg border border-white/15 bg-white/10 p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-emerald-100">Сегодня</span>
              {today && <RiskPill risk={today.risk} />}
            </div>
            <p className="mt-2 text-lg font-semibold">
              {today
                ? `${fmt(today.recommended_water_m3, " м3")} рекомендовано`
                : "Загрузка рекомендации"}
            </p>
            <p className="mt-2 text-sm leading-6 text-emerald-50">
              {today?.recommendation || "Готовится план с учетом погоды."}
            </p>
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <MetricCard
          icon={Droplets}
          label="Экономия воды"
          value={fmt(summary?.weekly_saving_m3, " м3/нед.")}
          detail={`${fmt(summary?.weekly_reduction_percent, "%")} меньше базового сценария`}
          tone="emerald"
        />
        <MetricCard
          icon={Zap}
          label="Меньше энергии на насос"
          value={fmt(summary?.energy_saved_kwh, " кВт·ч/нед.")}
          detail="Из расчета 0,15 кВт·ч на 1 м3"
          tone="blue"
        />
        <MetricCard
          icon={Target}
          label="Лучшие решения по поливу"
          value={today ? riskLabels[today.risk] : "Готово"}
          detail="Дневной план с учетом риска"
          tone="amber"
        />
      </section>
    </div>
  );
}

function CreatePlan({
  profile,
  setProfile,
  locationOptions,
  soilOptions,
  irrigationOptions,
  naturalText,
  setNaturalText,
  extractFields,
  extractMessage,
  loadingExtract,
  createPlan,
  loadingPlan,
  result,
}: {
  profile: PlotProfile;
  setProfile: (profile: PlotProfile | ((current: PlotProfile) => PlotProfile)) => void;
  locationOptions: string[];
  soilOptions: string[];
  irrigationOptions: string[];
  naturalText: string;
  setNaturalText: (value: string) => void;
  extractFields: () => void;
  extractMessage: string;
  loadingExtract: boolean;
  createPlan: (nextProfile: PlotProfile) => Promise<void>;
  loadingPlan: boolean;
  result: RecommendationResult | null;
}) {
  const [form, setForm] = useState<PlanFormState>(() => profileToForm(profile));
  const [farm, setFarm] = useState<Farm | null>(profile.farm ?? null);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    setForm(profileToForm(profile));
    setFarm(profile.farm ?? null);
    setFormError("");
  }, [profile]);

  const update = <K extends keyof PlanFormState>(key: K, value: PlanFormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const toggleCrop = (crop: string) => {
    setForm((current) => {
      const selected = current.cropTypes.includes(crop)
        ? current.cropTypes.filter((item) => item !== crop)
        : [...current.cropTypes, crop];
      return { ...current, cropTypes: selected };
    });
  };

  const submitPlan = async () => {
    const nextProfile = formToProfile(form, profile);
    if (!nextProfile) {
      setFormError(
        "Проверьте форму: нужна хотя бы одна культура, корректная площадь и числовые значения без лишних символов."
      );
      return;
    }
    setFormError("");
    if (farm && (!farm.flow || !farm.hours || farm.start + farm.hours > 24 ||
        Object.values(farm).some(v => typeof v === "number" && v < 0))) {
      setFormError("Укажите расход, длительность и окно подачи в пределах суток. Значения должны быть неотрицательными.");
      return;
    }
    nextProfile.farm = farm;
    setProfile(nextProfile);
    await createPlan(nextProfile);
  };

  const visibleCrops = cropCatalog[form.cropCategory];
  const selectedCropSummary = cropListLabel(form.cropTypes);

  return (
    <div className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-soft">
        <div className="flex items-center gap-2">
          <Sprout className="h-5 w-5 text-emerald-700" />
          <h2 className="text-xl font-semibold">Профиль участка</h2>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <TextInput
            label="Название участка"
            value={form.name}
            onChange={(value) => update("name", value)}
          />
          <SelectInput
            label="Локация"
            value={form.location}
            options={locationOptions}
            optionLabels={locationLabels}
            onChange={(value) => update("location", value)}
          />
          <div className="sm:col-span-2 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="text-sm font-medium text-slate-700">Категория культур</label>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(cropCatalog) as CropCategoryId[]).map((category) => (
                  <button
                    key={category}
                    type="button"
                    onClick={() => update("cropCategory", category)}
                    className={`rounded-lg px-3 py-2 text-sm font-medium ${
                      form.cropCategory === category
                        ? "bg-emerald-700 text-white"
                        : "border border-slate-200 bg-white text-slate-600"
                    }`}
                  >
                    {cropCategoryLabels[category]}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {visibleCrops.map((crop) => {
                const active = form.cropTypes.includes(crop);
                return (
                  <button
                    key={crop}
                    type="button"
                    onClick={() => toggleCrop(crop)}
                    className={`rounded-lg px-3 py-2 text-sm font-medium ${
                      active
                        ? "bg-emerald-100 text-emerald-900 ring-1 ring-emerald-300"
                        : "bg-white text-slate-600 ring-1 ring-slate-200"
                    }`}
                  >
                    {cropLabels[crop]}
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-sm text-slate-600">
              Выбрано: {selectedCropSummary || "ничего не выбрано"}
            </p>
            <p className="mt-2 text-xs text-slate-500">
              Если выбрано несколько культур, модель берет среднее суточное
              водопотребление по выбранным культурам.
            </p>
          </div>
          <div className="sm:col-span-2 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <label className="text-sm font-medium text-slate-700">Площадь</label>
            <div className="mt-2 flex flex-col gap-3 sm:flex-row">
              <div className="flex-1">
                <TextInput
                  label=""
                  value={form.areaValue}
                  inputMode="decimal"
                  placeholder="100"
                  onChange={(value) => update("areaValue", sanitizeDecimalInput(value))}
                />
              </div>
              <div className="flex gap-2">
                {(Object.keys(areaUnitLabels) as AreaUnit[]).map((unit) => (
                  <button
                    key={unit}
                    type="button"
                    onClick={() => update("areaUnit", unit)}
                    className={`h-10 rounded-lg px-4 text-sm font-medium ${
                      form.areaUnit === unit
                        ? "bg-canal text-white"
                        : "border border-slate-200 bg-white text-slate-600"
                    }`}
                  >
                    {areaUnitLabels[unit]}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <SelectInput
            label="Тип почвы"
            value={form.soilType}
            options={soilOptions}
            optionLabels={soilLabels}
            onChange={(value) => update("soilType", value)}
          />
          <SelectInput
            label="Метод орошения"
            value={form.irrigationMethod}
            options={irrigationOptions}
            optionLabels={irrigationLabels}
            onChange={(value) => update("irrigationMethod", value)}
          />
          <DecimalInput
            label="Базовые поливы в неделю"
            value={form.baselineIrrigations}
            inputMode="numeric"
            placeholder="4"
            onChange={(value) => update("baselineIrrigations", sanitizeIntegerInput(value))}
          />
          <DecimalInput
            label="Базовый расход за полив, м3"
            value={form.baselineWaterPerEvent}
            inputMode="decimal"
            placeholder="120"
            onChange={(value) => update("baselineWaterPerEvent", sanitizeDecimalInput(value))}
          />
          {farm?.billing !== "area" && <DecimalInput
            label="Стоимость воды/насоса за м3, сум"
            value={form.costPerM3}
            inputMode="decimal"
            placeholder="650"
            onChange={(value) => update("costPerM3", sanitizeDecimalInput(value))}
          />}
        </div>

        <div className="mt-5">
          <label className="text-sm font-medium text-slate-700">
            Описание простым языком
          </label>
          <textarea
            value={naturalText}
            onChange={(event) => setNaturalText(event.target.value)}
            className="mt-2 min-h-28 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none ring-emerald-500 focus:ring-2"
          />
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              onClick={extractFields}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 text-sm font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              {loadingExtract ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Bot className="h-4 w-4" />
              )}
              AI-извлечь
            </button>
            {extractMessage && (
              <span className="text-sm text-slate-500">{extractMessage}</span>
            )}
          </div>
        </div>

        <FarmInputs value={farm} change={setFarm} />
        <button
          onClick={() => void submitPlan()}
          className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800 sm:w-auto"
        >
          {loadingPlan ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Gauge className="h-4 w-4" />
          )}
          Рассчитать рекомендацию
        </button>
        {formError && (
          <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
            {formError}
          </p>
        )}
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-soft">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">Прозрачный расчет</h2>
            <p className="mt-1 text-sm text-slate-500">
              Все числа рассчитаны детерминированным движком.
            </p>
          </div>
          <ShieldCheck className="h-6 w-6 text-emerald-700" />
        </div>
        {result ? (
          <div className="mt-5 space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <MiniPanel
                label="Выбранные культуры"
                value={cropListLabel(result.field_profile.crop_types || [result.field_profile.crop_type])}
              />
              <MiniPanel
                label="Площадь в исходной единице"
                value={formatAreaDisplay(result.field_profile)}
              />
              <MiniPanel label="Базовая потребность культуры" value={fmt(result.constants.crop_base_mm_day, " мм/день")} />
              <MiniPanel label="Эффективность орошения" value={fmt(result.constants.irrigation_efficiency * 100, "%")} />
              <MiniPanel label="Базовый недельный расход" value={fmt(result.summary.baseline_weekly_water_m3, " м3")} />
              <MiniPanel label="Рекомендация на неделю" value={fmt(result.summary.weekly_recommended_m3, " м3")} />
            </div>
            <div className="overflow-hidden rounded-lg border border-slate-200">
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-3 py-3 font-medium">День</th>
                    <th className="px-3 py-3 font-medium">Потребность</th>
                    <th className="px-3 py-3 font-medium">Вода</th>
                    <th className="px-3 py-3 font-medium">Риск</th>
                    <th className="px-3 py-3 font-medium">Действие</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {result.daily_recommendations.map((day) => (
                    <tr key={day.date}>
                      <td className="px-3 py-3 font-medium">{formatDay(day.date)}</td>
                      <td className="px-3 py-3">{fmt(day.daily_need_mm, " мм")}</td>
                      <td className="px-3 py-3">{fmt(day.recommended_water_m3, " м3")}</td>
                      <td className="px-3 py-3">
                        <RiskPill risk={day.risk} />
                      </td>
                      <td className="px-3 py-3 text-slate-600">{day.recommendation}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              {result.disclaimer}
            </p>
          </div>
        ) : (
          <EmptyState label="План еще не создан" />
        )}
      </section>
    </div>
  );
}

function Copilot({
  result,
  messages,
  chatInput,
  setChatInput,
  sendChat,
  loadingChat,
  report,
  generateAIReport,
  loadingReport,
  copyReport,
  downloadReport,
}: {
  result: RecommendationResult | null;
  messages: ChatMessage[];
  chatInput: string;
  setChatInput: (value: string) => void;
  sendChat: (question?: string) => void;
  loadingChat: boolean;
  report: string;
  generateAIReport: () => void;
  loadingReport: boolean;
  copyReport: () => void;
  downloadReport: () => void;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-soft">
        <div className="flex items-center gap-2">
          <Bot className="h-5 w-5 text-emerald-700" />
          <h2 className="text-xl font-semibold">Копилот SuvPilot</h2>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {samplePrompts.map((prompt) => (
            <button
              key={prompt}
              onClick={() => sendChat(prompt)}
              disabled={!result || loadingChat}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs font-medium text-slate-600 hover:border-emerald-300 hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>
        <div className="mt-5 h-[420px] overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="space-y-3">
            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`max-w-[92%] rounded-lg px-3 py-2 text-sm leading-6 ${
                  message.role === "user"
                    ? "ml-auto bg-emerald-700 text-white"
                    : "bg-white text-slate-700 shadow-sm"
                }`}
              >
                <p className="whitespace-pre-wrap">{message.content}</p>
                {message.source && message.role === "assistant" && (
                  <p className="mt-1 text-xs text-slate-400">
                    источник: {sourceLabels[message.source] || message.source}
                  </p>
                )}
              </div>
            ))}
            {loadingChat && (
              <div className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm text-slate-500 shadow-sm">
                <Loader2 className="h-4 w-4 animate-spin" />
                Думаю на основе рассчитанных данных
              </div>
            )}
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          <input
            value={chatInput}
            onChange={(event) => setChatInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") sendChat();
            }}
            disabled={!result}
            className="h-11 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none ring-emerald-500 focus:ring-2 disabled:bg-slate-100"
            placeholder="Спросите копилота SuvPilot..."
          />
          <button
            onClick={() => sendChat()}
            disabled={!result || loadingChat}
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            Отправить
          </button>
        </div>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-canal" />
            <h2 className="text-xl font-semibold">Генератор AI-отчета</h2>
          </div>
          <button
            onClick={generateAIReport}
            disabled={!result || loadingReport}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-canal px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loadingReport ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Activity className="h-4 w-4" />
            )}
            Сгенерировать AI-отчет
          </button>
        </div>
        <div className="mt-4 min-h-[450px] rounded-lg border border-slate-200 bg-slate-950 p-4 text-sm leading-6 text-slate-100">
          {report ? (
            <pre className="whitespace-pre-wrap font-sans">{report}</pre>
          ) : (
            <div className="grid h-[420px] place-items-center text-center text-slate-400">
              <div>
                <MessageSquare className="mx-auto h-8 w-8" />
                <p className="mt-3">Здесь появится текст отчета.</p>
              </div>
            </div>
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            onClick={copyReport}
            disabled={!report}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:border-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ClipboardCopy className="h-4 w-4" />
            Копировать
          </button>
          <button
            onClick={downloadReport}
            disabled={!report}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:border-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            Скачать Markdown
          </button>
        </div>
      </section>
    </div>
  );
}

function ImpactDashboard({
  result,
  setActiveTab,
}: {
  result: RecommendationResult | null;
  setActiveTab: (tab: Tab) => void;
}) {
  const [riskFilter, setRiskFilter] = useState<"all" | "High" | "Medium" | "Low">("all");
  const days = result?.daily_recommendations ?? [];
  const firstDate = days[0]?.date || "";
  const lastDate = days[days.length - 1]?.date || firstDate;
  const [rangeStart, setRangeStart] = useState(firstDate);
  const [rangeEnd, setRangeEnd] = useState(lastDate);

  useEffect(() => {
    setRangeStart(firstDate);
    setRangeEnd(lastDate);
  }, [firstDate, lastDate]);

  if (!result) {
    return (
      <EmptyState
        label="Создайте план, чтобы открыть дашборд эффекта."
        action={() => setActiveTab("Create Plan")}
      />
    );
  }

  const { start: selectedStart, end: selectedEnd, clipped } = normalizeDateRange(
    rangeStart,
    rangeEnd,
    firstDate,
    lastDate
  );
  const availableRangeLabel =
    firstDate && lastDate
      ? `${formatShortDate(firstDate)} - ${formatShortDate(lastDate)}`
      : "нет данных";

  const handleStartDateChange = (value: string) => {
    setRangeStart(value || firstDate);
  };

  const handleEndDateChange = (value: string) => {
    setRangeEnd(value || lastDate);
  };

  const resetDateRange = () => {
    setRangeStart(firstDate);
    setRangeEnd(lastDate);
  };

  const rangeDaily = result.daily_recommendations.filter(
    (day) => day.date >= selectedStart && day.date <= selectedEnd
  );
  const filteredDaily = rangeDaily
    .filter((day) => riskFilter === "all" || day.risk === riskFilter);
  const baselineTotal = rangeDaily.reduce((sum, day) => sum + day.baseline_water_m3, 0);
  const recommendedTotal = rangeDaily.reduce((sum, day) => sum + day.recommended_water_m3, 0);
  const savingTotal = Math.max(0, baselineTotal - recommendedTotal);
  const reductionPercent = baselineTotal ? (savingTotal / baselineTotal) * 100 : 0;
  const pumpEnergy = result.constants.pump_energy_kwh_per_m3 || 0.15;
  const co2Factor = result.constants.co2_factor_kg_per_kwh || 0.45;
  const rangeEnergy = savingTotal * pumpEnergy;
  const rangeCost = savingTotal * result.field_profile.cost_per_m3;
  const rangeCo2 = rangeEnergy * co2Factor;
  const rangeLabel =
    selectedStart && selectedEnd
      ? `${formatShortDate(selectedStart)} - ${formatShortDate(selectedEnd)}`
      : "выбранный период";
  const filteredChartData = filteredDaily.map((day) => ({
    day: formatDay(day.date),
    fullDate: day.date,
    baseline: day.baseline_water_m3,
    recommended: day.recommended_water_m3,
    temp: day.weather.temperature_2m_max,
    rain: day.weather.precipitation_sum,
    risk: day.risk,
  }));
  const filteredSavingsData = [
    {
      name: "Рекомендовано",
      value: recommendedTotal,
    },
    {
      name: "Сэкономлено",
      value: savingTotal,
    },
  ];
  const filteredTopRiskDays = [...filteredDaily]
    .sort(
      (a, b) =>
        riskOrder[b.risk] - riskOrder[a.risk] ||
        b.recommended_water_m3 - a.recommended_water_m3
    )
    .slice(0, 3);

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-soft">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-medium text-slate-700">Фильтры дашборда</p>
            <p className="mt-1 text-sm text-slate-500">
              Выберите диапазон дат, а затем при необходимости сузьте ленту и графики по риску.
            </p>
            <p className="mt-2 text-sm font-medium text-emerald-800">
              Применен период: {rangeLabel}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Доступный прогноз сейчас: {availableRangeLabel}
            </p>
            {clipped && (
              <p className="mt-2 rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-xs text-blue-800">
                Часть выбранного периода выходит за доступный прогноз, поэтому дашборд
                показывает ближайшие доступные даты.
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="block">
              <span className="text-sm font-medium text-slate-700">С даты</span>
              <div className="mt-2 flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3">
                <CalendarDays className="h-4 w-4 text-slate-400" />
                <input
                  type="date"
                  value={rangeStart}
                  onChange={(event) => handleStartDateChange(event.target.value)}
                  onInput={(event) =>
                    handleStartDateChange((event.target as HTMLInputElement).value)
                  }
                  className="w-full bg-transparent text-sm outline-none"
                />
              </div>
            </label>
            <label className="block">
              <span className="text-sm font-medium text-slate-700">По дату</span>
              <div className="mt-2 flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3">
                <CalendarDays className="h-4 w-4 text-slate-400" />
                <input
                  type="date"
                  value={rangeEnd}
                  onChange={(event) => handleEndDateChange(event.target.value)}
                  onInput={(event) =>
                    handleEndDateChange((event.target as HTMLInputElement).value)
                  }
                  className="w-full bg-transparent text-sm outline-none"
                />
              </div>
            </label>
            <button
              type="button"
              onClick={resetDateRange}
              className="h-10 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-600 hover:border-emerald-300 hover:text-emerald-800"
            >
              Сбросить
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {impactRiskFilters.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setRiskFilter(option.value)}
                className={`rounded-lg px-3 py-2 text-sm font-medium ${
                  riskFilter === option.value
                    ? "bg-emerald-700 text-white"
                    : "border border-slate-200 bg-white text-slate-600"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-4">
        <MetricCard
          icon={Droplets}
          label="Экономия воды за период"
          value={fmt(savingTotal, " м3")}
          detail={`${fmt(reductionPercent, "%")} ниже базового сценария, ${rangeLabel}`}
          tone="emerald"
        />
        <MetricCard
          icon={Zap}
          label="Экономия энергии насоса"
          value={fmt(rangeEnergy, " кВт·ч")}
          detail={`Период: ${rangeLabel}`}
          tone="blue"
        />
        <MetricCard
          icon={PiggyBank}
          label="Экономия бюджета"
          value={`${fmtWhole(rangeCost)} сум`}
          detail="По тарифу пользователя и выбранному диапазону"
          tone="amber"
        />
        <MetricCard
          icon={Leaf}
          label="CO2 предотвращено"
          value={fmt(rangeCo2, " кг")}
          detail="Оценка по выбранному периоду"
          tone="slate"
        />
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <ChartCard title="Базовый и рекомендованный расход по дням" icon={BarChart3}>
          <ResponsiveContainer width="100%" height={310}>
            <BarChart data={filteredChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="day" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar dataKey="baseline" name="Базовый расход, м3" fill="#93c5fd" radius={[4, 4, 0, 0]} />
              <Bar dataKey="recommended" name="Рекомендовано, м3" fill="#0f766e" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Максимальная температура и расход воды" icon={SunMedium}>
          <ResponsiveContainer width="100%" height={310}>
            <ComposedChart data={filteredChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="day" />
              <YAxis yAxisId="left" />
              <YAxis yAxisId="right" orientation="right" />
              <Tooltip />
              <Legend />
              <Bar
                yAxisId="left"
                dataKey="recommended"
                name="Рекомендовано, м3"
                fill="#14b8a6"
                radius={[4, 4, 0, 0]}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="temp"
                name="Макс. температура, C"
                stroke="#d97706"
                strokeWidth={3}
                dot={{ r: 4 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </ChartCard>
      </section>

      <section className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr]">
        <ChartCard title="Структура недельной экономии" icon={TrendingDown}>
          <ResponsiveContainer width="100%" height={270}>
            <PieChart>
              <Pie
                data={filteredSavingsData}
                dataKey="value"
                nameKey="name"
                innerRadius={60}
                outerRadius={94}
                paddingAngle={3}
              >
                <Cell fill="#2563eb" />
                <Cell fill="#16a34a" />
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-soft">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-rose-600" />
            <h2 className="text-xl font-semibold">Лента риска</h2>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-7">
            {filteredDaily.map((day) => (
              <div key={day.date} className="rounded-lg border border-slate-200 p-3">
                <p className="text-xs font-medium text-slate-500">{formatDay(day.date)}</p>
                <div
                  className={`mt-3 h-2 rounded-full ${
                    day.risk === "High"
                      ? "bg-rose-500"
                      : day.risk === "Medium"
                        ? "bg-amber-500"
                        : "bg-emerald-500"
                  }`}
                />
                <p className="mt-3 text-sm font-semibold">{riskLabels[day.risk]}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {fmt(day.recommended_water_m3, " м3")}
                </p>
              </div>
            ))}
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {filteredTopRiskDays.map((day) => (
              <div key={day.date} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold">{formatDay(day.date)}</p>
                  <RiskPill risk={day.risk} />
                </div>
                <p className="mt-2 text-sm text-slate-600">{day.recommendation}</p>
              </div>
            ))}
          </div>
          {filteredDaily.length === 0 && (
            <p className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
              Для выбранного диапазона дат и фильтра риска сейчас нет дней.
            </p>
          )}
        </section>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-soft">
        <div className="flex items-center gap-2">
          <Droplets className="h-5 w-5 text-canal" />
          <h2 className="text-xl font-semibold">Что если перейти на другой метод орошения?</h2>
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <MiniPanel
            label={`Текущий метод: ${displayLabel(result.scenario.current_method, irrigationLabels)}`}
            value={fmt(result.scenario.current_weekly_recommended_m3, " м3/нед.")}
          />
          <MiniPanel
            label="Сценарий капельного орошения"
            value={fmt(result.scenario.drip_weekly_recommended_m3, " м3/нед.")}
          />
          <MiniPanel
            label="Дополнительная экономия"
            value={fmt(result.scenario.additional_saving_m3, " м3/нед.")}
          />
        </div>
        <p className="mt-4 rounded-lg border border-blue-100 bg-blue-50 p-3 text-sm text-blue-800">
          {result.scenario.payback_placeholder}
        </p>
      </section>
    </div>
  );
}

function PortfolioView({
  authUser,
  portfolio,
  loadingPortfolio,
  refresh,
  onDeletePlot,
  deletingPlotId,
}: {
  authUser: AuthUser | null;
  portfolio: PortfolioResult | null;
  loadingPortfolio: boolean;
  refresh: () => void;
  onDeletePlot: (plotId: number, plotName: string) => void;
  deletingPlotId: number | null;
}) {
  const [priorityFilter, setPriorityFilter] = useState<"all" | "High" | "Medium" | "Low">("all");
  const [categoryFilter, setCategoryFilter] = useState<"all" | CropCategoryId>("all");
  const filteredPlots =
    portfolio?.plots.filter((plot) => {
      const priorityMatch = priorityFilter === "all" || plot.priority === priorityFilter;
      const categoryMatch =
        categoryFilter === "all" || cropCategoryFor(plot.crop_type) === categoryFilter;
      return priorityMatch && categoryMatch;
    }) || [];
  const portfolioSummary = {
    totalPlots: filteredPlots.length,
    totalWaterSaved: filteredPlots.reduce((sum, plot) => sum + plot.estimated_saving_m3, 0),
    totalCostSaved: filteredPlots.reduce((sum, plot) => sum + plot.cost_saved_uzs, 0),
    totalCo2Saved: filteredPlots.reduce((sum, plot) => sum + plot.co2_saved_kg, 0),
  };
  const priorityChartData = [
    {
      key: "High" as const,
      name: riskLabels.High,
      value: filteredPlots.filter((plot) => plot.priority === "High").length,
    },
    {
      key: "Medium" as const,
      name: riskLabels.Medium,
      value: filteredPlots.filter((plot) => plot.priority === "Medium").length,
    },
    {
      key: "Low" as const,
      name: riskLabels.Low,
      value: filteredPlots.filter((plot) => plot.priority === "Low").length,
    },
  ];

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-soft sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <MapPinned className="h-5 w-5 text-emerald-700" />
            <h2 className="text-xl font-semibold">
              {authUser ? "Мой портфель" : "Портфель для водного управления"}
            </h2>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {authUser
              ? "Здесь отображаются только ваши сохраненные участки и расчеты."
              : "Пять демо-участков Центральной Азии для B2B/B2G-сценариев."}
          </p>
        </div>
        <button
          onClick={refresh}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:border-emerald-300"
        >
          {loadingPortfolio ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Activity className="h-4 w-4" />
          )}
          Обновить
        </button>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-soft">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-medium text-slate-700">Фильтры портфеля</p>
            <p className="mt-1 text-sm text-slate-500">
              {authUser
                ? "Можно смотреть свои участки по категориям и приоритетам."
                : "Можно смотреть только нужные категории участков и приоритеты."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {portfolioPriorityFilters.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setPriorityFilter(option.value)}
                className={`rounded-lg px-3 py-2 text-sm font-medium ${
                  priorityFilter === option.value
                    ? "bg-emerald-700 text-white"
                    : "border border-slate-200 bg-white text-slate-600"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setCategoryFilter("all")}
              className={`rounded-lg px-3 py-2 text-sm font-medium ${
                categoryFilter === "all"
                  ? "bg-canal text-white"
                  : "border border-slate-200 bg-white text-slate-600"
              }`}
            >
              Все категории
            </button>
            {(Object.keys(cropCatalog) as CropCategoryId[]).map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setCategoryFilter(category)}
                className={`rounded-lg px-3 py-2 text-sm font-medium ${
                  categoryFilter === category
                    ? "bg-canal text-white"
                    : "border border-slate-200 bg-white text-slate-600"
                }`}
              >
                {cropCategoryLabels[category]}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-4">
        <MetricCard
          icon={Sprout}
          label="Участки в управлении"
          value={fmtWhole(portfolioSummary.totalPlots)}
          detail="По текущим фильтрам"
          tone="slate"
        />
        <MetricCard
          icon={Droplets}
          label="Общая экономия воды"
          value={fmt(portfolioSummary.totalWaterSaved, " м3")}
          detail="Недельная оценка по фильтру"
          tone="emerald"
        />
        <MetricCard
          icon={PiggyBank}
          label="Общая экономия бюджета"
          value={`${fmtWhole(portfolioSummary.totalCostSaved)} сум`}
          detail="По отфильтрованным участкам"
          tone="amber"
        />
        <MetricCard
          icon={Leaf}
          label="CO2 предотвращено"
          value={fmt(portfolioSummary.totalCo2Saved, " кг")}
          detail="Недельный эффект по фильтру"
          tone="blue"
        />
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.4fr_0.6fr]">
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-soft">
          <div className="border-b border-slate-100 p-5">
            <h3 className="text-lg font-semibold">Таблица портфеля</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-sm">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Участок</th>
                  <th className="px-4 py-3 font-medium">Культура</th>
                  <th className="px-4 py-3 font-medium">Метод</th>
                  <th className="px-4 py-3 font-medium">Рекомендовано</th>
                  <th className="px-4 py-3 font-medium">Экономия</th>
                  <th className="px-4 py-3 font-medium">Риск</th>
                  <th className="px-4 py-3 font-medium">Приоритет</th>
                  <th className="px-4 py-3 font-medium">Действие</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPlots.map((plot) => (
                  <tr key={plot.id ?? plot.name}>
                    <td className="px-4 py-3">
                      <p className="font-semibold">{plot.name}</p>
                      <p className="text-xs text-slate-500">
                        {displayLabel(plot.location, locationLabels)}, {plot.area_ha} га
                      </p>
                    </td>
                    <td className="px-4 py-3">{displayLabel(plot.crop_type, cropLabels)}</td>
                    <td className="px-4 py-3">{displayLabel(plot.irrigation_method, irrigationLabels)}</td>
                    <td className="px-4 py-3">{fmt(plot.weekly_recommended_m3, " м3")}</td>
                    <td className="px-4 py-3">{fmt(plot.estimated_saving_m3, " м3")}</td>
                    <td className="px-4 py-3">
                      <RiskPill risk={plot.highest_risk} />
                    </td>
                    <td className="px-4 py-3">
                      <RiskPill risk={plot.priority} />
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-slate-600">{plot.recommended_action}</p>
                      {authUser && plot.id ? (
                        <button
                          type="button"
                          onClick={() => onDeletePlot(plot.id!, plot.name)}
                          disabled={deletingPlotId === plot.id}
                          className="mt-3 inline-flex h-9 items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {deletingPlotId === plot.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                          Удалить участок
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filteredPlots.length === 0 && (
            <p className="border-t border-slate-100 p-4 text-sm text-slate-600">
              {authUser
                ? "Ваш портфель пока пуст. Создайте и сохраните первый план полива."
                : "По текущим фильтрам участков не найдено."}
            </p>
          )}
        </div>

        <ChartCard title="Приоритеты портфеля" icon={BarChart3}>
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={priorityChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="value" name="Участки" radius={[4, 4, 0, 0]}>
                {priorityChartData.map((item) => (
                  <Cell key={item.key} fill={priorityFill[item.key]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </section>
    </div>
  );
}

function Roadmap() {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-soft">
      <div className="flex items-center gap-2">
        <Target className="h-5 w-5 text-emerald-700" />
        <h2 className="text-xl font-semibold">Дорожная карта</h2>
      </div>
      <div className="mt-5 grid gap-5 md:grid-cols-3">
        <RoadmapColumn
          title="Сейчас"
          items={[
            "MVP с рекомендациями на основе погоды",
            "AI-объяснения и генерация отчетов",
            "Портфельный дашборд",
          ]}
        />
        <RoadmapColumn
          title="Следующие 2 недели"
          items={[
            "Telegram-бот для фермеров",
            "10-20 интервью с пользователями",
            "Пилот с теплицей, кампусом или городским парком",
          ]}
        />
        <RoadmapColumn
          title="Следующие 2 месяца"
          items={[
            "Датчики влажности почвы",
            "Спутниковый NDVI",
            "GIS-дашборд",
            "Реальная история поливов",
            "Партнерский кабинет для водных управлений",
          ]}
        />
      </div>
      <p className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
        MVP-оценка на основе модели. Рекомендации нужно подтвердить с местными
        агрономами и реальными полевыми данными до операционного применения.
      </p>
    </section>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value,
  detail,
  tone,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: string;
  detail: string;
  tone: "emerald" | "blue" | "amber" | "slate";
}) {
  const toneClass = {
    emerald: "bg-emerald-50 text-emerald-700 border-emerald-100",
    blue: "bg-blue-50 text-blue-700 border-blue-100",
    amber: "bg-amber-50 text-amber-700 border-amber-100",
    slate: "bg-slate-50 text-slate-700 border-slate-100",
  }[tone];
  return (
    <article className="rounded-lg border border-slate-200 bg-white p-5 shadow-soft">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-semibold text-ink">{value}</p>
        </div>
        <span className={`grid h-10 w-10 place-items-center rounded-lg border ${toneClass}`}>
          <Icon className="h-5 w-5" />
        </span>
      </div>
      <p className="mt-3 text-sm text-slate-500">{detail}</p>
    </article>
  );
}

function ChartCard({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: ComponentType<{ className?: string }>;
  children: ReactNode;
}) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-soft">
      <div className="mb-4 flex items-center gap-2">
        <Icon className="h-5 w-5 text-emerald-700" />
        <h2 className="text-lg font-semibold">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-white/15 bg-white/10 p-3">
      <p className="text-xs text-emerald-100">{label}</p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
    </div>
  );
}

function MiniPanel({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-2 text-xl font-semibold text-ink">{value}</p>
    </div>
  );
}

function RiskPill({ risk }: { risk: "High" | "Medium" | "Low" }) {
  return (
    <span
      className={`inline-flex rounded-lg border px-2.5 py-1 text-xs font-semibold ${riskClasses[risk]}`}
    >
      {riskLabels[risk]}
    </span>
  );
}

function AuthModal({
  open,
  mode,
  email,
  password,
  error,
  loading,
  onClose,
  onModeChange,
  onEmailChange,
  onPasswordChange,
  onSubmit,
}: {
  open: boolean;
  mode: AuthMode;
  email: string;
  password: string;
  error: string;
  loading: boolean;
  onClose: () => void;
  onModeChange: (mode: AuthMode) => void;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onSubmit: () => void;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 px-4">
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-5 shadow-soft">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold">
              {mode === "login" ? "Вход в SuvPilot AI" : "Регистрация в SuvPilot AI"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              После входа планы сохраняются по пользователю, а одинаковые имена участков не дублируются.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:border-emerald-300 hover:text-emerald-800"
          >
            Закрыть
          </button>
        </div>

        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={() => onModeChange("login")}
            className={`rounded-lg px-3 py-2 text-sm font-medium ${
              mode === "login"
                ? "bg-emerald-700 text-white"
                : "border border-slate-200 bg-white text-slate-600"
            }`}
          >
            Войти
          </button>
          <button
            type="button"
            onClick={() => onModeChange("register")}
            className={`rounded-lg px-3 py-2 text-sm font-medium ${
              mode === "register"
                ? "bg-canal text-white"
                : "border border-slate-200 bg-white text-slate-600"
            }`}
          >
            Зарегистрироваться
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <TextInput
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            placeholder="farmer@example.com"
            onChange={onEmailChange}
          />
          <TextInput
            label="Пароль"
            type="password"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            value={password}
            placeholder="Минимум 6 символов"
            onChange={onPasswordChange}
          />
        </div>

        {error && (
          <p className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
            {error}
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            Без входа расчеты работают, но в демо-режиме без сохранения в профиль.
          </p>
          <button
            onClick={onSubmit}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {mode === "login" ? "Войти" : "Создать аккаунт"}
          </button>
        </div>
      </div>
    </div>
  );
}

function TextInput({
  label,
  value,
  type,
  inputMode,
  placeholder,
  autoComplete,
  onChange,
}: {
  label: string;
  value: string;
  type?: InputHTMLAttributes<HTMLInputElement>["type"];
  inputMode?: InputHTMLAttributes<HTMLInputElement>["inputMode"];
  placeholder?: string;
  autoComplete?: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      {label ? <span className="text-sm font-medium text-slate-700">{label}</span> : null}
      <input
        type={type}
        value={value}
        inputMode={inputMode}
        placeholder={placeholder}
        autoComplete={autoComplete}
        onChange={(event) => onChange(event.target.value)}
        className={`${label ? "mt-2 " : ""}h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none ring-emerald-500 focus:ring-2`}
      />
    </label>
  );
}

function DecimalInput({
  label,
  value,
  inputMode,
  placeholder,
  onChange,
}: {
  label: string;
  value: string;
  inputMode?: InputHTMLAttributes<HTMLInputElement>["inputMode"];
  placeholder?: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-slate-700">{label}</span>
      <input
        type="text"
        value={value}
        inputMode={inputMode}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="mt-2 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none ring-emerald-500 focus:ring-2"
      />
    </label>
  );
}

function SelectInput({
  label,
  value,
  options,
  optionLabels,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  optionLabels?: Record<string, string>;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-slate-700">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-2 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none ring-emerald-500 focus:ring-2"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {optionLabels?.[option] || option}
          </option>
        ))}
      </select>
    </label>
  );
}

function RoadmapColumn({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
      <h3 className="font-semibold text-ink">{title}</h3>
      <ul className="mt-3 space-y-3 text-sm text-slate-600">
        {items.map((item) => (
          <li key={item} className="flex gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function EmptyState({ label, action }: { label: string; action?: () => void }) {
  return (
    <div className="grid min-h-[280px] place-items-center rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center">
      <div>
        <Droplets className="mx-auto h-9 w-9 text-slate-300" />
        <p className="mt-3 text-sm font-medium text-slate-600">{label}</p>
        {action && (
          <button
            onClick={action}
            className="mt-4 inline-flex h-10 items-center rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            Создать план
          </button>
        )}
      </div>
    </div>
  );
}

function compactExtractedFields(fields: Partial<PlotProfile>) {
  const compacted: Partial<PlotProfile> = {};
  Object.entries(fields).forEach(([key, value]) => {
    if (value !== null && value !== undefined && value !== "") {
      compacted[key as keyof PlotProfile] = value as never;
    }
  });
  return compacted;
}

function cropCategoryFor(crop: string): CropCategoryId {
  const match = (Object.keys(cropCatalog) as CropCategoryId[]).find((category) =>
    cropCatalog[category].includes(crop)
  );
  return match || "vegetables";
}

function cropListLabel(crops: string[]) {
  return crops.map((crop) => displayLabel(crop, cropLabels)).join(", ");
}

function sanitizeDecimalInput(value: string) {
  return value.replace(",", ".").replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1");
}

function sanitizeIntegerInput(value: string) {
  return value.replace(/[^0-9]/g, "");
}

function parseDecimalString(value: string) {
  const normalized = sanitizeDecimalInput(value).trim();
  if (!normalized) return null;
  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function profileToForm(profile: PlotProfile): PlanFormState {
  const crops = profile.crop_types?.length ? profile.crop_types : [profile.crop_type];
  const areaUnit = profile.area_unit || "m2";
  const areaValue =
    profile.area_value !== undefined && profile.area_value !== null
      ? profile.area_value
      : areaUnit === "m2"
        ? profile.area_ha * 10000
        : profile.area_ha;
  return {
    name: profile.name,
    location: profile.location,
    cropCategory: cropCategoryFor(crops[0]),
    cropTypes: crops,
    areaUnit,
    areaValue: String(areaValue),
    soilType: profile.soil_type,
    irrigationMethod: profile.irrigation_method,
    baselineIrrigations: String(profile.baseline_irrigations_per_week),
    baselineWaterPerEvent:
      profile.baseline_water_per_event_m3 !== null &&
      profile.baseline_water_per_event_m3 !== undefined
        ? String(profile.baseline_water_per_event_m3)
        : "",
    costPerM3: String(profile.cost_per_m3),
  };
}

function formToProfile(form: PlanFormState, fallback: PlotProfile): PlotProfile | null {
  const areaValue = parseDecimalString(form.areaValue);
  const baselineIrrigations = Number.parseInt(form.baselineIrrigations, 10);
  const costPerM3 = parseDecimalString(form.costPerM3);
  const baselineWaterPerEvent = form.baselineWaterPerEvent
    ? parseDecimalString(form.baselineWaterPerEvent)
    : null;

  if (
    !form.name.trim() ||
    !areaValue ||
    !Number.isFinite(baselineIrrigations) ||
    costPerM3 === null
  ) {
    return null;
  }
  if (!form.cropTypes.length || baselineIrrigations < 0 || costPerM3 < 0) {
    return null;
  }
  if (form.baselineWaterPerEvent && baselineWaterPerEvent === null) {
    return null;
  }

  const areaHa = form.areaUnit === "m2" ? areaValue / 10000 : areaValue;
  return {
    ...fallback,
    name: form.name.trim(),
    location: form.location,
    crop_type: form.cropTypes[0],
    crop_types: form.cropTypes,
    crop_category: form.cropCategory,
    area_ha: areaHa,
    area_unit: form.areaUnit,
    area_value: areaValue,
    soil_type: form.soilType,
    irrigation_method: form.irrigationMethod,
    baseline_irrigations_per_week: baselineIrrigations,
    baseline_water_per_event_m3: baselineWaterPerEvent,
    cost_per_m3: costPerM3,
  };
}

function formatAreaDisplay(profile: PlotProfile) {
  const unit = profile.area_unit || "ha";
  const rawValue =
    profile.area_value !== undefined && profile.area_value !== null
      ? profile.area_value
      : unit === "m2"
        ? profile.area_ha * 10000
        : profile.area_ha;
  return `${fmt(rawValue, ` ${areaUnitLabels[unit as AreaUnit]}`)}`;
}

function normalizeDateRange(
  start: string,
  end: string,
  fallbackStart: string,
  fallbackEnd: string
) {
  const normalizedStart = start || fallbackStart;
  const normalizedEnd = end || fallbackEnd;
  if (!normalizedStart || !normalizedEnd) {
    return { start: fallbackStart, end: fallbackEnd, clipped: false };
  }

  const orderedStart =
    normalizedStart <= normalizedEnd ? normalizedStart : normalizedEnd;
  const orderedEnd =
    normalizedStart <= normalizedEnd ? normalizedEnd : normalizedStart;

  let appliedStart = orderedStart;
  let appliedEnd = orderedEnd;

  if (fallbackStart && appliedStart < fallbackStart) {
    appliedStart = fallbackStart;
  }
  if (fallbackEnd && appliedEnd > fallbackEnd) {
    appliedEnd = fallbackEnd;
  }

  if (appliedStart > appliedEnd) {
    if (orderedStart > fallbackEnd) {
      appliedStart = fallbackEnd;
      appliedEnd = fallbackEnd;
    } else if (orderedEnd < fallbackStart) {
      appliedStart = fallbackStart;
      appliedEnd = fallbackStart;
    } else {
      appliedStart = fallbackStart;
      appliedEnd = fallbackEnd;
    }
  }

  return {
    start: appliedStart,
    end: appliedEnd,
    clipped: appliedStart !== orderedStart || appliedEnd !== orderedEnd,
  };
}

function formatDay(date: string) {
  try {
    return new Intl.DateTimeFormat("ru-RU", {
      weekday: "short",
      month: "short",
      day: "numeric",
    }).format(new Date(`${date}T00:00:00`));
  } catch {
    return date;
  }
}

function formatShortDate(date: string) {
  try {
    return new Intl.DateTimeFormat("ru-RU", {
      day: "numeric",
      month: "short",
    }).format(new Date(`${date}T00:00:00`));
  } catch {
    return date;
  }
}

function readError(error: unknown) {
  return error instanceof Error ? error.message : "Неожиданная ошибка";
}

function displayLabel(value: string, labels: Record<string, string>) {
  return labels[value] || value;
}

export default App;
