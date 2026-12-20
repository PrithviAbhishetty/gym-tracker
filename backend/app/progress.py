"""The maths behind the progress charts.

The functions at the top are plain Python with no database, which makes them
easy to test. The ones at the bottom load the data and put the pieces together.
"""

from collections import defaultdict
from datetime import UTC, date, datetime, timedelta
from enum import StrEnum

from sqlalchemy.orm import contains_eager
from sqlmodel import Session, col, select

from app.models import BodyWeight, Exercise, Workout, WorkoutSet
from app.schemas import (
    ExerciseProgress,
    PersonalRecord,
    ProgressPoint,
    ProgressSummary,
    WeekTotal,
)

MAX_REPS_FOR_E1RM = 12


class Range(StrEnum):
    FOUR_WEEKS = "4w"
    TWELVE_WEEKS = "12w"
    ALL = "all"

    @property
    def weeks(self) -> int | None:
        return {"4w": 4, "12w": 12, "all": None}[self.value]


# ---------------------------------------------------------------------------
# Pure maths
# ---------------------------------------------------------------------------


def estimate_1rm(weight_kg: float | None, reps: int | None) -> float | None:
    """Estimated one-rep max: the most you could probably lift once.

    Epley formula: weight x (1 + reps / 30). It puts different sets on one
    scale, so 60 kg x 10 (80 kg) can be compared with 70 kg x 5 (81.7 kg).

    It's only an estimate, and gets worse as reps go up, because long sets test
    endurance more than strength. So sets above 12 reps are ignored.
    """
    if not weight_kg or not reps or reps > MAX_REPS_FOR_E1RM:
        return None
    if reps == 1:
        return weight_kg  # a real max, nothing to estimate
    return weight_kg * (1 + reps / 30)


def volume(sets: list[WorkoutSet]) -> float:
    """Total weight moved. Expects working sets only."""
    return sum((s.weight_kg or 0) * (s.reps or 0) for s in sets)


def find_prs(values: list[float | None]) -> list[bool]:
    """Marks each value, oldest first, that beats everything before it."""
    best = None
    flags = []
    for value in values:
        # The first value isn't a PR: there was nothing to beat.
        flags.append(value is not None and best is not None and value > best)
        if value is not None:
            best = value if best is None else max(best, value)
    return flags


def body_weight_on(day: date, entries: list[BodyWeight]) -> float | None:
    """The latest weigh-in on or before a day. Expects entries oldest first."""
    earlier = [e.weight_kg for e in entries if e.measured_on <= day]
    return earlier[-1] if earlier else None


def week_start(day: date) -> date:
    """The Monday of that week, which is how ISO weeks are defined."""
    return day - timedelta(days=day.weekday())


def best_set(sets: list[WorkoutSet]) -> WorkoutSet | None:
    """The set with the highest estimated 1RM, if any set has one."""
    rated = [s for s in sets if estimate_1rm(s.weight_kg, s.reps)]
    return max(rated, key=lambda s: estimate_1rm(s.weight_kg, s.reps), default=None)


def build_point(
    workout: Workout, sets: list[WorkoutSet], body_weight: float | None
) -> ProgressPoint:
    # Heaviest first; more reps breaks a tie.
    top = max(sets, key=lambda s: (s.weight_kg or 0, s.reps or 0))
    best = best_set(sets)
    e1rm = estimate_1rm(best.weight_kg, best.reps) if best else None
    # Pace needs both numbers, so leave out sets that only have one.
    timed = [s for s in sets if s.distance_m and s.duration_s]
    metres = sum(s.distance_m for s in timed)
    return ProgressPoint(
        workout_id=workout.id,
        date=workout.started_at,
        top_weight_kg=top.weight_kg,
        top_reps=top.reps,
        e1rm_kg=e1rm,
        volume_kg=volume(sets),
        is_pr=False,
        body_weight_kg=body_weight,
        relative_strength=e1rm / body_weight if e1rm and body_weight else None,
        distance_m=sum(s.distance_m or 0 for s in sets) or None,
        duration_s=sum(s.duration_s or 0 for s in sets) or None,
        pace_s_per_km=(
            sum(s.duration_s for s in timed) / (metres / 1000) if metres else None
        ),
    )


def summarise(
    in_range: list[ProgressPoint], all_points: list[ProgressPoint]
) -> ProgressSummary | None:
    values = [p.e1rm_kg for p in in_range if p.e1rm_kg is not None]
    if not values:
        return None
    first, current = values[0], values[-1]
    return ProgressSummary(
        current_e1rm_kg=current,
        change_kg=current - first,
        change_percent=(current - first) / first * 100,
        best_e1rm_kg=max(p.e1rm_kg for p in all_points if p.e1rm_kg is not None),
    )


