import unittest
from unittest.mock import patch
from datetime import date
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from database import Base, get_db
from main import app


class MonthlyTests(unittest.TestCase):
    def setUp(self):
        engine = create_engine("sqlite://", connect_args={"check_same_thread": False},
                               poolclass=StaticPool)
        Base.metadata.create_all(engine)
        self.addCleanup(engine.dispose)
        session = sessionmaker(engine)

        def database():
            with session() as db:
                yield db
        app.dependency_overrides[get_db] = database
        self.addCleanup(app.dependency_overrides.clear)
        self.client = TestClient(app)

    def account(self):
        resp = self.client.post("/auth/register", json={
            "email": f"{uuid4()}@example.org", "password": uuid4().hex})
        return {"Authorization": "Bearer "+resp.json()["token"]}

    def test_private_calendar(self):
        user = self.account()
        data = {"revision": 0, "fields": [{"id": "one", "name": "Qibray", "region": "Tashkent",
                "crop": "Tomato", "soil": "Loamy", "area": 1, "flow": 12, "factor": 1,
                "duration": 90, "days": [], "made": [], "tasks": []}]}
        self.assertEqual(self.client.put("/calendar", json=data, headers=user).status_code, 200)
        self.assertEqual(self.client.put("/calendar", json=data, headers=user).status_code, 409)
        self.assertEqual(self.client.get("/calendar", headers=user).json()["fields"], data["fields"])
        self.assertEqual(self.client.get("/calendar", headers=self.account()).json()["fields"], [])
        self.assertEqual(self.client.get("/calendar").status_code, 401)

    def test_weather_priority(self):
        climate = dict(temperature_2m_max=27, temperature_2m_min=15,
                       relative_humidity_2m_mean=48, wind_speed_10m_max=11, precipitation_sum=0)
        rain = dict(climate, date="2028-02-01", precipitation_sum=80, source="Open-Meteo")
        with patch("services.monthly.fetch_forecast", return_value=[rain]), patch(
                "services.monthly.archive", return_value=climate):
            data = self.client.post("/month", json={"month": "2028-02"}).json()
        self.assertEqual(len(data), 29)
        self.assertEqual(data[0]["need"], 0)
        self.assertGreater(data[-1]["need"], 0)
        self.assertEqual(data[-1]["source"], "climate")
        self.assertEqual(date.fromisoformat(data[-1]["date"]).day, 29)

    def test_no_weather(self):
        with patch("services.monthly.fetch_forecast", return_value=[]), patch(
                "services.monthly.archive", side_effect=RuntimeError):
            data = self.client.post("/month", json={"month": "2027-04"}).json()
        self.assertEqual(len(data), 30)
        self.assertTrue(all(d["source"] == "sample" for d in data))
        self.assertEqual(self.client.post("/month", json={"month": "2027-13"}).status_code, 422)

    def test_ai_language(self):
        with patch("main.explain", return_value="ok") as explain:
            self.client.post("/month/ask", json={"locale": "uz-Latn", "question": "Suv?", "facts": "10"})
            explain.assert_called_once_with("uz-Latn", "Suv?", "10")

    def test_frost_without_credit(self):
        with patch("main.explain", return_value=None):
            for locale, question, expected in [
                ("ru", "как в заморозки сохранить растения", "агроволокном"),
                ("uz-Latn", "Sovuqda nima qilish kerak?", "agrotola"),
                ("en", "How do I protect plants from frost?", "frost cloth"),
            ]:
                r = self.client.post("/month/ask", json={
                    "locale": locale, "question": question, "facts": "summary"})
                self.assertIn(expected, r.json()["answer"])

    def test_rate_limit_before_provider(self):
        body = {"locale": "ru", "question": "Когда полив?", "facts": "summary"}
        with patch("services.assistant.time", return_value=1800000000), patch(
                "main.explain", return_value=None) as provider:
            for _ in range(5):
                self.assertEqual(self.client.post("/month/ask", json=body).json()["topic"], "next")
            self.assertEqual(self.client.post("/month/ask", json=body).status_code, 429)
            self.assertEqual(provider.call_count, 5)
            self.assertEqual(self.client.post("/extract", json={"description":"Tomato"}).status_code, 429)
