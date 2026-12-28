# GymBuddy

A personal gym tracker for logging workouts, reusing routines and charting progress over time.

## Stack

- **Backend:** Python 3.14, [FastAPI](https://fastapi.tiangolo.com/) and [SQLModel](https://sqlmodel.tiangolo.com/), managed with [uv](https://docs.astral.sh/uv/)
- **Database:** SQLite locally, Neon Postgres in production (set `DATABASE_URL`)
- **Frontend:** React + TypeScript + Vite, made installable on a phone as a PWA (coming later)
- **Charts:** Recharts
- **Hosting:** Vercel (frontend) and Render (backend), all on free tiers

## Screenshots

| Log a workout | Track progress | Track your body |
| --- | --- | --- |
| ![Logging sets](docs/screenshots/workout.png) | ![Progress charts](docs/screenshots/progress.png) | ![Body weight and measurements](docs/screenshots/body.png) |

On a laptop the tabs move to a sidebar, and pages use the extra room: exercises
in two columns with the timers beside them, and History and Routines show the
list next to whatever you pick.

<img src="docs/screenshots/laptop-workout.png" alt="Logging a workout on a laptop" width="640">
<img src="docs/screenshots/laptop-history.png" alt="History list beside a workout on a laptop" width="640">

The Exercises tab is a guide to about 80 common exercises: what they work,
what you need, how to do them, and links between variations. Filter by muscle,
equipment or difficulty.

<img src="docs/screenshots/laptop-exercises.png" alt="The exercise guide on a laptop" width="640">

There's a light theme too:

<img src="docs/screenshots/home-light.png" alt="Home in light mode" width="300"> <img src="docs/screenshots/workout-light.png" alt="Logging sets in light mode" width="300">

These show the dummy data from the seed script.

The logo is in [docs/brand](docs/brand): the vector paths, and the script that
makes the favicon and app icons from them. The UI font is
[Geist](https://vercel.com/font), bundled with the app.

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

Vite forwards `/api` requests to the backend on port 8000. Set `API_TARGET` to use a different address.

## Project layout

```
backend/
  app/main.py      FastAPI app, CORS and /health
  app/routers/     API endpoints, one file per resource
  app/schemas.py   Shapes of API requests and responses
  app/planning.py  Prefills a workout from last time
  app/data/exercises.json  The exercise guide. Edit it and restart the server
                   to update it; your history is kept (matched by name)
  app/library.py   Loads that file into the database at startup
  app/progress.py  The maths behind the charts: estimated 1RM, PRs, weekly totals
  app/db.py        Database engine and session (reads DATABASE_URL)
  app/models.py    Database tables
  app/units.py     kg/lb conversion (weights are stored in kg)
  app/seed.py      Dummy data for local development
  tests/           pytest tests
frontend/
  src/App.tsx      Page routes and navigation
  src/api.ts       Typed client for the backend
  src/useScreen.ts  Phone or laptop, for pages that differ between them
  src/theme.ts     Light and dark mode
  src/draft.ts     The workout in progress, kept in localStorage
  src/pages/       One component per page
  src/components/  Shared pieces: set rows, steppers, rest timer, charts
```
