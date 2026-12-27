"""Database tables.

    Exercise ──< RoutineExercise >── Routine      reusable plans
       │                                │
       └──────< WorkoutSet >── Workout ─┘         what you actually did

`──<` reads "one to many": one Workout has many WorkoutSets.

    BodyWeight, BodyMeasurement                   how your body changes

These two have no foreign keys: progress charts line them up with workouts
by date.

All weights are stored in kg. One unit in the database keeps charts and
maths (volume, PRs, trends) simple; lb is converted on the way in and out
using app/units.py and the user's preferred unit in UserSettings.
"""

from datetime import UTC, date, datetime
from enum import StrEnum

from sqlalchemy import Column, DateTime
from sqlmodel import Field, Relationship, SQLModel

from app.units import WeightUnit


def utc_now() -> datetime:
    return datetime.now(UTC)


def utc_datetime_field(**kwargs) -> datetime:
    # timezone=True makes Postgres store a real timestamptz. SQLite has no
    # timezone type, so values read back from it are naive (but still UTC).
    return Field(sa_column=Column(DateTime(timezone=True), **kwargs))


class ExerciseKind(StrEnum):
    STRENGTH = "strength"  # sets of reps, usually with a weight
    CARDIO = "cardio"  # distance and/or duration


class BodySite(StrEnum):
    """Where a circumference is measured.

    Limbs are split left/right so imbalances show up.
    """

    NECK = "neck"
    SHOULDERS = "shoulders"
    CHEST = "chest"
    WAIST = "waist"
    HIPS = "hips"
    LEFT_ARM = "left_arm"
    RIGHT_ARM = "right_arm"
    LEFT_QUAD = "left_quad"
    RIGHT_QUAD = "right_quad"
    LEFT_CALF = "left_calf"
    RIGHT_CALF = "right_calf"


class UserSettings(SQLModel, table=True):
    # Single user for now, so this table holds one row.
    id: int | None = Field(default=None, primary_key=True)
    preferred_unit: WeightUnit = WeightUnit.KG
    # Rest between sets, for exercises whose routine doesn't set its own.
    default_rest_seconds: int = 120


class Exercise(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    name: str = Field(index=True, unique=True)
    kind: ExerciseKind = ExerciseKind.STRENGTH
    # Free text for now; can become their own tables if we need filtering.
    muscle_group: str | None = None
    equipment: str | None = None


class Routine(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    name: str
    notes: str | None = None
    created_at: datetime = utc_datetime_field(default=utc_now, nullable=False)

    # Not a column: `routine.exercises` loads the linked rows, in order.
    exercises: list[RoutineExercise] = Relationship(
        back_populates="routine",
        sa_relationship_kwargs={
            "order_by": "RoutineExercise.position",
            # Rows removed from this list are deleted, not left without a routine.
            "cascade": "all, delete-orphan",
        },
    )


class RoutineExercise(SQLModel, table=True):
    """One exercise in a routine, with the targets to pre-fill a workout.

    Strength uses sets/reps/weight; cardio uses distance/duration.
    Whichever doesn't apply is left empty.
    """

    id: int | None = Field(default=None, primary_key=True)
    routine_id: int = Field(foreign_key="routine.id", index=True)
    exercise_id: int = Field(foreign_key="exercise.id")
    position: int  # order within the routine, from 1

    target_sets: int | None = None
    target_reps: int | None = None
    target_weight_kg: float | None = None
    target_distance_m: float | None = None
    target_duration_s: int | None = None
    rest_seconds: int | None = None

    routine: Routine = Relationship(back_populates="exercises")
    exercise: Exercise = Relationship()


class Workout(SQLModel, table=True):
    """One gym session."""

    id: int | None = Field(default=None, primary_key=True)
    started_at: datetime = utc_datetime_field(
        default=utc_now, nullable=False, index=True
    )
    ended_at: datetime | None = utc_datetime_field(nullable=True)
    # The routine it was started from, if any. Sets may still differ from it.
    routine_id: int | None = Field(default=None, foreign_key="routine.id")
    notes: str | None = None

    routine: Routine | None = Relationship()
    sets: list[WorkoutSet] = Relationship(
        back_populates="workout",
        sa_relationship_kwargs={
            "order_by": "WorkoutSet.id",  # the order they were logged
            "cascade": "all, delete-orphan",  # deleting a workout deletes its sets
        },
    )


class WorkoutSet(SQLModel, table=True):
    """A single set (strength) or bout (cardio) within a workout."""

    id: int | None = Field(default=None, primary_key=True)
    workout_id: int = Field(foreign_key="workout.id", index=True)
    exercise_id: int = Field(foreign_key="exercise.id", index=True)
    set_number: int  # 1, 2, 3... per exercise within the workout
    # Warm-ups are kept for the record but excluded from progress stats.
    is_warmup: bool = False

    weight_kg: float | None = None  # None for bodyweight moves, e.g. pull-ups
    reps: int | None = None
    distance_m: float | None = None
    duration_s: int | None = None
    rest_seconds: int | None = None
    # When it was ticked. Lets a forgotten workout be finished at its last set.
    logged_at: datetime | None = utc_datetime_field(default=utc_now, nullable=True)

    workout: Workout = Relationship(back_populates="sets")
    exercise: Exercise = Relationship()


class BodyWeight(SQLModel, table=True):
    """One weigh-in."""

    id: int | None = Field(default=None, primary_key=True)
    # A plain date: the day matters for trends, the time of day doesn't.
    measured_on: date = Field(default_factory=date.today, index=True)
    weight_kg: float
    notes: str | None = None


class BodyMeasurement(SQLModel, table=True):
    """One circumference, e.g. chest = 98.5 cm.

    One row per site, rather than one wide row with a column per body part:
    you can measure just your arms one day without leaving other columns empty.
    """

    id: int | None = Field(default=None, primary_key=True)
    measured_on: date = Field(default_factory=date.today, index=True)
    site: BodySite = Field(index=True)
    circumference_cm: float
    notes: str | None = None
