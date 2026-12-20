"""Suggests what to lift today, based on what you did last time."""

from sqlmodel import Session, col, select

from app.models import Routine, RoutineExercise, Workout, WorkoutSet
from app.schemas import PlannedExercise, SetValues


def last_working_sets(session: Session, exercise_id: int) -> list[WorkoutSet]:
    """The non-warm-up sets from the most recent workout with this exercise."""
    is_working_set = (
        WorkoutSet.exercise_id == exercise_id,
        col(WorkoutSet.is_warmup).is_(False),
    )
    last_workout_id = session.exec(
        select(Workout.id)
        .join(WorkoutSet)
        .where(*is_working_set)
        .order_by(col(Workout.started_at).desc())
        .limit(1)
    ).first()
    if last_workout_id is None:
        return []
    return list(
        session.exec(
            select(WorkoutSet)
            .where(WorkoutSet.workout_id == last_workout_id, *is_working_set)
            .order_by(WorkoutSet.set_number)
        )
    )


def suggest_sets(target: RoutineExercise, last: list[WorkoutSet]) -> list[SetValues]:
    count = target.target_sets or len(last) or 1
    if not last:
        planned = SetValues(
            weight_kg=target.target_weight_kg,
            reps=target.target_reps,
            distance_m=target.target_distance_m,
            duration_s=target.target_duration_s,
        )
        return [planned] * count
    # Match set by set. If the routine now has more sets than last time,
    # repeat the final one.
    matched = [last[min(i, len(last) - 1)] for i in range(count)]
    return [SetValues.model_validate(s, from_attributes=True) for s in matched]


def plan_workout(session: Session, routine: Routine) -> list[PlannedExercise]:
    return [
        PlannedExercise(
            exercise=item.exercise.model_dump(),
            rest_seconds=item.rest_seconds,
            sets=suggest_sets(item, last_working_sets(session, item.exercise_id)),
        )
        for item in routine.exercises
    ]
