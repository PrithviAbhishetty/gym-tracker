from sqlmodel import select

from app.models import RoutineExercise


def create(client, *exercise_ids):
    exercises = [{"exercise_id": i, "target_sets": 3} for i in exercise_ids]
    response = client.post(
        "/api/routines", json={"name": "Push", "exercises": exercises}
    )
    assert response.status_code == 201
    return response.json()


def exercise_names(routine):
    return [item["exercise"]["name"] for item in routine["exercises"]]


def test_create_keeps_exercise_order(client, bench, run):
    routine = create(client, run, bench)
    loaded = client.get(f"/api/routines/{routine['id']}").json()
    assert exercise_names(loaded) == ["Treadmill Run", "Bench Press"]


def test_put_replaces_the_exercise_list(client, session, bench, run):
    routine = create(client, run, bench)
    url = f"/api/routines/{routine['id']}"
    body = {"name": "Push B", "exercises": [{"exercise_id": bench}]}
    updated = client.put(url, json=body).json()
    assert updated["name"] == "Push B"
    assert exercise_names(updated) == ["Bench Press"]
    assert len(session.exec(select(RoutineExercise)).all()) == 1  # no leftovers


def test_unknown_exercise_is_rejected(client):
    body = {"name": "Push", "exercises": [{"exercise_id": 99}]}
    assert client.post("/api/routines", json=body).status_code == 404
    assert client.get("/api/routines").json() == []


def test_deleting_a_routine_keeps_its_workouts(client, bench):
    routine = create(client, bench)
    started = client.post("/api/workouts", json={"routine_id": routine["id"]}).json()
    assert started["workout"]["routine_name"] == "Push"

    assert client.delete(f"/api/routines/{routine['id']}").status_code == 204
    assert client.get(f"/api/routines/{routine['id']}").status_code == 404
    workout = client.get(f"/api/workouts/{started['workout']['id']}").json()
    assert workout["routine_name"] is None
