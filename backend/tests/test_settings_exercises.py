import pytest
from sqlalchemy import inspect, text
from sqlmodel import Session, SQLModel, create_engine, select

from app.db import add_missing_columns
from app.library import load_library, sync_library
from app.models import Exercise, ExerciseKind
from tests.conftest import add_exercise


def test_settings_have_defaults_and_change_one_at_a_time(client):
    def settings():
        data = client.get("/api/settings").json()
        return data["preferred_unit"], data["default_rest_seconds"]

    assert settings() == ("kg", 120)
    client.patch("/api/settings", json={"preferred_unit": "lb"})
    assert settings() == ("lb", 120)
    client.patch("/api/settings", json={"default_rest_seconds": 90})
    assert settings() == ("lb", 90)


def test_bad_default_rest_is_rejected(client):
    for seconds in (-15, 901, None):
        body = {"default_rest_seconds": seconds}
        assert client.patch("/api/settings", json=body).status_code == 422


def test_old_database_gets_the_new_settings_column():
    engine = create_engine("sqlite://")
    with engine.begin() as connection:
        connection.execute(
            text("CREATE TABLE usersettings (id INTEGER, preferred_unit TEXT)")
        )
        connection.execute(text("INSERT INTO usersettings VALUES (1, 'LB')"))

    add_missing_columns(engine)
    add_missing_columns(engine)  # running it again must be harmless

    with engine.connect() as connection:
        row = connection.execute(text("SELECT * FROM usersettings")).one()
    assert tuple(row) == (1, "LB", 120)
    assert len(inspect(engine).get_columns("usersettings")) == 3


def test_old_sets_get_a_logged_at_column_left_empty():
    engine = create_engine("sqlite://")
    with engine.begin() as connection:
        connection.execute(text("CREATE TABLE workoutset (id INTEGER, reps INTEGER)"))
        connection.execute(text("INSERT INTO workoutset VALUES (1, 8)"))
    add_missing_columns(engine)
    with engine.connect() as connection:
        row = connection.execute(text("SELECT * FROM workoutset")).one()
    assert tuple(row) == (1, 8, None)


def test_unknown_unit_is_rejected(client):
    response = client.patch("/api/settings", json={"preferred_unit": "stone"})
    assert response.status_code == 422


def test_create_and_list_exercises(client):
    created = client.post("/api/exercises", json={"name": " Rowing ", "kind": "cardio"})
    assert created.status_code == 201
    assert created.json()["name"] == "Rowing"
    assert client.get("/api/exercises").json() == [created.json()]


def test_exercise_names_are_unique_ignoring_case(client, bench):
    response = client.post("/api/exercises", json={"name": "bench press"})
    assert response.status_code == 409


def test_bad_exercises_are_rejected(client):
    assert client.post("/api/exercises", json={"name": "  "}).status_code == 422
    bad_kind = {"name": "Yoga", "kind": "stretching"}
    assert client.post("/api/exercises", json=bad_kind).status_code == 422


# --- The exercise library ---


def test_library_file_is_valid():
    # Every muscle, piece of equipment and variation link must be real.
    entries = load_library()
    assert len(entries) >= 70
    assert len({e.name.lower() for e in entries}) == len(entries)


@pytest.fixture
def library(session):
    sync_library(session)


def test_sync_keeps_existing_exercises_and_custom_ones(session, bench):
    custom = add_exercise(session, "My Weird Press", ExerciseKind.STRENGTH)
    sync_library(session)
    sync_library(session)  # running twice changes nothing
    exercise = session.get(Exercise, bench)
    assert exercise.name == "Bench Press"  # same row, same id
    assert exercise.is_custom is False
    assert "chest" in exercise.primary_muscles
    mine = session.get(Exercise, custom)
    assert mine.is_custom is True and mine.how_to is None
    names = [e.name for e in session.exec(select(Exercise)).all()]
    assert len(names) == len(set(names)) == len(load_library()) + 1


def test_filter_by_muscle_puts_main_movers_first(client, library):
    found = client.get("/api/exercises", params={"muscle": "triceps"}).json()
    names = [e["name"] for e in found]
    assert "Tricep Pushdown" in names and "Bench Press" in names
    # Pushdown mainly works triceps; bench press only helps.
    assert names.index("Tricep Pushdown") < names.index("Bench Press")
    primary = client.get(
        "/api/exercises", params={"muscle": "triceps", "role": "primary"}
    ).json()
    assert "Bench Press" not in [e["name"] for e in primary]


def test_filter_by_equipment_difficulty_and_name(client, library):
    params = {"equipment": ["cable", "machine"], "difficulty": "beginner"}
    found = client.get("/api/exercises", params=params).json()
    assert found
    for e in found:
        assert set(e["equipment"]) & {"cable", "machine"}
        assert e["difficulty"] == "beginner"
    found = client.get("/api/exercises", params={"q": "curl"}).json()
    assert all("curl" in e["name"].lower() for e in found) and len(found) >= 5


def test_unknown_filter_value_is_rejected(client):
    assert client.get("/api/exercises", params={"muscle": "quad"}).status_code == 422


def test_detail_shows_guide_and_variations_both_ways(client, session, library):
    exercises = {e.name: e.id for e in session.exec(select(Exercise)).all()}
    bench = client.get(f"/api/exercises/{exercises['Bench Press']}").json()
    assert bench["how_to"] and bench["form_tips"] and bench["injury_risks"]
    assert bench["trained"] is False
    names = [v["exercise"]["name"] for v in bench["variations"]]
    assert "Close-Grip Bench Press" in names
    # The link is stored once, from Bench Press, but shows from both sides.
    close = client.get(f"/api/exercises/{exercises['Close-Grip Bench Press']}").json()
    back = [v for v in close["variations"] if v["exercise"]["name"] == "Bench Press"]
    assert back and "triceps" in back[0]["note"]


def test_detail_knows_when_you_have_trained_it(client, bench):
    workout = client.post("/api/workouts", json={"routine_id": None}).json()["workout"]
    client.post(
        f"/api/workouts/{workout['id']}/sets",
        json={"exercise_id": bench, "weight_kg": 60, "reps": 5},
    )
    assert client.get(f"/api/exercises/{bench}").json()["trained"] is True
    assert client.get("/api/exercises/9999").status_code == 404


def test_old_exercise_table_gets_guide_columns(tmp_path):
    engine = create_engine(f"sqlite:///{tmp_path}/old.db")
    with engine.begin() as connection:
        connection.execute(
            text(
                "CREATE TABLE exercise (id INTEGER PRIMARY KEY, name VARCHAR, kind VARCHAR, muscle_group VARCHAR, equipment VARCHAR)"
            )
        )
        connection.execute(
            text(
                "INSERT INTO exercise VALUES (1, 'Bench Press', 'STRENGTH', 'chest', 'barbell')"
            )
        )
    # What startup does: new tables, then new columns on old ones.
    SQLModel.metadata.create_all(engine)
    add_missing_columns(engine)
    with Session(engine) as session:
        exercise = session.get(Exercise, 1)
        assert exercise.primary_muscles == [] and exercise.is_custom is True
        sync_library(session)
        assert session.get(Exercise, 1).equipment == ["barbell", "bench"]
