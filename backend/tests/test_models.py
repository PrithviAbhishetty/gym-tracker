import pytest
from sqlmodel import Session, SQLModel, create_engine, select

from app.models import (
    Exercise,
    ExerciseKind,
    Routine,
    RoutineExercise,
    Workout,
    WorkoutSet,
)


@pytest.fixture
def session():
    # A fresh in-memory database per test, so tests never touch gym.db.
    engine = create_engine("sqlite://")
    SQLModel.metadata.create_all(engine)
    with Session(engine) as session:
        yield session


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
