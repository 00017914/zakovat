from __future__ import annotations

from datetime import date, timedelta
from typing import Any

import httpx


OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast"
FORECAST_DAYS = 16


async def fetch_forecast(location: str, lat: float, lon: float) -> list[dict[str, Any]]:
    params = {
        "latitude": lat,
        "longitude": lon,
        "daily": ",".join(
            [
                "temperature_2m_max",
                "temperature_2m_min",
                "precipitation_sum",
                "relative_humidity_2m_mean",
                "wind_speed_10m_max",
            ]
        ),
        "forecast_days": FORECAST_DAYS,
        "timezone": "auto",
        "wind_speed_unit": "kmh",
    }
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            response = await client.get(OPEN_METEO_URL, params=params)
            response.raise_for_status()
        data = response.json().get("daily", {})
        return _normalize_open_meteo(data)
    except Exception:
        return fallback_forecast(location, lat)


def _normalize_open_meteo(daily: dict[str, list[Any]]) -> list[dict[str, Any]]:
    dates = daily.get("time") or []
    result: list[dict[str, Any]] = []
    for index, day in enumerate(dates[:FORECAST_DAYS]):
        result.append(
            {
                "date": day,
                "temperature_2m_max": _value(daily, "temperature_2m_max", index, 32),
                "temperature_2m_min": _value(daily, "temperature_2m_min", index, 20),
                "precipitation_sum": _value(daily, "precipitation_sum", index, 0),
                "relative_humidity_2m_mean": _value(
                    daily, "relative_humidity_2m_mean", index, 45
                ),
                "wind_speed_10m_max": _value(daily, "wind_speed_10m_max", index, 16),
                "source": "Open-Meteo",
            }
        )
    if len(result) < FORECAST_DAYS:
        raise ValueError("Open-Meteo response did not include the requested forecast window")
    return result


def _value(data: dict[str, list[Any]], key: str, index: int, fallback: float) -> float:
    values = data.get(key) or []
    try:
        value = values[index]
        return float(value) if value is not None else fallback
    except (IndexError, TypeError, ValueError):
        return fallback


def fallback_forecast(location: str, lat: float | None = None) -> list[dict[str, Any]]:
    hot_locations = {"Bukhara", "Karshi", "Dushanbe", "Tashkent"}
    cool_locations = {"Almaty", "Bishkek", "Nukus"}
    if location in hot_locations or (lat is not None and lat < 40):
        max_temps = [34, 36, 39, 33, 31, 38, 35]
        min_temps = [22, 23, 25, 21, 20, 24, 22]
        humidity = [38, 34, 30, 58, 46, 33, 39]
    elif location in cool_locations:
        max_temps = [27, 29, 31, 24, 22, 28, 30]
        min_temps = [16, 18, 19, 14, 13, 17, 18]
        humidity = [46, 42, 39, 64, 70, 47, 40]
    else:
        max_temps = [31, 33, 35, 29, 28, 34, 32]
        min_temps = [19, 20, 22, 18, 17, 21, 20]
        humidity = [43, 39, 36, 60, 62, 38, 41]

    precipitation = [0, 0, 1.2, 7.5, 2.0, 0, 0]
    wind = [14, 18, 31, 20, 16, 28, 19]
    today = date.today()
    return [
        {
            "date": (today + timedelta(days=index)).isoformat(),
            "temperature_2m_max": max_temps[index % len(max_temps)],
            "temperature_2m_min": min_temps[index % len(min_temps)],
            "precipitation_sum": precipitation[index % len(precipitation)],
            "relative_humidity_2m_mean": humidity[index % len(humidity)],
            "wind_speed_10m_max": wind[index % len(wind)],
            "source": "Демо-прогноз",
        }
        for index in range(FORECAST_DAYS)
    ]
