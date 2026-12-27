// Spotting a workout that someone forgot to finish.
import type { WorkoutSummary } from './api'

const MINUTE = 60_000

/** A gap this long after the last set means you probably left the gym. */
export const LATE_FINISH_MINUTES = 30
/** An open workout this old was almost certainly forgotten. */
const FORGOTTEN_AFTER_HOURS = 4

export const minutesSince = (iso: string) => Math.round((Date.now() - new Date(iso).getTime()) / MINUTE)

/** The last set's time, if finishing now would add a long, empty tail. */
export function lateFinish(lastSetAt: string | null) {
  return lastSetAt && minutesSince(lastSetAt) > LATE_FINISH_MINUTES ? lastSetAt : null
}

export function findForgotten(workouts: WorkoutSummary[]) {
  return workouts.find(
    (w) => !w.ended_at && minutesSince(w.started_at) > FORGOTTEN_AFTER_HOURS * 60,
  )
}
