from datetime import UTC, datetime

import pytest

from app.models import Routine, RoutineExercise, Workout, WorkoutSet


@pytest.fixture
def push(session, bench) -> int:
    target = RoutineExercise(
        exercise_id=bench,
        position=1,
        target_sets=3,
        target_reps=8,
        target_weight_kg=50,
        rest_seconds=120,
    )
    routine = Routine(name="Push", exercises=[target])
    session.add(routine)
    session.commit()
    return routine.id


def add_workout(session, day, sets):
    workout = Workout(started_at=datetime(2026, 1, day, tzinfo=UTC))
    workout.sets = [WorkoutSet(set_number=i, **s) for i, s in enumerate(sets, start=1)]
    session.add(workout)
    session.commit()


def start(client, routine_id=None):
    response = client.post("/api/workouts", json={"routine_id": routine_id})
    assert response.status_code == 201
    return response.json()


def planned(started):
    return [(s["weight_kg"], s["reps"]) for s in started["plan"][0]["sets"]]


# --- The plan: prefilled from last time ---


def test_plan_uses_routine_targets_the_first_time(client, push):
    started = start(client, push)
    assert planned(started) == [(50, 8)] * 3
    assert started["plan"][0]["rest_seconds"] == 120


def test_plan_uses_the_most_recent_working_sets(client, session, push, bench):
    # Saved newest first, to prove it goes by date and not by id.
    add_workout(
        session,
        8,
        [
            {"exercise_id": bench, "weight_kg": 30, "reps": 10, "is_warmup": True},
            {"exercise_id": bench, "weight_kg": 60, "reps": 8},
            {"exercise_id": bench, "weight_kg": 60, "reps": 6},
        ],
    )
    add_workout(session, 1, [{"exercise_id": bench, "weight_kg": 55, "reps": 8}])
    # No warm-up, and the third set repeats the second.
    assert planned(start(client, push)) == [(60, 8), (60, 6), (60, 6)]


def test_plan_skips_workouts_with_only_warmups(client, session, push, bench):
    add_workout(session, 1, [{"exercise_id": bench, "weight_kg": 55, "reps": 8}])
    warmup = {"exercise_id": bench, "weight_kg": 20, "reps": 10, "is_warmup": True}
    add_workout(session, 2, [warmup])
    assert planned(start(client, push)) == [(55, 8)] * 3


# --- Workouts ---


def test_empty_workout_has_no_plan(client):
    started = start(client)
    assert started["plan"] == []
    assert started["workout"]["ended_at"] is None


def test_unknown_routine_creates_nothing(client):
    assert client.post("/api/workouts", json={"routine_id": 9}).status_code == 404
    assert client.get("/api/workouts").json() == []


def test_summary_ignores_warmups(client, session, bench):
    add_workout(
        session,
        1,
        [
            {"exercise_id": bench, "weight_kg": 40, "reps": 10, "is_warmup": True},
            {"exercise_id": bench, "weight_kg": 60, "reps": 8},
            {"exercise_id": bench, "reps": 8},  # no weight: counts as 0 volume
        ],
    )
    [summary] = client.get("/api/workouts").json()
    assert summary["set_count"] == 2
    assert summary["volume_kg"] == 480


def test_list_is_newest_first_and_limited(client, session):
    for day in (2, 3, 1):
        add_workout(session, day, [])
    dates = [w["started_at"][:10] for w in client.get("/api/workouts?limit=2").json()]
    assert dates == ["2026-01-03", "2026-01-02"]


def test_finish_workout_stores_utc(client):
    url = f"/api/workouts/{start(client)['workout']['id']}"
    # 18:30 in India is 13:00 UTC.
    client.patch(url, json={"ended_at": "2026-01-01T18:30:00+05:30"})
    client.patch(url, json={"notes": "Felt strong"})
    workout = client.get(url).json()
    assert workout["ended_at"] == "2026-01-01T13:00:00Z"
    assert workout["notes"] == "Felt strong"


def test_delete_workout(client, bench):
    url = f"/api/workouts/{start(client)['workout']['id']}"
    client.post(f"{url}/sets", json={"exercise_id": bench, "reps": 5})
    assert client.delete(url).status_code == 204
    assert client.get(url).status_code == 404


# --- Sets ---


def test_log_edit_and_delete_sets(client, bench, run):
    url = f"/api/workouts/{start(client)['workout']['id']}"
    body = {"exercise_id": bench, "weight_kg": 60, "reps": 8}
    first = client.post(f"{url}/sets", json=body).json()
    second = client.post(f"{url}/sets", json=body).json()
    cardio = client.post(
        f"{url}/sets", json={"exercise_id": run, "distance_m": 3000}
    ).json()
    assert [s["set_number"] for s in (first, second, cardio)] == [1, 2, 1]

    edited = client.patch(f"/api/sets/{first['id']}", json={"reps": 6}).json()
    assert (edited["reps"], edited["weight_kg"]) == (6, 60)  # weight untouched

    assert client.delete(f"/api/sets/{first['id']}").status_code == 204
    third = client.post(f"{url}/sets", json=body).json()
    assert third["set_number"] == 3

    groups = client.get(url).json()["exercises"]
    assert [(g["exercise"]["name"], len(g["sets"])) for g in groups] == [
        ("Bench Press", 2),
        ("Treadmill Run", 1),
    ]


def test_a_set_can_be_unticked_and_ticked_again(client, bench):
    url = f"/api/workouts/{start(client)['workout']['id']}"
    body = {"exercise_id": bench, "weight_kg": 60, "reps": 8}
    logged = client.post(f"{url}/sets", json=body).json()
    assert client.delete(f"/api/sets/{logged['id']}").status_code == 204
    assert client.get(url).json()["set_count"] == 0
    # A repeated delete says 404, which the app treats as already unticked.
    assert client.delete(f"/api/sets/{logged['id']}").status_code == 404

    client.post(f"{url}/sets", json=body)
    assert client.get(url).json()["set_count"] == 1


def test_set_rules_depend_on_exercise_kind(client, bench, run):
    url = f"/api/workouts/{start(client)['workout']['id']}/sets"
    strength = client.post(url, json={"exercise_id": bench, "weight_kg": 60})
    assert strength.status_code == 422
    cardio = client.post(url, json={"exercise_id": run, "reps": 10})
    assert cardio.status_code == 422


def test_cannot_edit_a_set_into_an_invalid_state(client, bench):
    url = f"/api/workouts/{start(client)['workout']['id']}"
    body = {"exercise_id": bench, "weight_kg": 60, "reps": 8}
    logged = client.post(f"{url}/sets", json=body).json()
    response = client.patch(f"/api/sets/{logged['id']}", json={"reps": None})
    assert response.status_code == 422


def test_unknown_ids_return_404(client, bench):
    assert client.get("/api/workouts/9").status_code == 404
    assert client.patch("/api/sets/9", json={"reps": 1}).status_code == 404
    body = {"exercise_id": bench, "reps": 1}
    assert client.post("/api/workouts/9/sets", json=body).status_code == 404
