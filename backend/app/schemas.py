"""The shapes of API requests and responses.

Kept separate from the tables in models.py so the API can differ from the
database: clients can't set ids, and responses can nest or add computed fields.
All weights here are in kg; the frontend converts for display.
"""

from datetime import UTC, date, datetime
from typing import Annotated

from pydantic import AfterValidator, StringConstraints
from sqlmodel import Field, SQLModel

from app.models import BodySite, Difficulty, Equipment, ExerciseKind, Muscle
from app.units import WeightUnit


def as_utc(value: datetime) -> datetime:
    # SQLite hands back datetimes without a timezone. Label them as UTC, or the
    # browser would read them as local time.
    return value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)


UtcDatetime = Annotated[datetime, AfterValidator(as_utc)]
Name = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)
]


# --- Settings ---


class Settings(SQLModel):
    preferred_unit: WeightUnit = WeightUnit.KG
    # Used when a routine doesn't set its own rest. 0 means no rest timer.
    default_rest_seconds: int = Field(default=120, ge=0, le=900)


# --- Exercises ---


class ExerciseCreate(SQLModel):
    name: Name
    kind: ExerciseKind = ExerciseKind.STRENGTH
    difficulty: Difficulty | None = None
    primary_muscles: list[Muscle] = []
    secondary_muscles: list[Muscle] = []
    equipment: list[Equipment] = []


class ExerciseRead(ExerciseCreate):
    """What lists show. The longer guide text is only in ExerciseDetail."""

    id: int
    is_custom: bool


class Variation(SQLModel):
    exercise: ExerciseRead
    note: str


class ExerciseDetail(ExerciseRead):
    how_to: str | None
    form_tips: list[str]
    common_mistakes: list[str]
    injury_risks: list[str]
    variations: list[Variation]
    trained: bool  # any sets logged, so there's progress to show


# --- Routines ---


class RoutineExerciseBase(SQLModel):
    target_sets: int | None = Field(default=None, ge=1, le=20)
    target_reps: int | None = Field(default=None, ge=1)
    target_weight_kg: float | None = Field(default=None, ge=0)
    target_distance_m: float | None = Field(default=None, gt=0)
    target_duration_s: int | None = Field(default=None, gt=0)
    rest_seconds: int | None = Field(default=None, ge=0)


class RoutineExerciseWrite(RoutineExerciseBase):
    exercise_id: int


class RoutineExerciseRead(RoutineExerciseBase):
    exercise: ExerciseRead


class RoutineWrite(SQLModel):
    name: Name
    notes: str | None = None
    # List order is the order in the routine, so clients never send positions.
    exercises: list[RoutineExerciseWrite] = []


class RoutineRead(SQLModel):
    id: int
    name: str
    notes: str | None
    exercises: list[RoutineExerciseRead]


# --- Sets ---


class SetValues(SQLModel):
    weight_kg: float | None = Field(default=None, ge=0)
    reps: int | None = Field(default=None, ge=1)
    distance_m: float | None = Field(default=None, gt=0)
    duration_s: int | None = Field(default=None, gt=0)


class SetUpdate(SetValues):
    is_warmup: bool = False
    rest_seconds: int | None = Field(default=None, ge=0)


class SetCreate(SetUpdate):
    exercise_id: int


class SetRead(SetCreate):
    id: int
    set_number: int
    logged_at: UtcDatetime | None


# --- Workouts ---


class WorkoutStart(SQLModel):
    routine_id: int | None = None


class WorkoutUpdate(SQLModel):
    notes: str | None = None
    # Not None: every workout has a start. (The other two can be cleared.)
    started_at: UtcDatetime = None  # type: ignore[assignment]
    ended_at: UtcDatetime | None = None


class WorkoutSummary(SQLModel):
    id: int
    started_at: UtcDatetime
    ended_at: UtcDatetime | None
    routine_name: str | None
    set_count: int
    volume_kg: float
    last_set_at: UtcDatetime | None  # when the latest set was ticked, if known


class ExerciseSets(SQLModel):
    exercise: ExerciseRead
    sets: list[SetRead]


class WorkoutDetail(WorkoutSummary):
    notes: str | None
    exercises: list[ExerciseSets]


class PlannedExercise(SQLModel):
    exercise: ExerciseRead
    rest_seconds: int | None
    sets: list[SetValues]


class StartedWorkout(SQLModel):
    workout: WorkoutDetail
    plan: list[PlannedExercise]


# --- Body tracking ---


class BodyWeightCreate(SQLModel):
    # Required, with no "today" default: only the browser knows what day it is
    # where you are. The server may be in another timezone.
    measured_on: date
    weight_kg: float = Field(gt=0)
    notes: str | None = None


class BodyWeightRead(BodyWeightCreate):
    id: int


class MeasurementCreate(SQLModel):
    measured_on: date
    site: BodySite
    circumference_cm: float = Field(gt=0)
    notes: str | None = None


class MeasurementRead(MeasurementCreate):
    id: int


# --- Progress ---


class TrainedExercise(ExerciseRead):
    workout_count: int


class ProgressPoint(SQLModel):
    """One exercise in one workout. Fields that don't apply are None."""

    workout_id: int
    date: UtcDatetime
    # Strength
    top_weight_kg: float | None
    top_reps: int | None
    e1rm_kg: float | None
    volume_kg: float
    is_pr: bool
    body_weight_kg: float | None
    relative_strength: float | None  # e1RM / body weight
    # Cardio
    distance_m: float | None
    duration_s: int | None
    pace_s_per_km: float | None


class ProgressSummary(SQLModel):
    current_e1rm_kg: float
    change_kg: float
    change_percent: float
    best_e1rm_kg: float  # all time, whatever the range


class ExerciseProgress(SQLModel):
    exercise: ExerciseRead
    points: list[ProgressPoint]
    summary: ProgressSummary | None


class WeekTotal(SQLModel):
    week_start: date
    workouts: int
    sets: int
    volume_kg: float


class PersonalRecord(SQLModel):
    workout_id: int
    date: UtcDatetime
    exercise: ExerciseRead
    weight_kg: float
    reps: int
    e1rm_kg: float
