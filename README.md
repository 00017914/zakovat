# SuvPilot AI

SuvPilot AI is an AI-powered smart irrigation copilot for Central Asia. It helps farmers, greenhouse operators, city greening teams, campuses, hotels, and water authorities reduce water waste by combining weather forecasts, crop/soil/irrigation parameters, transparent deterministic calculations, and an optional LLM advisory layer.

> Model-based MVP estimate. Recommendations should be validated with local agronomists and real field data before operational use.

## Problem

Many farms and municipal green areas irrigate by habit, fixed schedule, or pump availability. In water-stressed regions this can waste water, energy, and budget, while still missing high-risk heat or wind days.

## Solution

SuvPilot AI calculates a 7-day irrigation plan from location, crop, area, soil, irrigation method, baseline schedule, weather forecast, and cost assumptions. The deterministic rules engine is the source of truth for all numbers. The AI copilot explains the plan, answers questions, extracts field profiles from natural language, and generates reports without inventing new metrics.

## Architecture

- Frontend: React + Vite + TypeScript + Tailwind CSS
- Charts: Recharts
- Backend: FastAPI + Python
- Database: SQLite by default, Postgres-ready through `DATABASE_URL` when a compatible Postgres driver is installed
- Weather: Open-Meteo API with fallback demo forecast
- LLM: OpenAI API through optional `OPENAI_API_KEY`
- Fallback mode: Works without OpenAI and without Open-Meteo

## Features

- Startup-style overview dashboard
- Field profile creation and natural-language AI extraction
- 7-day weather-aware deterministic recommendation engine
- Daily risk levels and transparent calculation factors
- Water, energy, cost, and CO2 impact metrics
- SuvPilot Copilot chat panel
- AI or template report generator with copy/download
- Drip irrigation scenario simulator
- B2B/B2G portfolio dashboard with 5 seeded demo plots
- Roadmap section for hackathon pitch storytelling

## Backend Setup

```bash
cd backend
uv venv
source .venv/bin/activate
uv pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

Optional environment variables:

```bash
export OPENAI_API_KEY="your_key_here"
export DATABASE_URL="sqlite:///./suvpilot.db"
```

For Postgres, install a compatible driver for your Python version, then set a SQLAlchemy-compatible URL such as:

```bash
export DATABASE_URL="postgresql://user:password@localhost:5432/suvpilot"
```

## Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Open:

```text
http://localhost:5173
```

If the backend runs somewhere else:

```bash
VITE_API_URL=http://localhost:8000 npm run dev
```

## Demo Flow

1. Open the Overview tab and show the live irrigation snapshot.
2. Go to Create Plan and paste a natural-language field description.
3. Click AI Extract, then Calculate recommendation.
4. Show daily baseline vs recommended water and risk timeline.
5. Ask SuvPilot Copilot: “How can I reduce water use this week?”
6. Generate the AI report and download it as Markdown.
7. Open Portfolio View to show municipal/water-authority value.
8. Finish with Roadmap for pilots, sensors, NDVI, and GIS expansion.

## Deterministic Model

The engine uses the requested MVP assumptions:

- `1 mm over 1 hectare = 10 m3`
- Crop base daily water needs
- Soil factors
- Irrigation efficiency
- Temperature, humidity, wind, and rain adjustments
- Fixed-schedule baseline with `1.15` inefficiency multiplier unless manual baseline water per event is provided
- Pump energy: `0.15 kWh/m3`
- CO2 factor: `0.45 kg/kWh`

The LLM receives calculated context only and is instructed not to invent numbers.

## API Highlights

- `GET /metadata`
- `POST /extract`
- `POST /recommendations`
- `POST /copilot`
- `POST /reports`
- `GET /portfolio/demo`
- `GET /plots`

## Hackathon Pitch Notes

- “Not just a calculator”: deterministic calculations create trusted numbers, while the AI layer makes the product explainable and operational.
- “B2B/B2G ready”: portfolio view supports city greening, campuses, hotels, and water authorities.
- “Pilotable now”: no paid weather API, no mandatory auth, local SQLite, optional OpenAI.
- “Expansion path”: Telegram farmer assistant, soil moisture sensors, satellite NDVI, GIS dashboard, real irrigation history, partner dashboards.

## Disclaimer

Model-based MVP estimate. Recommendations should be validated with local agronomists and real field data before operational use. This MVP is not agronomic certification.
