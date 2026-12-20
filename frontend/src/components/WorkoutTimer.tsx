import { formatDuration } from '../units'
import { useNow } from '../useNow'

/**
 * Time since the workout started. Works from the start time instead of counting
 * up, so refreshing or locking the phone can't make it lose time.
 */
export function WorkoutTimer({ startedAt }: { startedAt: string }) {
  const now = useNow()
  return (
    <div className="workout-timer" role="timer" aria-label="Workout time">
      <span className="muted">Workout time</span>
      <strong>{formatDuration((now - new Date(startedAt).getTime()) / 1000)}</strong>
    </div>
  )
}
