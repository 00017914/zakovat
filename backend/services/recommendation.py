from __future__ import annotations

from copy import deepcopy
from typing import Any


LOCATION_PRESETS: dict[str, dict[str, float]] = {
    "Tashkent": {"lat": 41.2995, "lon": 69.2401},
    "Samarkand": {"lat": 39.6542, "lon": 66.9597},
    "Bukhara": {"lat": 39.7681, "lon": 64.4556},
    "Namangan": {"lat": 40.9983, "lon": 71.6726},
    "Andijan": {"lat": 40.7821, "lon": 72.3442},
    "Fergana": {"lat": 40.3734, "lon": 71.7978},
    "Karshi": {"lat": 38.8606, "lon": 65.7890},
    "Nukus": {"lat": 42.4531, "lon": 59.6103},
    "Almaty": {"lat": 43.2389, "lon": 76.8897},
    "Bishkek": {"lat": 42.8746, "lon": 74.5698},
    "Dushanbe": {"lat": 38.5598, "lon": 68.7870},
}

CROP_WATER_MM_DAY: dict[str, float] = {
    "Cotton": 6.0,
    "Wheat": 4.5,
    "Tomato": 5.5,
    "Cucumber": 5.8,
    "Orchard": 5.0,
    "Greenhouse greens": 4.2,
    "Urban lawn / park": 4.0,
}

SOIL_FACTORS: dict[str, float] = {
    "Sandy": 1.15,
    "Loamy": 1.00,
    "Clay": 0.90,
}

IRRIGATION_EFFICIENCY: dict[str, float] = {
    "Flood / furrow": 0.55,
    "Sprinkler": 0.70,
    "Drip": 0.90,
}

PUMP_ENERGY_KWH_PER_M3 = 0.15
CO2_FACTOR_KG_PER_KWH = 0.45
WEEKLY_SUMMARY_DAYS = 7


def _round(value: float, digits: int = 1) -> float:
    return round(float(value), digits)


def _temperature_factor(max_temp: float) -> float:
    if max_temp >= 38:
        return 1.25
    if max_temp >= 32:
        return 1.12
    if max_temp <= 20:
        return 0.85
    return 1.0


def _humidity_factor(humidity: float) -> float:
    if humidity >= 70:
        return 0.85
    if humidity <= 35:
        return 1.10
    return 1.0


def _wind_factor(wind_speed: float) -> float:
    return 1.08 if wind_speed >= 30 else 1.0


def _risk_level(daily_need_mm: float, base_need_mm: float) -> str:
    if daily_need_mm > base_need_mm * 1.2:
        return "High"
    if daily_need_mm > base_need_mm * 0.75:
        return "Medium"
    return "Low"


def _recommendation_text(
    precipitation_sum: float, max_temp: float, recommended_water_m3: float
) -> str:
    if precipitation_sum > 5:
        return "Отложите полив: ожидаемый дождь покрывает часть потребности."
    if max_temp >= 38:
        return "Поливайте рано утром или поздно вечером, чтобы снизить испарение."
    if recommended_water_m3 == 0:
        return "Сегодня полив не требуется."
    return f"Подайте {_round(recommended_water_m3)} м3 сегодня, желательно утром."


def _baseline_weekly(profile: dict[str, Any], base_need_mm: float, efficiency: float) -> float:
    manual_event = profile.get("baseline_water_per_event_m3")
    irrigations_per_week = profile.get("baseline_irrigations_per_week") or 0
    if manual_event and irrigations_per_week:
        return float(manual_event) * float(irrigations_per_week)
    return base_need_mm * 7 * float(profile["area_ha"]) * 10 / efficiency * 1.15


def _selected_crops(profile: dict[str, Any]) -> list[str]:
    crop_types = profile.get("crop_types") or [profile["crop_type"]]
    return list(dict.fromkeys(crop_types))


def _effective_crop_base(profile: dict[str, Any]) -> float:
    crop_types = _selected_crops(profile)
    return sum(CROP_WATER_MM_DAY[crop] for crop in crop_types) / len(crop_types)


