from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Query
from sqlmodel import col, func, select

from app.db import SessionDep
from app.models import Exercise, WorkoutSet
from app.progress import Range, exercise_progress, recent_prs, weekly_totals
from app.routers.common import get_or_404
from app.schemas import ExerciseProgress, PersonalRecord, TrainedExercise, WeekTotal

router = APIRouter(prefix="/progress", tags=["progress"])

# Called "range" in the URL. The underscore avoids hiding Python's own range().
RangeParam = Annotated[Range, Query(alias="range")]


@router.get("/exercises")
def list_trained_exercises(session: SessionDep) -> list[TrainedExercise]:
    """Exercises with something to chart, most trained first."""
    workout_count = func.count(func.distinct(WorkoutSet.workout_id))
    rows = session.exec(
        select(Exercise, workout_count)
        .join(WorkoutSet)
        .where(col(WorkoutSet.is_warmup).is_(False))
        .group_by(Exercise.id)
        .order_by(workout_count.desc(), func.count().desc(), Exercise.name)
    )
    return [
        TrainedExercise(**e.model_dump(warnings=False), workout_count=n)
        for e, n in rows
    ]


@router.get("/exercises/{exercise_id}")
def read_exercise_progress(
    exercise_id: int, session: SessionDep, range_: RangeParam = Range.TWELVE_WEEKS
) -> ExerciseProgress:
    return exercise_progress(
        session, get_or_404(session, Exercise, exercise_id), range_
    )


@router.get("/weekly")
def read_weekly_totals(
    session: SessionDep, range_: RangeParam = Range.TWELVE_WEEKS
) -> list[WeekTotal]:
    return weekly_totals(session, range_, today=datetime.now(UTC).date())


@router.get("/prs")
def read_recent_prs(
    session: SessionDep, limit: Annotated[int, Query(ge=1, le=100)] = 10
) -> list[PersonalRecord]:
    return recent_prs(session, limit)
