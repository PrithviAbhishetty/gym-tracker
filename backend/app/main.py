from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.db import create_db_and_tables
from app.routers import body, exercises, progress, routines, sets, settings, workouts


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Runs once when the server starts, before it accepts requests.
    create_db_and_tables()
    yield


app = FastAPI(title="Gym Tracker API", lifespan=lifespan)

# Allow the Vite dev server to call this API from the browser.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


for module in (settings, exercises, routines, workouts, sets, body, progress):
    app.include_router(module.router, prefix="/api")


@app.get("/health")
def health() -> dict[str, str]:
    # Deliberately does NOT touch the database: UptimeRobot pings this
    # endpoint to keep the Render server awake, and we want Neon Postgres
    # to be allowed to scale to zero (sleep) between real requests.
    return {"status": "ok"}
