from fastapi import APIRouter, HTTPException
from sqlmodel import Session

from app.db import SessionDep
from app.models import Exercise, ExerciseKind, WorkoutSet
from app.routers.common import get_or_404
from app.schemas import SetRead, SetUpdate

router = APIRouter(prefix="/sets", tags=["sets"])


def check_set(session: Session, s: WorkoutSet) -> None:
    """Which fields are required depends on the exercise, so a schema can't
    check this by itself."""
    exercise = get_or_404(session, Exercise, s.exercise_id)
    if exercise.kind == ExerciseKind.STRENGTH and s.reps is None:
        raise HTTPException(422, "A strength set needs reps")
    if (
        exercise.kind == ExerciseKind.CARDIO
        and s.distance_m is None
        and s.duration_s is None
    ):
        raise HTTPException(422, "A cardio set needs a distance or a duration")


@router.patch("/{set_id}", response_model=SetRead)
def update_set(set_id: int, changes: SetUpdate, session: SessionDep):
    row = get_or_404(session, WorkoutSet, set_id)
    row.sqlmodel_update(changes.model_dump(exclude_unset=True))
    check_set(session, row)  # check the result, not just the changed fields
    session.commit()
    session.refresh(row)
    return row


@router.delete("/{set_id}", status_code=204)
def delete_set(set_id: int, session: SessionDep):
    session.delete(get_or_404(session, WorkoutSet, set_id))
    session.commit()
