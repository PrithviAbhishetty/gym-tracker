from datetime import UTC, date, datetime, timedelta

import pytest

from app.models import BodyWeight, Workout, WorkoutSet
from app.progress import (
    Range,
    body_weight_on,
    estimate_1rm,
    find_prs,
    week_start,
    weekly_totals,
)


def lift(exercise_id, weight_kg, reps, **extra):
    return WorkoutSet(
        exercise_id=exercise_id, set_number=1, weight_kg=weight_kg, reps=reps, **extra
    )


def add_workout(session, when, *sets):
    session.add(Workout(started_at=when, sets=list(sets)))
    session.commit()


def days_ago(n):
    return datetime.now(UTC) - timedelta(days=n)


# --- Pure maths ---


def test_epley():
    assert estimate_1rm(60, 10) == pytest.approx(80)
    assert estimate_1rm(100, 1) == 100
    assert estimate_1rm(100, 12) == pytest.approx(140)


@pytest.mark.parametrize(("weight", "reps"), [(100, 13), (None, 8), (0, 8), (50, None)])
def test_no_estimate_without_a_usable_set(weight, reps):
    assert estimate_1rm(weight, reps) is None


def test_prs_must_beat_everything_before():
    values = [80, 82, 82, None, 81, 85]
    assert find_prs(values) == [False, True, False, False, False, True]


def test_body_weight_is_the_latest_on_or_before_the_day():
    entries = [
        BodyWeight(measured_on=date(2026, 1, 1), weight_kg=75),
        BodyWeight(measured_on=date(2026, 1, 8), weight_kg=76),
    ]
    assert body_weight_on(date(2025, 12, 31), entries) is None
    assert body_weight_on(date(2026, 1, 7), entries) == 75
    assert body_weight_on(date(2026, 1, 8), entries) == 76


def test_weeks_start_on_monday():
    assert week_start(date(2026, 1, 4)) == date(2025, 12, 29)  # a Sunday
    assert week_start(date(2026, 1, 5)) == date(2026, 1, 5)  # a Monday


# --- Routes ---


def test_exercise_progress(client, session, bench):
    session.add(BodyWeight(measured_on=days_ago(60).date(), weight_kg=80))
    add_workout(session, days_ago(50), lift(bench, 60, 10))  # e1RM 80
    add_workout(
        session,
        days_ago(20),
        lift(bench, 100, 5, is_warmup=True),  # must not count
        lift(bench, 66, 10),  # e1RM 88
        lift(bench, 70, 5),  # the top set, but e1RM is only 81.7
    )
    add_workout(session, days_ago(10), lift(bench, 63, 10))  # e1RM 84

    data = client.get(f"/api/progress/exercises/{bench}?range=all").json()
    points = data["points"]
    assert [p["e1rm_kg"] for p in points] == pytest.approx([80, 88, 84])
    assert [p["is_pr"] for p in points] == [False, True, False]
    assert (points[1]["top_weight_kg"], points[1]["top_reps"]) == (70, 5)
    assert points[1]["volume_kg"] == 66 * 10 + 70 * 5
    assert points[1]["relative_strength"] == pytest.approx(1.1)
    assert data["summary"] == pytest.approx(
        {
            "current_e1rm_kg": 84,
            "change_kg": 4,
            "change_percent": 5,
            "best_e1rm_kg": 88,
        }
    )


def test_range_cuts_points_but_prs_use_the_whole_history(client, session, bench):
    add_workout(session, days_ago(60), lift(bench, 90, 10))
    add_workout(session, days_ago(20), lift(bench, 60, 10))
    add_workout(session, days_ago(10), lift(bench, 66, 10))

    data = client.get(f"/api/progress/exercises/{bench}?range=4w").json()
    assert [p["is_pr"] for p in data["points"]] == [False, False]
    assert data["summary"]["change_kg"] == pytest.approx(8)
    assert data["summary"]["best_e1rm_kg"] == pytest.approx(120)


def test_cardio_progress(client, session, run):
    first = WorkoutSet(exercise_id=run, set_number=1, distance_m=3000, duration_s=900)
    # No time recorded, so it adds distance but can't affect the pace.
    second = WorkoutSet(exercise_id=run, set_number=2, distance_m=500)
    add_workout(session, days_ago(1), first, second)

    data = client.get(f"/api/progress/exercises/{run}").json()
    [point] = data["points"]
    assert (point["distance_m"], point["duration_s"]) == (3500, 900)
    assert point["pace_s_per_km"] == 300
    assert data["summary"] is None


def test_weekly_totals_include_empty_weeks(session, bench):
    monday = datetime(2026, 1, 5, 18, tzinfo=UTC)
    add_workout(session, monday, lift(bench, 60, 10))
    add_workout(session, monday + timedelta(days=6), lift(bench, 50, 10))  # Sunday
    add_workout(session, monday + timedelta(days=14), lift(bench, 70, 10))

    def totals(range_, today):
        weeks = weekly_totals(session, range_, today)
        return [(w.week_start.day, w.workouts, w.sets, w.volume_kg) for w in weeks]

    expected = [(5, 2, 2, 1100), (12, 0, 0, 0), (19, 1, 1, 700)]
    assert totals(Range.ALL, date(2026, 1, 21)) == expected
    # Four weeks ending 2 Feb start on 12 Jan, so the first week drops out.
    assert totals(Range.FOUR_WEEKS, date(2026, 2, 2))[0] == (19, 1, 1, 700)


def test_recent_prs_are_newest_first(client, session, bench):
    for days, weight in ((30, 60), (20, 62), (10, 61), (5, 65)):
        add_workout(session, days_ago(days), lift(bench, weight, 8))
    prs = client.get("/api/progress/prs").json()
    assert [(p["exercise"]["name"], p["weight_kg"]) for p in prs] == [
        ("Bench Press", 65),
        ("Bench Press", 62),
    ]
    assert len(client.get("/api/progress/prs?limit=1").json()) == 1


def test_trained_exercises_are_ordered_by_workouts(client, session, bench, run):
    add_workout(session, days_ago(2), lift(bench, 60, 8))
    cardio = WorkoutSet(exercise_id=run, set_number=1, duration_s=600)
    add_workout(session, days_ago(1), lift(bench, 60, 8), cardio)
    trained = client.get("/api/progress/exercises").json()
    assert [(e["name"], e["workout_count"]) for e in trained] == [
        ("Bench Press", 2),
        ("Treadmill Run", 1),
    ]


def test_no_data_yet(client, bench):
    data = client.get(f"/api/progress/exercises/{bench}").json()
    assert (data["points"], data["summary"]) == ([], None)
    assert client.get("/api/progress/weekly").json() == []
    assert client.get("/api/progress/prs").json() == []
    assert client.get("/api/progress/exercises/99").status_code == 404
    bad_range = client.get("/api/progress/weekly?range=1y")
    assert bad_range.status_code == 422
