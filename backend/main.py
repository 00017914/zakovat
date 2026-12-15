from __future__ import annotations

import asyncio
import json
from typing import Any

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from database import get_db, init_db
from models import AIReport, Plot, RecommendationRun, User, CalendarState
from services.monthly import month_water, explain
from services.auth import hash_password, issue_token, normalize_email, verify_password
from services.llm import answer_copilot, extract_profile, generate_report
from services.recommendation import (
    CROP_WATER_MM_DAY,
    IRRIGATION_EFFICIENCY,
    LOCATION_PRESETS,
    SOIL_FACTORS,
    calculate_recommendation,
    highest_risk,
    portfolio_priority,
    recommended_portfolio_action,
)
from services.weather import fetch_forecast
from services.farm import Farm, schedule
from services.assistant import limit_ai, offline_answer

load_dotenv()

LOCAL_FRONTEND_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5174",
    "http://127.0.0.1:5174",
]
PRODUCTION_FRONTEND_ORIGINS = [
    "https://green-and-digital-six.vercel.app",
]
VERCEL_PREVIEW_ORIGIN_REGEX = r"^https://green-and-digital(?:-[a-z0-9-]+)?\.vercel\.app$"

app = FastAPI(
    title="SuvPilot AI API",
    description="AI-копилот умного орошения для вододефицитных регионов.",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=LOCAL_FRONTEND_ORIGINS + PRODUCTION_FRONTEND_ORIGINS,
    allow_origin_regex=VERCEL_PREVIEW_ORIGIN_REGEX,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class PlotProfile(BaseModel):
    farm: Farm | None = None
    name: str = Field(default="Ташкентская теплица #1", min_length=1)
    location: str = Field(default="Tashkent")
    crop_type: str = Field(default="Tomato")
    crop_types: list[str] | None = None
    crop_category: str | None = None
    area_ha: float = Field(default=0.01, gt=0)
    area_unit: str = Field(default="m2")
    area_value: float | None = Field(default=100, gt=0)
    soil_type: str = Field(default="Loamy")
    irrigation_method: str = Field(default="Drip")
    baseline_irrigations_per_week: int = Field(default=4, ge=0, le=14)
    baseline_water_per_event_m3: float | None = Field(default=None, ge=0)
    cost_per_m3: float = Field(default=650, ge=0)


class ExtractRequest(BaseModel):
    description: str = Field(min_length=3)


class CopilotRequest(BaseModel):
    question: str = Field(min_length=2)
    result: dict[str, Any]


class ReportRequest(BaseModel):
    result: dict[str, Any]
    run_id: int | None = None


class AuthRequest(BaseModel):
    email: str = Field(min_length=3, max_length=160)
    password: str = Field(min_length=6, max_length=128)


DEMO_PORTFOLIO: list[dict[str, Any]] = [
    {
        "name": "Ташкентская теплица #1",
        "location": "Tashkent",
        "crop_type": "Tomato",
        "crop_types": ["Tomato"],
        "crop_category": "vegetables",
        "area_ha": 6.5,
        "area_unit": "ha",
        "area_value": 6.5,
        "soil_type": "Loamy",
        "irrigation_method": "Drip",
        "baseline_irrigations_per_week": 4,
        "baseline_water_per_event_m3": None,
        "cost_per_m3": 7600,
    },
    {
        "name": "Самаркандская ферма #2",
        "location": "Samarkand",
        "crop_type": "Wheat",
        "crop_types": ["Wheat"],
        "crop_category": "grains",
        "area_ha": 45.0,
        "area_unit": "ha",
        "area_value": 45.0,
        "soil_type": "Sandy",
        "irrigation_method": "Flood / furrow",
        "baseline_irrigations_per_week": 3,
        "baseline_water_per_event_m3": None,
        "cost_per_m3": 6200,
    },
    {
        "name": "Ферганский сад #3",
        "location": "Fergana",
        "crop_type": "Orchard",
        "crop_types": ["Orchard"],
        "crop_category": "orchards",
        "area_ha": 18.0,
        "area_unit": "ha",
        "area_value": 18.0,
        "soil_type": "Loamy",
        "irrigation_method": "Sprinkler",
        "baseline_irrigations_per_week": 4,
        "baseline_water_per_event_m3": None,
        "cost_per_m3": 7000,
    },
    {
        "name": "Ташкентский городской парк",
        "location": "Tashkent",
        "crop_type": "Urban lawn / park",
        "crop_types": ["Urban lawn / park"],
        "crop_category": "landscaping",
        "area_ha": 24.0,
        "area_unit": "ha",
        "area_value": 24.0,
        "soil_type": "Loamy",
        "irrigation_method": "Sprinkler",
        "baseline_irrigations_per_week": 5,
        "baseline_water_per_event_m3": None,
        "cost_per_m3": 8500,
    },
    {
        "name": "Андижанская теплица #4",
        "location": "Andijan",
        "crop_type": "Cucumber",
        "crop_types": ["Cucumber"],
        "crop_category": "vegetables",
        "area_ha": 4.0,
        "area_unit": "ha",
        "area_value": 4.0,
        "soil_type": "Clay",
        "irrigation_method": "Drip",
        "baseline_irrigations_per_week": 4,
        "baseline_water_per_event_m3": None,
        "cost_per_m3": 7800,
    },
]


@app.on_event("startup")
def on_startup() -> None:
    init_db()


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "SuvPilot AI API"}


