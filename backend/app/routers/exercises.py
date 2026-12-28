from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query
from sqlmodel import func, or_, select

from app.db import SessionDep
from app.models import (
    Difficulty,
    Equipment,
    Exercise,
    ExerciseVariation,
    Muscle,
    WorkoutSet,
)
from app.routers.common import get_or_404
from app.schemas import ExerciseCreate, ExerciseDetail, ExerciseRead, Variation

router = APIRouter(prefix="/exercises", tags=["exercises"])


@router.get("", response_model=list[ExerciseRead])
def list_exercises(
    session: SessionDep,
    muscle: Muscle | None = None,
    # primary: only exercises that mainly work the muscle. any: also as a helper.
    role: Literal["primary", "any"] = "any",
    equipment: Annotated[list[Equipment] | None, Query()] = None,
    difficulty: Difficulty | None = None,
    q: str = "",
):
    """All exercises, optionally filtered.

    With several equipment values, an exercise matches if it uses any of them.
    Filtering happens in Python: there are only around a hundred exercises.
    """
    exercises = session.exec(select(Exercise).order_by(Exercise.name)).all()

    def matches(e: Exercise) -> bool:
        muscles = (
            e.primary_muscles
            if role == "primary"
            else e.primary_muscles + e.secondary_muscles
        )
        return (
            (muscle is None or muscle in muscles)
            and (not equipment or any(item in e.equipment for item in equipment))
            and (difficulty is None or e.difficulty == difficulty)
            and q.strip().lower() in e.name.lower()
        )

    found = [e for e in exercises if matches(e)]
    if muscle:
        # Exercises that mainly work the muscle first, then ones that help.
        found.sort(key=lambda e: muscle not in e.primary_muscles)
    return found


@router.get("/{exercise_id}")
def read_exercise(exercise_id: int, session: SessionDep) -> ExerciseDetail:
    exercise = get_or_404(session, Exercise, exercise_id)
    links = session.exec(
        select(ExerciseVariation).where(
            or_(
                ExerciseVariation.exercise_id == exercise_id,
                ExerciseVariation.variation_id == exercise_id,
            )
        )
    ).all()
    variations = []
    for link in links:
        # Links are stored once, so this exercise may be on either side.
        other_id = (
            link.variation_id if link.exercise_id == exercise_id else link.exercise_id
        )
        other = session.get(Exercise, other_id)
        variations.append(
            Variation(exercise=ExerciseRead.model_validate(other), note=link.note)
        )
    variations.sort(key=lambda v: v.exercise.name)
    trained = session.exec(
        select(func.count())
        .select_from(WorkoutSet)
        .where(WorkoutSet.exercise_id == exercise_id)
    ).one()
    return ExerciseDetail(
        **exercise.model_dump(warnings=False),
        variations=variations,
        trained=trained > 0,
    )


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
