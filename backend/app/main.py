from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="Gym Tracker API")

# Allow the Vite dev server to call this API from the browser.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, str]:
    # Deliberately does NOT touch the database: UptimeRobot pings this
    # endpoint to keep the Render server awake, and we want Neon Postgres
    # to be allowed to scale to zero (sleep) between real requests.
    return {"status": "ok"}