def _user_payload(user: User) -> dict[str, Any]:
    return {
        "id": user.id,
        "email": user.email,
        "created_at": user.created_at.isoformat(),
    }


def _find_user_plot_by_name(db: Session, user_id: int, name: str) -> Plot | None:
    normalized_name = name.strip().casefold()
    user_plots = db.execute(select(Plot).where(Plot.user_id == user_id)).scalars()
    for plot in user_plots:
        if plot.name.strip().casefold() == normalized_name:
            return plot
    return None


def get_optional_user(
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> User | None:
    if not authorization:
        return None

    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token:
        return None

    return db.execute(select(User).where(User.auth_token == token)).scalar_one_or_none()


def get_current_user(user: User | None = Depends(get_optional_user)) -> User:
    if not user:
        raise HTTPException(status_code=401, detail="Требуется вход в систему")
    return user


@app.get("/metadata")
def metadata() -> dict[str, Any]:
    return {
        "locations": LOCATION_PRESETS,
        "crop_water_mm_day": CROP_WATER_MM_DAY,
        "soil_factors": SOIL_FACTORS,
        "irrigation_efficiency": IRRIGATION_EFFICIENCY,
        "disclaimer": "MVP-оценка на основе модели. Рекомендации нужно подтвердить с местными агрономами и реальными полевыми данными до операционного применения.",
    }


@app.post("/auth/register")
def register(request: AuthRequest, db: Session = Depends(get_db)) -> dict[str, Any]:
    email = normalize_email(request.email)
    existing = db.execute(select(User).where(User.email == email)).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=400, detail="Пользователь с таким email уже существует")

    token = issue_token()
    user = User(
        email=email,
        password_hash=hash_password(request.password),
        auth_token=token,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return {"token": token, "user": _user_payload(user)}


@app.post("/auth/login")
def login(request: AuthRequest, db: Session = Depends(get_db)) -> dict[str, Any]:
    email = normalize_email(request.email)
    user = db.execute(select(User).where(User.email == email)).scalar_one_or_none()
    if not user or not verify_password(request.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Неверный email или пароль")

    user.auth_token = issue_token()
    db.commit()
    db.refresh(user)
    return {"token": user.auth_token, "user": _user_payload(user)}


@app.get("/auth/me")
def auth_me(current_user: User = Depends(get_current_user)) -> dict[str, Any]:
    return {"user": _user_payload(current_user)}


@app.post("/auth/logout")
def logout(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict[str, str]:
    current_user.auth_token = None
    db.commit()
    return {"status": "ok"}


class CalendarRequest(BaseModel):
    revision: int = Field(ge=0)
    fields: list[dict[str, Any]] = Field(max_length=100)

    @field_validator("fields")
    @classmethod
    def check_calendar(cls, fields):
        from datetime import date, time
        import math
        ids = set()
        for item in fields:
            if not isinstance(item.get("id"), str) or item["id"] in ids:
                raise ValueError("Invalid field id")
            ids.add(item["id"])
            if (item.get("region") not in LOCATION_PRESETS or
                    item.get("crop") not in CROP_WATER_MM_DAY or
                    item.get("soil") not in SOIL_FACTORS or
                    not isinstance(item.get("made"), list) or
                    not isinstance(item.get("days"), list) or
                    not isinstance(item.get("tasks"), list)):
                raise ValueError("Invalid field")
            for key in ("area", "flow", "factor", "duration"):
                value = item.get(key)
                if not isinstance(value, (float, int)) or not math.isfinite(value) or value < 0:
                    raise ValueError("Invalid field value")
            for event in item["tasks"]:
                if not isinstance(event, dict) or event.get("kind") not in ("feed", "water", "care"):
                    raise ValueError("Invalid event")
                date.fromisoformat(str(event.get("date")))
                time.fromisoformat(str(event.get("time")))
        return fields


@app.get("/calendar")
def calendar(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.get(CalendarState, user.id)
    if not row:
        return {"fields": [], "revision": 0}
    return {"fields": json.loads(row.payload), "revision": row.revision}


@app.put("/calendar")
def save_calendar(req: CalendarRequest, user: User = Depends(get_current_user),
                  db: Session = Depends(get_db)):
    from sqlalchemy.exc import IntegrityError
    data = json.dumps(req.fields, ensure_ascii=False)
    if len(data) > 3000000:
        raise HTTPException(413, "Calendar too large")
    if req.revision:
        updated = db.query(CalendarState).filter_by(user_id=user.id, revision=req.revision).update(
            {"revision": req.revision + 1, "payload": data})
        if not updated:
            raise HTTPException(409, "Calendar changed")
    else:
        db.add(CalendarState(user_id=user.id, payload=data))
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Calendar changed")
    return {"revision": req.revision + 1}


class MonthProfile(PlotProfile):
    month: str = Field(pattern=r"^20\d\d-(0[1-9]|1[0-2])$")


@app.post("/month")
async def month(profile: MonthProfile):
    _validate_profile(profile)
    data = _normalize_profile_input(profile.model_dump())
    return await month_water(data, LOCATION_PRESETS[profile.location])


class MonthQuestion(BaseModel):
    locale: str = Field(pattern="^(ru|en|uz-Latn)$")
    question: str = Field(min_length=1, max_length=500)
    facts: str = Field(max_length=6000)


@app.post("/month/ask", dependencies=[Depends(limit_ai)])
def month_answer(req: MonthQuestion):
    result = explain(req.locale, req.question, req.facts)
    if result:
        return {"answer": result, "source": "openai"}
    return offline_answer(req.locale, req.question)


@app.post("/extract", dependencies=[Depends(limit_ai)])
def extract(request: ExtractRequest) -> dict[str, Any]:
    return extract_profile(request.description)


@app.post("/recommendations")
async def create_recommendation(
    profile: PlotProfile,
    x_suvpilot_persist: str | None = Header(default="true"),
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_user),
) -> dict[str, Any]:
    _validate_profile(profile)
    profile_dict = _normalize_profile_input(profile.model_dump())
    if profile.farm:
        farm = profile.farm
        if farm.start + farm.hours > 24 or any(d < 0 or d > 6 for d in farm.days):
            raise HTTPException(422, "Проверьте дни и время подачи воды.")
        if farm.billing == "area":
            profile_dict["cost_per_m3"] = 0
        if farm.minutes is not None:
            profile_dict["baseline_water_per_event_m3"] = farm.flow * farm.minutes / 60
    location = LOCATION_PRESETS[profile.location]
    forecast = await fetch_forecast(profile.location, location["lat"], location["lon"])
    result = calculate_recommendation(profile_dict, forecast)
    if profile.farm:
        result["supply"] = schedule(profile_dict, result["daily_recommendations"])

    should_persist = (x_suvpilot_persist or "true").lower() != "false"
    if should_persist and current_user:
        plot = _find_user_plot_by_name(db, current_user.id, profile_dict["name"])

        if plot:
            for key, value in _plot_payload(profile_dict, current_user.id).items():
                setattr(plot, key, value)
        else:
            plot = Plot(**_plot_payload(profile_dict, current_user.id))
            db.add(plot)
            db.flush()

        run = RecommendationRun(
            plot_id=plot.id,
            input_json=json.dumps(profile_dict, ensure_ascii=False),
            forecast_json=json.dumps(forecast, ensure_ascii=False),
            result_json=json.dumps(result, ensure_ascii=False),
        )
        db.add(run)
        db.commit()
        db.refresh(run)

        result["plot_id"] = plot.id
        result["run_id"] = run.id
    return result


@app.post("/copilot", dependencies=[Depends(limit_ai)])
def copilot(request: CopilotRequest) -> dict[str, str]:
    context = {"result": request.result}
    return answer_copilot(request.question, context)


@app.post("/reports", dependencies=[Depends(limit_ai)])
def report(request: ReportRequest, db: Session = Depends(get_db)) -> dict[str, Any]:
    report_response = generate_report({"result": request.result})
    saved = AIReport(run_id=request.run_id, report_text=report_response["report_text"])
    db.add(saved)
    db.commit()
    db.refresh(saved)
    return {**report_response, "report_id": saved.id}


@app.get("/plots")
def list_plots(
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_user),
) -> list[dict[str, Any]]:
    if not current_user:
        return []

    plots = db.execute(
        select(Plot)
        .where(Plot.user_id == current_user.id)
        .order_by(Plot.created_at.desc())
        .limit(25)
    ).scalars()
    return [
        {
            "id": plot.id,
            "name": plot.name,
            "location": plot.location,
            "crop_type": plot.crop_type,
            "area_ha": plot.area_ha,
            "soil_type": plot.soil_type,
            "irrigation_method": plot.irrigation_method,
            "baseline_irrigations_per_week": plot.baseline_irrigations_per_week,
            "baseline_water_per_event_m3": plot.baseline_water_per_event_m3,
            "cost_per_m3": plot.cost_per_m3,
            "created_at": plot.created_at.isoformat(),
        }
        for plot in plots
    ]


@app.delete("/plots/{plot_id}")
def delete_plot(
    plot_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, Any]:
    plot = db.execute(
        select(Plot).where(Plot.id == plot_id, Plot.user_id == current_user.id)
    ).scalar_one_or_none()
    if not plot:
        raise HTTPException(status_code=404, detail="Участок не найден")

    runs = db.execute(
        select(RecommendationRun.id).where(RecommendationRun.plot_id == plot.id)
    ).scalars().all()
    if runs:
        db.execute(delete(AIReport).where(AIReport.run_id.in_(runs)))
        db.execute(delete(RecommendationRun).where(RecommendationRun.plot_id == plot.id))

    db.delete(plot)
    db.commit()
    return {"status": "ok", "plot_id": plot_id}


@app.get("/portfolio")
def user_portfolio(
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_user),
) -> dict[str, Any]:
    if not current_user:
        return _portfolio_response([])

    plots = db.execute(
        select(Plot)
        .where(Plot.user_id == current_user.id)
        .order_by(Plot.created_at.desc())
    ).scalars()

    rows: list[dict[str, Any]] = []
    for plot in plots:
        latest_run = db.execute(
            select(RecommendationRun)
            .where(RecommendationRun.plot_id == plot.id)
            .order_by(RecommendationRun.created_at.desc())
            .limit(1)
        ).scalar_one_or_none()
        if not latest_run:
            continue

        result = json.loads(latest_run.result_json)
        rows.append(_portfolio_row_from_result(plot, result))

    return _portfolio_response(rows)


@app.get("/portfolio/demo")
async def portfolio_demo() -> dict[str, Any]:
    forecasts = await asyncio.gather(
        *[
            fetch_forecast(
                profile["location"],
                LOCATION_PRESETS[profile["location"]]["lat"],
                LOCATION_PRESETS[profile["location"]]["lon"],
            )
            for profile in DEMO_PORTFOLIO
        ]
    )

    rows: list[dict[str, Any]] = []

    for profile, forecast in zip(DEMO_PORTFOLIO, forecasts):
        result = calculate_recommendation(profile, forecast)
        row = _portfolio_row_from_result(profile, result)
        rows.append(row)

    return _portfolio_response(rows)


def _validate_profile(profile: PlotProfile) -> None:
    if profile.location not in LOCATION_PRESETS:
        raise HTTPException(status_code=400, detail="Неподдерживаемая локация")
    crop_types = profile.crop_types or [profile.crop_type]
    invalid_crops = [crop for crop in crop_types if crop not in CROP_WATER_MM_DAY]
    if invalid_crops:
        raise HTTPException(status_code=400, detail="Неподдерживаемая культура")
    if profile.soil_type not in SOIL_FACTORS:
        raise HTTPException(status_code=400, detail="Неподдерживаемый тип почвы")
    if profile.irrigation_method not in IRRIGATION_EFFICIENCY:
        raise HTTPException(status_code=400, detail="Неподдерживаемый метод орошения")
    if profile.area_unit not in {"m2", "ha"}:
        raise HTTPException(status_code=400, detail="Неподдерживаемая единица площади")


def _normalize_profile_input(profile_dict: dict[str, Any]) -> dict[str, Any]:
    crop_types = profile_dict.get("crop_types") or [profile_dict["crop_type"]]
    deduped_crops = list(dict.fromkeys(crop_types))
    profile_dict["crop_types"] = deduped_crops
    profile_dict["crop_type"] = deduped_crops[0]

    area_unit = profile_dict.get("area_unit") or "m2"
    area_value = profile_dict.get("area_value")
    if area_value is None:
        area_value = profile_dict["area_ha"] * (10000 if area_unit == "m2" else 1)
    profile_dict["area_value"] = area_value
    profile_dict["area_unit"] = area_unit
    profile_dict["area_ha"] = area_value / 10000 if area_unit == "m2" else area_value
    return profile_dict


def _plot_payload(profile_dict: dict[str, Any], user_id: int | None) -> dict[str, Any]:
    return {
        "user_id": user_id,
        "name": profile_dict["name"].strip(),
        "location": profile_dict["location"],
        "crop_type": profile_dict["crop_type"],
        "area_ha": profile_dict["area_ha"],
        "soil_type": profile_dict["soil_type"],
        "irrigation_method": profile_dict["irrigation_method"],
        "baseline_irrigations_per_week": profile_dict["baseline_irrigations_per_week"],
        "baseline_water_per_event_m3": profile_dict.get("baseline_water_per_event_m3"),
        "cost_per_m3": profile_dict["cost_per_m3"],
    }


def _portfolio_row_from_result(
    profile_or_plot: Plot | dict[str, Any], result: dict[str, Any]
) -> dict[str, Any]:
    if isinstance(profile_or_plot, Plot):
        plot_id = profile_or_plot.id
        name = profile_or_plot.name
        location = profile_or_plot.location
        crop_type = profile_or_plot.crop_type
        area_ha = profile_or_plot.area_ha
        irrigation_method = profile_or_plot.irrigation_method
    else:
        plot_id = profile_or_plot.get("id")
        name = profile_or_plot["name"]
        location = profile_or_plot["location"]
        crop_type = profile_or_plot["crop_type"]
        area_ha = profile_or_plot["area_ha"]
        irrigation_method = profile_or_plot["irrigation_method"]

    priority = portfolio_priority(result)
    summary = result["summary"]
    decision_window = result["daily_recommendations"][
        : int(result.get("constants", {}).get("summary_window_days", 7))
    ]
    return {
        "id": plot_id,
        "name": name,
        "location": location,
        "crop_type": crop_type,
        "area_ha": area_ha,
        "irrigation_method": irrigation_method,
        "weekly_recommended_m3": summary["weekly_recommended_m3"],
        "estimated_saving_m3": summary["weekly_saving_m3"],
        "cost_saved_uzs": summary["cost_saved_uzs"],
        "co2_saved_kg": summary["co2_saved_kg"],
        "highest_risk": highest_risk(decision_window),
        "priority": priority,
        "recommended_action": recommended_portfolio_action(priority, result),
    }


def _portfolio_response(rows: list[dict[str, Any]]) -> dict[str, Any]:
    priority_counts = {
        "High": sum(1 for row in rows if row["priority"] == "High"),
        "Medium": sum(1 for row in rows if row["priority"] == "Medium"),
        "Low": sum(1 for row in rows if row["priority"] == "Low"),
    }
    return {
        "plots": rows,
        "summary": {
            "total_plots": len(rows),
            "total_water_saved_m3": round(
                sum(row["estimated_saving_m3"] for row in rows), 1
            ),
            "total_cost_saved_uzs": round(sum(row["cost_saved_uzs"] for row in rows), 0),
            "total_co2_saved_kg": round(sum(row["co2_saved_kg"] for row in rows), 1),
            "priority_counts": priority_counts,
        },
    }