def calculate_recommendation(
    profile: dict[str, Any], forecast: list[dict[str, Any]]
) -> dict[str, Any]:
    crop_type = profile["crop_type"]
    crop_types = _selected_crops(profile)
    soil_type = profile["soil_type"]
    irrigation_method = profile["irrigation_method"]
    area_ha = float(profile["area_ha"])
    cost_per_m3 = float(profile.get("cost_per_m3") or 0)

    base_need_mm = _effective_crop_base(profile)
    soil_factor = SOIL_FACTORS[soil_type]
    irrigation_efficiency = IRRIGATION_EFFICIENCY[irrigation_method]

    daily: list[dict[str, Any]] = []
    weekly_recommended = 0.0
    summary_window_days = min(len(forecast), WEEKLY_SUMMARY_DAYS)

    for index, day in enumerate(forecast):
        max_temp = float(day["temperature_2m_max"])
        humidity = float(day["relative_humidity_2m_mean"])
        wind_speed = float(day["wind_speed_10m_max"])
        precipitation = float(day["precipitation_sum"])

        temp_factor = _temperature_factor(max_temp)
        humidity_factor = _humidity_factor(humidity)
        wind_factor = _wind_factor(wind_speed)
        rain_reduction_mm = precipitation * 0.7
        daily_need_mm = max(
            0.0,
            base_need_mm
            * temp_factor
            * humidity_factor
            * wind_factor
            * soil_factor
            - rain_reduction_mm,
        )
        recommended_water_m3 = daily_need_mm * area_ha * 10 / irrigation_efficiency
        if index < summary_window_days:
            weekly_recommended += recommended_water_m3

        daily.append(
            {
                "date": day["date"],
                "base_need_mm": _round(base_need_mm, 2),
                "temperature_factor": _round(temp_factor, 2),
                "humidity_factor": _round(humidity_factor, 2),
                "wind_factor": _round(wind_factor, 2),
                "rain_reduction_mm": _round(rain_reduction_mm, 2),
                "daily_need_mm": _round(daily_need_mm, 2),
                "recommended_water_m3": _round(recommended_water_m3, 1),
                "risk": _risk_level(daily_need_mm, base_need_mm),
                "recommendation": _recommendation_text(
                    precipitation, max_temp, recommended_water_m3
                ),
                "weather": day,
            }
        )

    baseline_weekly_water = _baseline_weekly(profile, base_need_mm, irrigation_efficiency)
    baseline_daily_avg = baseline_weekly_water / 7
    weekly_saving = max(0.0, baseline_weekly_water - weekly_recommended)
    weekly_reduction_percent = (
        weekly_saving / baseline_weekly_water * 100 if baseline_weekly_water else 0.0
    )
    energy_saved_kwh = weekly_saving * PUMP_ENERGY_KWH_PER_M3
    cost_saved_uzs = weekly_saving * cost_per_m3
    co2_saved_kg = energy_saved_kwh * CO2_FACTOR_KG_PER_KWH

    for day in daily:
        day["baseline_water_m3"] = _round(baseline_daily_avg, 1)

    drip_scenario = calculate_method_scenario(
        profile, forecast, "Drip", horizon_days=summary_window_days
    )
    current_total = weekly_recommended
    additional_saving = max(0.0, current_total - drip_scenario["weekly_recommended_m3"])

    return {
        "field_profile": profile,
        "constants": {
            "primary_crop": crop_type,
            "selected_crop_count": len(crop_types),
            "crop_base_mm_day": base_need_mm,
            "soil_factor": soil_factor,
            "irrigation_efficiency": irrigation_efficiency,
            "pump_energy_kwh_per_m3": PUMP_ENERGY_KWH_PER_M3,
            "co2_factor_kg_per_kwh": CO2_FACTOR_KG_PER_KWH,
            "crop_blend_method": "average",
            "forecast_horizon_days": len(forecast),
            "summary_window_days": summary_window_days,
        },
        "forecast": forecast,
        "daily_recommendations": daily,
        "summary": {
            "baseline_weekly_water_m3": _round(baseline_weekly_water, 1),
            "baseline_daily_avg_m3": _round(baseline_daily_avg, 1),
            "weekly_recommended_m3": _round(weekly_recommended, 1),
            "weekly_saving_m3": _round(weekly_saving, 1),
            "weekly_reduction_percent": _round(weekly_reduction_percent, 1),
            "energy_saved_kwh": _round(energy_saved_kwh, 1),
            "cost_saved_uzs": _round(cost_saved_uzs, 0),
            "co2_saved_kg": _round(co2_saved_kg, 1),
        },
        "scenario": {
            "current_method": irrigation_method,
            "current_weekly_recommended_m3": _round(current_total, 1),
            "drip_weekly_recommended_m3": _round(
                drip_scenario["weekly_recommended_m3"], 1
            ),
            "additional_saving_m3": _round(additional_saving, 1),
            "payback_placeholder": "Окупаемость зависит от местной стоимости капельной системы, тарифов на насосы и ценности урожая. Используйте эту MVP-оценку для первичного отбора, затем подтвердите расчеты с поставщиками и агрономами.",
        },
        "disclaimer": "MVP-оценка на основе модели. Рекомендации нужно подтвердить с местными агрономами и реальными полевыми данными до операционного применения.",
    }


