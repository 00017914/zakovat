import os
import sys
from pathlib import Path

from fastapi import FastAPI

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
os.environ.setdefault("DATABASE_URL", "sqlite:////tmp/suvpilot.db")

from main import app as backend, init_db

# Mounted subapplications do not receive startup events.
init_db()
app = FastAPI()
app.mount("/api", backend)
