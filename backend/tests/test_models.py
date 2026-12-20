from datetime import date

from sqlmodel import select

from app.models import (
    BodyMeasurement,
    BodySite,
    BodyWeight,
    Exercise,
    ExerciseKind,
    Routine,
    RoutineExercise,
    Workout,
    WorkoutSet,
)


def test_routine_exercises_are_ordered_by_position(session):
    bench = Exercise(name="Bench Press", muscle_group="chest")
    run = Exercise(name="Treadmill Run", kind=ExerciseKind.CARDIO)
    routine = Routine(name="Push")
    # Added out of order on purpose.
    routine.exercises = [
        RoutineExercise(exercise=run, position=2, target_duration_s=600),
        RoutineExercise(exercise=bench, position=1, target_sets=3, target_reps=8),
    ]
    session.add(routine)
    session.commit()
    session.expire_all()  # force a fresh load from the database

    loaded = session.exec(select(Routine)).one()
    assert [re.exercise.name for re in loaded.exercises] == [
        "Bench Press",
        "Treadmill Run",
    ]
    assert loaded.created_at is not None


def test_workout_sets_and_cascade_delete(session):
    bench = Exercise(name="Bench Press")
    workout = Workout(
        sets=[
            WorkoutSet(
                exercise=bench, set_number=1, is_warmup=True, weight_kg=40, reps=10
            ),
            WorkoutSet(exercise=bench, set_number=2, weight_kg=60, reps=8),
        ]
    )
    session.add(workout)
    session.commit()

    assert [s.weight_kg for s in workout.sets] == [40, 60]
    assert workout.sets[0].workout is workout

    session.delete(workout)
    session.commit()
    assert session.exec(select(WorkoutSet)).all() == []


def test_body_weight_defaults_to_today(session):
    session.add(BodyWeight(weight_kg=75.2))
    session.commit()

    entry = session.exec(select(BodyWeight)).one()
    assert entry.measured_on == date.today()
    assert entry.weight_kg == 75.2


def test_measurements_can_be_charted_per_site(session):
    session.add_all(
        [
            BodyMeasurement(
                site=BodySite.CHEST,
                circumference_cm=99,
                measured_on=date(2026, 2, 1),
            ),
            BodyMeasurement(
                site=BodySite.CHEST,
                circumference_cm=98,
                measured_on=date(2026, 1, 1),
            ),
            BodyMeasurement(
                site=BodySite.LEFT_ARM,
                circumference_cm=34,
                measured_on=date(2026, 1, 1),
            ),
        ]
    )
    session.commit()

    chest = session.exec(
        select(BodyMeasurement)
        .where(BodyMeasurement.site == BodySite.CHEST)
        .order_by(BodyMeasurement.measured_on)
    ).all()
    assert [m.circumference_cm for m in chest] == [98, 99]
