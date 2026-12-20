from fastapi import APIRouter
from sqlmodel import Session, col, select, update

from app.db import SessionDep
from app.models import Exercise, Routine, RoutineExercise, Workout
from app.routers.common import get_or_404
from app.schemas import RoutineRead, RoutineWrite

router = APIRouter(prefix="/routines", tags=["routines"])


def build_exercises(session: Session, data: RoutineWrite) -> list[RoutineExercise]:
    for item in data.exercises:
        get_or_404(session, Exercise, item.exercise_id)
    return [
        RoutineExercise(position=position, **item.model_dump())
        for position, item in enumerate(data.exercises, start=1)
    ]


@router.get("", response_model=list[RoutineRead])
def list_routines(session: SessionDep):
    return session.exec(select(Routine).order_by(Routine.id)).all()


@router.get("/{routine_id}", response_model=RoutineRead)
def read_routine(routine_id: int, session: SessionDep):
    return get_or_404(session, Routine, routine_id)


@router.post("", response_model=RoutineRead, status_code=201)
def create_routine(data: RoutineWrite, session: SessionDep):
    exercises = build_exercises(session, data)
    routine = Routine(name=data.name, notes=data.notes, exercises=exercises)
    session.add(routine)
    session.commit()
    session.refresh(routine)
    return routine


@router.put("/{routine_id}", response_model=RoutineRead)
def replace_routine(routine_id: int, data: RoutineWrite, session: SessionDep):
    routine = get_or_404(session, Routine, routine_id)
    exercises = build_exercises(session, data)
    routine.name = data.name
    routine.notes = data.notes
    # Replacing the whole list is simpler than working out what moved.
    # The old rows are removed by delete-orphan (see models.py).
    routine.exercises = exercises
    session.commit()
    session.refresh(routine)
    return routine


@router.delete("/{routine_id}", status_code=204)
def delete_routine(routine_id: int, session: SessionDep):
    routine = get_or_404(session, Routine, routine_id)
    # Deleting a plan must not delete history: keep its workouts, unlinked.
    session.exec(
        update(Workout)
        .where(col(Workout.routine_id) == routine_id)
        .values(routine_id=None)
    )
    session.delete(routine)
    session.commit()
