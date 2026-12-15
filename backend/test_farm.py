import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from main import app
from services.weather import fallback_forecast


class FarmTests(unittest.TestCase):
    def plan(self, **settings):
        with patch("main.fetch_forecast", return_value=fallback_forecast("Tashkent")):
            return TestClient(app).post("/recommendations", json={
                "area_unit": "ha", "area_value": 2,
                "farm": {"flow": 10, "hours": 1, **settings},
            })

    def test_fixed_charge(self):
        data = self.plan(billing="area", rate=500, limit=12, minutes=30).json()
        self.assertEqual(data["field_profile"]["baseline_water_per_event_m3"], 5)
        self.assertEqual(data["supply"]["total"], 12)
        self.assertEqual(data["supply"]["cost"], 1000)
        self.assertEqual(data["summary"]["cost_saved_uzs"], 0)
        self.assertTrue(all(row["minutes"] <= 60 for row in data["supply"]["rows"]))

    def test_no_access(self):
        supply = self.plan(days=[]).json()["supply"]
        self.assertEqual(supply["total"], 0)
        self.assertGreater(supply["gap"], 0)

    def test_schedule(self):
        supply = self.plan(days=[2]).json()["supply"]
        self.assertEqual(sum(row["available"] for row in supply["rows"]), 1)
        self.assertEqual(supply["cost"], 6500)
        self.assertEqual(self.plan(start=23, hours=2).status_code, 422)
