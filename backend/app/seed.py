"""Fill the local SQLite database with ~12 weeks of realistic dummy data.

Run from backend/:  uv run python -m app.seed

It WIPES the database first, so it refuses to run against anything but
SQLite (i.e. never against Neon).
"""

import random
from datetime import UTC, date, datetime, time, timedelta

from sqlmodel import Session, SQLModel, func, select

from app import models  # noqa: F401  (registers tables before drop/create)
from app.db import DATABASE_URL, engine
from app.models import (
    BodyMeasurement,
    BodySite,
    BodyWeight,
    Exercise,
    ExerciseKind,
    Routine,
    RoutineExercise,
    UserSettings,
    Workout,
    WorkoutSet,
)
from app.units import WeightUnit

WEEKS = 12
SKIPPED_WEEKS = {7}  # a week off (holiday)
DELOAD_WEEKS = {10}  # lighter week: ~90% weight, one fewer set
MISSED_SESSIONS = {(4, "Legs")}  # a single missed day

# name, kind, muscle group, equipment
EXERCISES = [
    ("Bench Press", ExerciseKind.STRENGTH, "chest", "barbell"),
    ("Overhead Press", ExerciseKind.STRENGTH, "shoulders", "barbell"),
    ("Incline Dumbbell Press", ExerciseKind.STRENGTH, "chest", "dumbbell"),
    ("Lateral Raise", ExerciseKind.STRENGTH, "shoulders", "dumbbell"),
    ("Tricep Pushdown", ExerciseKind.STRENGTH, "triceps", "cable"),
    ("Deadlift", ExerciseKind.STRENGTH, "back", "barbell"),
    ("Barbell Row", ExerciseKind.STRENGTH, "back", "barbell"),
    ("Pull-up", ExerciseKind.STRENGTH, "back", "bodyweight"),
    ("Lat Pulldown", ExerciseKind.STRENGTH, "back", "cable"),
    ("Bicep Curl", ExerciseKind.STRENGTH, "biceps", "dumbbell"),
    ("Back Squat", ExerciseKind.STRENGTH, "quads", "barbell"),
    ("Romanian Deadlift", ExerciseKind.STRENGTH, "hamstrings", "barbell"),
    ("Leg Press", ExerciseKind.STRENGTH, "quads", "machine"),
    ("Calf Raise", ExerciseKind.STRENGTH, "calves", "machine"),
    ("Treadmill Run", ExerciseKind.CARDIO, "cardio", "treadmill"),
    ("Rowing", ExerciseKind.CARDIO, "cardio", "rower"),
]

# Per routine: (exercise, sets, reps, start kg, kg added per week, rest s).
# Big lifts progress faster than isolation work; None = bodyweight.
# The first lift of each routine gets warm-up sets.
ROUTINES = {
    "Push": [
        ("Bench Press", 4, 6, 60.0, 1.25, 180),
        ("Overhead Press", 3, 8, 35.0, 0.625, 120),
        ("Incline Dumbbell Press", 3, 10, 20.0, 0.5, 90),
        ("Lateral Raise", 3, 12, 8.0, 0.25, 60),
        ("Tricep Pushdown", 3, 12, 25.0, 0.5, 60),
    ],
    "Pull": [
        ("Deadlift", 3, 5, 100.0, 2.5, 180),
        ("Barbell Row", 4, 8, 50.0, 1.25, 120),
        ("Pull-up", 3, 6, None, 0, 120),
        ("Lat Pulldown", 3, 10, 45.0, 0.625, 90),
        ("Bicep Curl", 3, 12, 12.0, 0.25, 60),
    ],
    "Legs": [
        ("Back Squat", 4, 6, 80.0, 2.5, 180),
        ("Romanian Deadlift", 3, 8, 70.0, 1.25, 120),
        ("Leg Press", 3, 10, 140.0, 2.5, 90),
        ("Calf Raise", 4, 12, 60.0, 1.25, 60),
    ],
}
# Optional cardio finisher: (exercise, minutes, metres) per routine.
CARDIO = {"Pull": ("Rowing", 10, 2200), "Legs": ("Treadmill Run", 20, 3200)}
DAYS = {"Push": 0, "Pull": 2, "Legs": 4}  # Mon, Wed, Fri

# Body tracking: weekly weigh-in, and circumferences every 4 weeks.
START_WEIGHT_KG = 75.0
WEIGHT_GAIN_PER_WEEK_KG = 0.2
# site: (start cm, cm gained per week)
BODY_SITES = {
    BodySite.CHEST: (98.0, 0.15),
    BodySite.WAIST: (82.0, 0.03),
    BodySite.LEFT_ARM: (34.0, 0.07),
    BodySite.RIGHT_ARM: (34.5, 0.07),
    BodySite.LEFT_QUAD: (56.0, 0.13),
    BodySite.RIGHT_QUAD: (56.5, 0.13),
    BodySite.LEFT_CALF: (37.0, 0.04),
    BodySite.RIGHT_CALF: (37.0, 0.04),
}


def round_to(value: float, step: float) -> float:
    """Round to what you can actually load: 2.5 kg plates, 1 kg dumbbells..."""
    return round(value / step) * step


