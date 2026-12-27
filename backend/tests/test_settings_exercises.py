from sqlalchemy import inspect, text
from sqlmodel import create_engine

from app.db import add_missing_columns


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
