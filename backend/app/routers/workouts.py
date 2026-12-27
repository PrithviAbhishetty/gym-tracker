from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy.orm import selectinload
from sqlmodel import col, func, select

from app.db import SessionDep
from app.models import Exercise, Routine, Workout, WorkoutSet
from app.planning import plan_workout
from app.routers.common import get_or_404
from app.routers.sets import check_set
from app.schemas import (
    ExerciseSets,
    SetCreate,
    SetRead,
    StartedWorkout,
    WorkoutDetail,
    WorkoutStart,
    WorkoutSummary,
    WorkoutUpdate,
)

router = APIRouter(prefix="/workouts", tags=["workouts"])

# Phone and server clocks can disagree by a little.
CLOCK_SLACK = timedelta(minutes=1)


def to_summary(workout: Workout) -> WorkoutSummary:
    working_sets = [s for s in workout.sets if not s.is_warmup]
    return WorkoutSummary(
        id=workout.id,
        started_at=workout.started_at,
        ended_at=workout.ended_at,
        routine_name=workout.routine.name if workout.routine else None,
        set_count=len(working_sets),
        # Volume = weight x reps, the usual measure of total work done.
        volume_kg=sum((s.weight_kg or 0) * (s.reps or 0) for s in working_sets),
        last_set_at=max(
            (s.logged_at for s in workout.sets if s.logged_at), default=None
        ),
    )


def to_detail(workout: Workout) -> WorkoutDetail:
    # Dicts keep insertion order, so exercises stay in the order first logged.
    groups: dict[int, ExerciseSets] = {}
    for s in workout.sets:
        if s.exercise_id not in groups:
            groups[s.exercise_id] = ExerciseSets(
                exercise=s.exercise.model_dump(), sets=[]
            )
        groups[s.exercise_id].sets.append(
            SetRead.model_validate(s, from_attributes=True)
        )
    return WorkoutDetail(
        **to_summary(workout).model_dump(),
        notes=workout.notes,
        exercises=list(groups.values()),
    )


@router.post("", status_code=201)
def start_workout(data: WorkoutStart, session: SessionDep) -> StartedWorkout:
    plan = []
    if data.routine_id is not None:
        routine = get_or_404(session, Routine, data.routine_id)
        plan = plan_workout(session, routine)
    workout = Workout(routine_id=data.routine_id)
    session.add(workout)
    session.commit()
    return StartedWorkout(workout=to_detail(workout), plan=plan)


@router.get("")
def list_workouts(
    session: SessionDep, limit: Annotated[int, Query(ge=1, le=200)] = 20
) -> list[WorkoutSummary]:
    workouts = session.exec(
        select(Workout)
        .order_by(col(Workout.started_at).desc())
        .limit(limit)
        # Load all the sets in one extra query, instead of one per workout.
        .options(selectinload(Workout.sets), selectinload(Workout.routine))
    )
    return [to_summary(w) for w in workouts]


@router.get("/{workout_id}")
def read_workout(workout_id: int, session: SessionDep) -> WorkoutDetail:
    return to_detail(get_or_404(session, Workout, workout_id))


@router.patch("/{workout_id}")
def update_workout(
    workout_id: int, changes: WorkoutUpdate, session: SessionDep
) -> WorkoutDetail:
    workout = get_or_404(session, Workout, workout_id)
    # exclude_unset: only touch the fields the client actually sent.
    updates = changes.model_dump(exclude_unset=True)
    # Check the times as they'll be after the change, before changing anything.
    check_times(
        updates.get("started_at", workout.started_at),
        updates.get("ended_at", workout.ended_at),
    )
    workout.sqlmodel_update(updates)
    session.commit()
    return to_detail(workout)


def check_times(start: datetime, end: datetime | None) -> None:
    # SQLite gives back times without a timezone. They're UTC, so say so.
    start, end = (t and t.replace(tzinfo=t.tzinfo or UTC) for t in (start, end))
    latest = datetime.now(UTC) + CLOCK_SLACK
    if start > latest or (end and end > latest):
        raise HTTPException(422, "A workout can't start or finish in the future")
    if end and end <= start:
        raise HTTPException(422, "A workout has to finish after it starts")


@router.delete("/{workout_id}", status_code=204)
def delete_workout(workout_id: int, session: SessionDep):
    session.delete(get_or_404(session, Workout, workout_id))
    session.commit()


@router.post("/{workout_id}/sets", response_model=SetRead, status_code=201)
def log_set(workout_id: int, data: SetCreate, session: SessionDep):
    get_or_404(session, Workout, workout_id)
    get_or_404(session, Exercise, data.exercise_id)
    # Highest number + 1, so deleting a set never causes a duplicate number.
    last_number = session.exec(
        select(func.max(WorkoutSet.set_number)).where(
            WorkoutSet.workout_id == workout_id,
            WorkoutSet.exercise_id == data.exercise_id,
        )
    ).one()
    new_set = WorkoutSet(
        workout_id=workout_id, set_number=(last_number or 0) + 1, **data.model_dump()
    )
    check_set(session, new_set)
    session.add(new_set)
    session.commit()
    session.refresh(new_set)
    return new_set