def seed() -> None:
    if not DATABASE_URL.startswith("sqlite"):
        raise SystemExit(f"Refusing to wipe a non-SQLite database: {DATABASE_URL}")

    rng = random.Random(42)  # fixed seed: same data on every run
    SQLModel.metadata.drop_all(engine)
    SQLModel.metadata.create_all(engine)

    with Session(engine) as session:
        session.add(UserSettings(preferred_unit=WeightUnit.KG))

        exercises = {
            name: Exercise(name=name, kind=kind, muscle_group=group, equipment=equip)
            for name, kind, group, equip in EXERCISES
        }
        session.add_all(exercises.values())

        routines = {}
        for routine_name, plan in ROUTINES.items():
            routine = Routine(name=routine_name)
            for position, (name, sets, reps, start_kg, _, rest) in enumerate(
                plan, start=1
            ):
                routine.exercises.append(
                    RoutineExercise(
                        exercise=exercises[name],
                        position=position,
                        target_sets=sets,
                        target_reps=reps,
                        target_weight_kg=start_kg,
                        rest_seconds=rest,
                    )
                )
            if routine_name in CARDIO:
                name, minutes, metres = CARDIO[routine_name]
                routine.exercises.append(
                    RoutineExercise(
                        exercise=exercises[name],
                        position=len(plan) + 1,
                        target_duration_s=minutes * 60,
                        target_distance_m=metres,
                    )
                )
            routines[routine_name] = routine
        session.add_all(routines.values())

        # Week 1 starts on the Monday 11 weeks before this week's Monday.
        today = date.today()
        first_monday = today - timedelta(days=today.weekday(), weeks=WEEKS - 1)
        progress = 0  # weeks of actual progression so far

        for week in range(1, WEEKS + 1):
            if week in SKIPPED_WEEKS:
                continue  # came back at the same weights: no progress added
            deload = week in DELOAD_WEEKS
            for routine_name, plan in ROUTINES.items():
                day = first_monday + timedelta(weeks=week - 1, days=DAYS[routine_name])
                if (week, routine_name) in MISSED_SESSIONS or day > today:
                    continue
                start = datetime.combine(day, time(18, rng.randint(0, 40)), tzinfo=UTC)
                workout = Workout(
                    started_at=start,
                    routine=routines[routine_name],
                    notes="Deload week" if deload else None,
                )
                minutes = 0
                for i, (name, sets, reps, start_kg, per_week, rest) in enumerate(plan):
                    exercise = exercises[name]
                    rows = []  # this exercise's sets, numbered below
                    step = 2.5 if start_kg and start_kg >= 40 else 1.0
                    weight = None
                    if start_kg is not None:
                        weight = round_to(start_kg + per_week * progress, step)
                        if deload:
                            weight = round_to(weight * 0.9, step)
                    if i == 0:  # warm-ups on the main lift
                        rows.append(
                            {
                                "is_warmup": True,
                                "weight_kg": round_to(weight * 0.5, 2.5),
                                "reps": 10,
                            }
                        )
                        rows.append(
                            {
                                "is_warmup": True,
                                "weight_kg": round_to(weight * 0.75, 2.5),
                                "reps": 5,
                            }
                        )
                    working_sets = sets - 1 if deload else sets
                    for s in range(working_sets):
                        set_reps = reps + (progress // 3 if weight is None else 0)
                        # Occasionally fall a rep or two short on the last set.
                        if s == working_sets - 1 and not deload and rng.random() < 0.25:
                            set_reps -= rng.randint(1, 2)
                        rows.append(
                            {
                                "weight_kg": weight,
                                "reps": set_reps,
                                "rest_seconds": rest + rng.choice([-15, 0, 0, 15, 30]),
                            }
                        )
                    for set_number, fields in enumerate(rows, start=1):
                        workout.sets.append(
                            WorkoutSet(
                                exercise=exercise, set_number=set_number, **fields
                            )
                        )
                    minutes += working_sets * (rest // 60 + 1) + 3

                if routine_name in CARDIO and rng.random() < 0.5:
                    name, target_min, target_m = CARDIO[routine_name]
                    duration = target_min * 60 + rng.randint(-60, 120)
                    # Getting slightly faster over the weeks.
                    distance = round(
                        target_m * (1 + 0.01 * progress) * duration / (target_min * 60)
                    )
                    workout.sets.append(
                        WorkoutSet(
                            exercise=exercises[name],
                            set_number=1,
                            duration_s=duration,
                            distance_m=distance,
                        )
                    )
                    minutes += duration // 60

                # Space the sets out over the session, as if ticked as you went.
                for i, s in enumerate(workout.sets, start=1):
                    s.logged_at = start + timedelta(
                        minutes=minutes * i / len(workout.sets)
                    )
                workout.ended_at = start + timedelta(minutes=minutes + 2)
                session.add(workout)
            if not deload:
                progress += 1

        add_body_data(session, first_monday)
        session.commit()
        print_summary(session)


def add_body_data(session: Session, first_monday: date) -> None:
    rng = random.Random(7)  # own generator, so workout data is unaffected
    for week in range(WEEKS):
        day = first_monday + timedelta(weeks=week)
        # Day-to-day noise (water, food) is bigger than the weekly trend.
        weight = START_WEIGHT_KG + WEIGHT_GAIN_PER_WEEK_KG * week + rng.gauss(0, 0.4)
        session.add(BodyWeight(measured_on=day, weight_kg=round(weight, 1)))

        if week % 4 == 0 or week == WEEKS - 1:
            for site, (start_cm, per_week) in BODY_SITES.items():
                cm = start_cm + per_week * week + rng.gauss(0, 0.2)
                session.add(
                    BodyMeasurement(
                        measured_on=day, site=site, circumference_cm=round(cm, 1)
                    )
                )


def print_summary(session: Session) -> None:
    for table in (
        UserSettings,
        Exercise,
        Routine,
        RoutineExercise,
        Workout,
        WorkoutSet,
        BodyWeight,
        BodyMeasurement,
    ):
        count = session.exec(select(func.count()).select_from(table)).one()
        print(f"{table.__tablename__:<16} {count}")


if __name__ == "__main__":
    seed()
