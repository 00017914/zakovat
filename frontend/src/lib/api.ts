export type PlotProfile = {
  farm?: import("../Farm").Farm | null;
  name: string;
  location: string;
  crop_type: string;
  crop_types?: string[];
  crop_category?: string | null;
  area_ha: number;
  area_unit?: "m2" | "ha";
  area_value?: number | null;
  soil_type: string;
  irrigation_method: string;
  baseline_irrigations_per_week: number;
  baseline_water_per_event_m3?: number | null;
  cost_per_m3: number;
};

export type AuthUser = {
  id: number;
  email: string;
  created_at: string;
};

export type SavedPlot = {
  id: number;
  name: string;
  location: string;
  crop_type: string;
  area_ha: number;
  soil_type: string;
  irrigation_method: string;
  baseline_irrigations_per_week: number;
  baseline_water_per_event_m3?: number | null;
  cost_per_m3: number;
  created_at: string;
};

export type ForecastDay = {
  date: string;
  temperature_2m_max: number;
  temperature_2m_min: number;
  precipitation_sum: number;
  relative_humidity_2m_mean: number;
  wind_speed_10m_max: number;
  source: string;
};

export type DailyRecommendation = {
  date: string;
  base_need_mm: number;
  temperature_factor: number;
  humidity_factor: number;
  wind_factor: number;
  rain_reduction_mm: number;
  daily_need_mm: number;
  recommended_water_m3: number;
  baseline_water_m3: number;
  risk: "High" | "Medium" | "Low";
  recommendation: string;
  weather: ForecastDay;
};

export type RecommendationResult = {
  supply?: import("../Farm").Supply;
  field_profile: PlotProfile;
  constants: Record<string, number>;
  forecast: ForecastDay[];
  daily_recommendations: DailyRecommendation[];
  summary: {
    baseline_weekly_water_m3: number;
    baseline_daily_avg_m3: number;
    weekly_recommended_m3: number;
    weekly_saving_m3: number;
    weekly_reduction_percent: number;
    energy_saved_kwh: number;
    cost_saved_uzs: number;
    co2_saved_kg: number;
  };
  scenario: {
    current_method: string;
    current_weekly_recommended_m3: number;
    drip_weekly_recommended_m3: number;
    additional_saving_m3: number;
    payback_placeholder: string;
  };
  disclaimer: string;
  plot_id?: number;
  run_id?: number;
};

export type Metadata = {
  locations: Record<string, { lat: number; lon: number }>;
  crop_water_mm_day: Record<string, number>;
  soil_factors: Record<string, number>;
  irrigation_efficiency: Record<string, number>;
  disclaimer: string;
};

export type PortfolioResult = {
  plots: Array<{
    id?: number;
    name: string;
    location: string;
    crop_type: string;
    area_ha: number;
    irrigation_method: string;
    weekly_recommended_m3: number;
    estimated_saving_m3: number;
    cost_saved_uzs: number;
    co2_saved_kg: number;
    highest_risk: "High" | "Medium" | "Low";
    priority: "High" | "Medium" | "Low";
    recommended_action: string;
  }>;
  summary: {
    total_plots: number;
    total_water_saved_m3: number;
    total_cost_saved_uzs: number;
    total_co2_saved_kg: number;
    priority_counts: Record<"High" | "Medium" | "Low", number>;
  };
};

export const API_BASE =
  import.meta.env.VITE_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

export const AUTH_TOKEN_KEY = "suvpilot-token";

export function getAuthToken() {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(AUTH_TOKEN_KEY);
}

export function setAuthToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) {
    window.localStorage.setItem(AUTH_TOKEN_KEY, token);
    return;
  }
  window.localStorage.removeItem(AUTH_TOKEN_KEY);
}

function formatApiErrorDetail(detail: unknown): string | null {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    const messages = detail
      .map((item) => {
        if (
          item &&
          typeof item === "object" &&
          "msg" in item &&
          typeof item.msg === "string"
        ) {
          const loc =
            "loc" in item && Array.isArray(item.loc)
              ? item.loc
                  .filter(
                    (part: unknown) =>
                      typeof part === "string" || typeof part === "number"
                  )
                  .join(".")
              : "";
          return loc ? `${loc}: ${item.msg}` : item.msg;
        }
        return formatApiErrorDetail(item);
      })
      .filter((message): message is string => Boolean(message));
    return messages.length ? messages.join("; ") : null;
  }
  if (detail && typeof detail === "object") {
    try {
      return JSON.stringify(detail);
    } catch {
      return String(detail);
    }
  }
  return null;
}

function mergeHeaders(headers?: HeadersInit): Headers {
  const merged = new Headers(headers);
  if (!merged.has("Content-Type")) {
    merged.set("Content-Type", "application/json");
  }

  const token = getAuthToken();
  if (token && !merged.has("Authorization")) {
    merged.set("Authorization", `Bearer ${token}`);
  }
  return merged;
}

export class ApiError extends Error {
  constructor(message:string, readonly status:number){super(message)}
}
export async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: mergeHeaders(options?.headers),
  });
  if (!response.ok) {
    let message = `${response.status} ${response.statusText}`;
    try {
      const body = await response.json();
      const formatted = formatApiErrorDetail(body.detail);
      message = formatted || message;
    } catch {
      // The API usually returns JSON, but keep the fallback readable.
    }
    throw new ApiError(message,response.status);
  }
  return response.json() as Promise<T>;
}

export const defaultProfile: PlotProfile = {
  name: "Ташкентская теплица #1",
  location: "Tashkent",
  crop_type: "Tomato",
  crop_types: ["Tomato"],
  crop_category: "vegetables",
  area_ha: 0.01,
  area_unit: "m2",
  area_value: 100,
  soil_type: "Loamy",
  irrigation_method: "Drip",
  baseline_irrigations_per_week: 4,
  baseline_water_per_event_m3: null,
  cost_per_m3: 650,
};

export const guestOverviewProfile: PlotProfile = {
  name: "Ташкентский городской парк",
  location: "Tashkent",
  crop_type: "Urban lawn / park",
  crop_types: ["Urban lawn / park"],
  crop_category: "landscaping",
  area_ha: 24,
  area_unit: "ha",
  area_value: 24,
  soil_type: "Loamy",
  irrigation_method: "Sprinkler",
  baseline_irrigations_per_week: 5,
  baseline_water_per_event_m3: null,
  cost_per_m3: 8500,
};
