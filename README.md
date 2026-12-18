# Gym Tracker

A personal gym tracker for logging workouts, reusing routines and charting progress over time.

## Stack

- **Backend:** Python 3.14, [FastAPI](https://fastapi.tiangolo.com/) and [SQLModel](https://sqlmodel.tiangolo.com/), managed with [uv](https://docs.astral.sh/uv/)
- **Database:** SQLite locally, Neon Postgres in production (set `DATABASE_URL`)
- **Frontend:** React + TypeScript + Vite, made installable on a phone as a PWA (coming later)
- **Charts:** Recharts (coming later)
- **Hosting:** Vercel (frontend) and Render (backend), all on free tiers

## Running locally

You need [uv](https://docs.astral.sh/uv/) and Node.js. Run the backend and frontend in two terminals.

### Backend (http://localhost:8000)

```bash
cd backend
uv run uvicorn app.main:app --reload
```

uv installs Python 3.14 and the dependencies on first run. Interactive API docs are at http://localhost:8000/docs.

Fill the local database with ~12 weeks of dummy workouts (this wipes `gym.db` first, and refuses to run on anything but SQLite):

```bash
cd backend
uv run python -m app.seed
```

Run the tests and linter:

```bash
cd backend
uv run pytest
uv run ruff check .
```

### Frontend (http://localhost:5173)

```bash
cd frontend
npm install
npm run dev
```

The page calls the backend's `/health` endpoint and shows whether it is reachable.

## Project layout

```
backend/
  app/main.py      FastAPI app, CORS and routes
  app/db.py        Database engine and session (reads DATABASE_URL)
  app/models.py    Database tables
  app/units.py     kg/lb conversion (weights are stored in kg)
  app/seed.py      Dummy data for local development
  tests/           pytest tests
frontend/
  src/App.tsx      Main React component
```