def calculate_method_scenario(
    profile: dict[str, Any],
    forecast: list[dict[str, Any]],
    method: str,
    horizon_days: int = WEEKLY_SUMMARY_DAYS,
) -> dict[str, float]:
    scenario_profile = deepcopy(profile)
    scenario_profile["irrigation_method"] = method
    crop_type = scenario_profile["crop_type"]
    soil_type = scenario_profile["soil_type"]
    area_ha = float(scenario_profile["area_ha"])
    base_need_mm = _effective_crop_base(scenario_profile)
    soil_factor = SOIL_FACTORS[soil_type]
    efficiency = IRRIGATION_EFFICIENCY[method]

    weekly_recommended = 0.0
    for day in forecast[:horizon_days]:
        daily_need_mm = max(
            0.0,
            base_need_mm
            * _temperature_factor(float(day["temperature_2m_max"]))
            * _humidity_factor(float(day["relative_humidity_2m_mean"]))
            * _wind_factor(float(day["wind_speed_10m_max"]))
            * soil_factor
            - float(day["precipitation_sum"]) * 0.7,
        )
        weekly_recommended += daily_need_mm * area_ha * 10 / efficiency
    return {"weekly_recommended_m3": _round(weekly_recommended, 1)}


def highest_risk(daily_recommendations: list[dict[str, Any]]) -> str:
    risks = [item["risk"] for item in daily_recommendations]
    if "High" in risks:
        return "High"
    if "Medium" in risks:
        return "Medium"
    return "Low"


def _decision_window(result: dict[str, Any]) -> list[dict[str, Any]]:
    window_days = int(result.get("constants", {}).get("summary_window_days", WEEKLY_SUMMARY_DAYS))
    return result["daily_recommendations"][:window_days]


def portfolio_priority(result: dict[str, Any]) -> str:
    high = highest_risk(_decision_window(result))
    saving_percent = result["summary"]["weekly_reduction_percent"]
    if high == "High" or saving_percent < 10:
        return "High"
    if high == "Medium" or saving_percent < 20:
        return "Medium"
    return "Low"


def recommended_portfolio_action(priority: str, result: dict[str, Any]) -> str:
    if priority == "High":
        return "Пересмотрите график, перенесите полив с пиков жары и проверьте влажность почвы."
    if priority == "Medium":
        return "Следите за днями высокой потребности и держите объемы полива близко к расчету модели."
    return "Сохраняйте оптимизированный график и собирайте фактический расход воды для калибровки."