# ---------------------------------------------------------------------------
# Loading data
# ---------------------------------------------------------------------------


def working_sets_by_workout(
    session: Session, exercise_id: int | None = None, since: datetime | None = None
) -> list[tuple[Workout, list[WorkoutSet]]]:
    """Non-warm-up sets grouped by workout, oldest first."""
    query = (
        select(WorkoutSet)
        .join(Workout)
        .options(contains_eager(WorkoutSet.workout))  # no extra query per set
        .where(col(WorkoutSet.is_warmup).is_(False))
        .order_by(col(Workout.started_at), col(WorkoutSet.id))
    )
    if exercise_id is not None:
        query = query.where(WorkoutSet.exercise_id == exercise_id)
    if since is not None:
        query = query.where(Workout.started_at >= since)

    groups: dict[int, tuple[Workout, list[WorkoutSet]]] = {}
    for s in session.exec(query):
        groups.setdefault(s.workout_id, (s.workout, []))[1].append(s)
    return list(groups.values())


def exercise_progress(
    session: Session, exercise: Exercise, range_: Range
) -> ExerciseProgress:
    weigh_ins = list(
        session.exec(
            select(BodyWeight).order_by(col(BodyWeight.measured_on), col(BodyWeight.id))
        )
    )
    # Work out PRs over the whole history, and only then cut to the range.
    # Otherwise an ordinary lift could look like a PR just because the older,
    # heavier one is out of view.
    points = [
        build_point(workout, sets, body_weight_on(workout.started_at.date(), weigh_ins))
        for workout, sets in working_sets_by_workout(session, exercise.id)
    ]
    for point, is_pr in zip(points, find_prs([p.e1rm_kg for p in points]), strict=True):
        point.is_pr = is_pr

    in_range = points
    if range_.weeks is not None:
        since = datetime.now(UTC) - timedelta(weeks=range_.weeks)
        in_range = [p for p in points if p.date >= since]
    return ExerciseProgress(
        exercise=exercise.model_dump(),
        points=in_range,
        summary=summarise(in_range, points),
    )


def weekly_totals(session: Session, range_: Range, today: date) -> list[WeekTotal]:
    this_week = week_start(today)
    since = None
    if range_.weeks is not None:
        # "4 weeks" is this week plus the 3 before it, so no bar is cut short.
        first = this_week - timedelta(weeks=range_.weeks - 1)
        since = datetime.combine(first, datetime.min.time(), tzinfo=UTC)

    by_week = defaultdict(list)
    for workout, sets in working_sets_by_workout(session, since=since):
        by_week[week_start(workout.started_at.date())].append(sets)
    if not by_week:
        return []

    # Step through every week, so a week off shows as a gap instead of vanishing.
    totals = []
    week = min(by_week)
    while week <= max(this_week, *by_week):
        workouts = by_week.get(week, [])
        totals.append(
            WeekTotal(
                week_start=week,
                workouts=len(workouts),
                sets=sum(len(sets) for sets in workouts),
                volume_kg=sum(volume(sets) for sets in workouts),
            )
        )
        week += timedelta(weeks=1)
    return totals


def recent_prs(session: Session, limit: int) -> list[PersonalRecord]:
    # Per exercise: its best set from each workout, oldest first.
    history: dict[int, list[tuple[Workout, WorkoutSet]]] = defaultdict(list)
    for workout, sets in working_sets_by_workout(session):
        by_exercise = defaultdict(list)
        for s in sets:
            by_exercise[s.exercise_id].append(s)
        for exercise_id, exercise_sets in by_exercise.items():
            if best := best_set(exercise_sets):
                history[exercise_id].append((workout, best))

    records = []
    for entries in history.values():
        e1rms = [estimate_1rm(s.weight_kg, s.reps) for _, s in entries]
        for (workout, s), e1rm, is_pr in zip(
            entries, e1rms, find_prs(e1rms), strict=True
        ):
            if is_pr:
                records.append(
                    PersonalRecord(
                        workout_id=workout.id,
                        date=workout.started_at,
                        exercise=s.exercise.model_dump(),
                        weight_kg=s.weight_kg,
                        reps=s.reps,
                        e1rm_kg=e1rm,
                    )
                )
    records.sort(key=lambda r: r.date, reverse=True)
    return records[:limit]
