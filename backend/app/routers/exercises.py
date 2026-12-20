from fastapi import APIRouter, HTTPException
from sqlmodel import func, select

from app.db import SessionDep
from app.models import Exercise
from app.schemas import ExerciseCreate, ExerciseRead

router = APIRouter(prefix="/exercises", tags=["exercises"])


@router.get("", response_model=list[ExerciseRead])
def list_exercises(session: SessionDep):
    return session.exec(select(Exercise).order_by(Exercise.name)).all()


@router.post("", response_model=ExerciseRead, status_code=201)
def create_exercise(data: ExerciseCreate, session: SessionDep):
    # Ignore case, so "bench press" can't split Bench Press's history in two.
    same_name = func.lower(Exercise.name) == data.name.lower()
    if session.exec(select(Exercise).where(same_name)).first():
        raise HTTPException(409, f"An exercise called {data.name} already exists")
    exercise = Exercise.model_validate(data)
    session.add(exercise)
    session.commit()
    session.refresh(exercise)
    return exercise
