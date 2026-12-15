from datetime import date
from typing import Literal

from pydantic import BaseModel, Field


class Farm(BaseModel):
    days: list[int] = Field(default_factory=lambda: list(range(7)), max_length=7)
    start: int = Field(6, ge=0, le=23)
    hours: float = Field(3, gt=0, le=24)
    flow: float = Field(gt=0, le=1e7)
    minutes: float | None = Field(None, ge=0, le=1440)
    limit: float | None = Field(None, ge=0, le=1e10)
    billing: Literal["volume", "area"] = "volume"
    rate: float = Field(0, ge=0, le=1e12)
    budget: float = Field(0, ge=0, le=1e12)
    equipment: str = Field("", max_length=120)


def schedule(profile, daily):
    farm = profile["farm"]
    remaining = farm["limit"]
    deficit = total = 0.0
    rows = []
    for day in daily[:7]:
        available = date.fromisoformat(day["date"]).weekday() in farm["days"]
        capacity = farm["flow"] * farm["hours"] if available else 0
        deficit += day["recommended_water_m3"]
        amount = min(deficit, capacity, remaining if remaining is not None else capacity)
        if remaining is not None:
            remaining -= amount
        deficit -= amount
        total += amount
        rows.append(dict(date=day["date"], available=available, amount=round(amount, 3),
                         minutes=round(amount / farm["flow"] * 60, 1), gap=round(deficit, 3)))
    cost = (farm["rate"] * profile["area_ha"] if farm["billing"] == "area"
            else total * profile["cost_per_m3"])
    advice = ("Проверьте возможность дополнительной подачи воды." if deficit > .001
              else "Объёма хватает на неделю. Проверяйте влажность перед поливом.")
    if farm["equipment"]:
        advice += f' {farm["equipment"]} — проверьте фактический расход при рабочем давлении.'
    advice += (" Сравните стоимость расходомера с бюджетом до покупки." if farm["budget"]
               else " Без затрат ведите журнал времени подачи.")
    return dict(rows=rows, total=round(total, 3), gap=round(deficit, 3),
                cost=round(cost), advice=advice)
