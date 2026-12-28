"""The exercise library: app/data/exercises.json.

Its exercises are copied into the database each time the server starts, so
editing the file and restarting updates the guide. Matching is by name, so
exercises you already have keep their id and history. Exercises you added
yourself are left alone.
"""

import json
from pathlib import Path

from pydantic import BaseModel, Field
from sqlmodel import Session, delete, select

from app.models import (
    Difficulty,
    Equipment,
    Exercise,
    ExerciseKind,
    ExerciseVariation,
    Muscle,
)

LIBRARY_FILE = Path(__file__).parent / "data" / "exercises.json"


class LibraryEntry(BaseModel):
    """One exercise in the file. Checking it here catches typos like "quad"."""

    name: str
    kind: ExerciseKind = ExerciseKind.STRENGTH
    difficulty: Difficulty
    primary: list[Muscle] = Field(min_length=1)
    secondary: list[Muscle]
    equipment: list[Equipment] = Field(min_length=1)
    how_to: str
    tips: list[str]
    mistakes: list[str]
    risks: list[str]
    variations: list[tuple[str, str]]  # (other exercise's name, what changes)


def load_library() -> list[LibraryEntry]:
    entries = [LibraryEntry(**e) for e in json.loads(LIBRARY_FILE.read_text())]
    names = {e.name for e in entries}
    for entry in entries:
        for other, _ in entry.variations:
            if other not in names:
                raise ValueError(
                    f"{entry.name} links to {other}, which isn't in the library"
                )
    return entries


def sync_library(session: Session, entries: list[LibraryEntry] | None = None) -> None:
    entries = load_library() if entries is None else entries
    by_name = {e.name.lower(): e for e in session.exec(select(Exercise)).all()}

    saved: dict[str, Exercise] = {}
    for entry in entries:
        exercise = by_name.get(entry.name.lower()) or Exercise(name=entry.name)
        exercise.sqlmodel_update(
            {
                "kind": entry.kind,
                "difficulty": entry.difficulty,
                "primary_muscles": entry.primary,
                "secondary_muscles": entry.secondary,
                "equipment": entry.equipment,
                "how_to": entry.how_to,
                "form_tips": entry.tips,
                "common_mistakes": entry.mistakes,
                "injury_risks": entry.risks,
                "is_custom": False,
            }
        )
        session.add(exercise)
        saved[entry.name] = exercise
    session.flush()  # gives new exercises their ids

    # Only library exercises have links, so rebuilding them all is simplest.
    session.exec(delete(ExerciseVariation))
    for entry in entries:
        for other, note in entry.variations:
            session.add(
                ExerciseVariation(
                    exercise_id=saved[entry.name].id,
                    variation_id=saved[other].id,
                    note=note,
                )
            )
    session.commit()
