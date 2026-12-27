import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { deleteWorkout, finishWorkout, type WorkoutSummary } from '../api'
import { clearDraft, loadDraft } from '../draft'
import { findForgotten } from '../forgotten'
import { formatTime } from '../units'
import { useAction } from '../useAction'
import { useFetch } from '../useFetch'

const formatStart = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })

/** A reminder on Home when a workout was left running. */
export function ForgottenWorkout() {
  const navigate = useNavigate()
  const { data } = useFetch<WorkoutSummary[]>('/workouts?limit=10')
  const { run, busy, error } = useAction()
  const [deleted, setDeleted] = useState(false)
  const workout = data && findForgotten(data)
  if (!workout || deleted) return null

  const { id, last_set_at: lastSetAt } = workout
  const done = (to: string) => {
    // It may be this device's workout in progress. If so, that's over too.
    if (loadDraft()?.workoutId === id) clearDraft()
    navigate(to)
  }

  return (
    <section className="card notice" aria-label="Unfinished workout">
      <h2>Still running?</h2>
      <p>
        Your {workout.routine_name ?? ''} workout from {formatStart(workout.started_at)} was never
        finished.
      </p>
      {lastSetAt ? (
        <button
          type="button"
          className="primary wide"
          disabled={busy}
          onClick={() =>
            run(async () => {
              await finishWorkout(id, lastSetAt)
              done(`/history/${id}`)
            })
          }
        >
          Finish at {formatTime(lastSetAt)}, the last set
        </button>
      ) : (
        <button
          type="button"
          className="danger wide"
          disabled={busy}
          onClick={() =>
            confirm('Delete this workout? It has no sets.') &&
            run(async () => {
              await deleteWorkout(id)
              if (loadDraft()?.workoutId === id) clearDraft()
              setDeleted(true)
            })
          }
        >
          Delete it, nothing was logged
        </button>
      )}
      <Link className="button wide" to={`/history/${id}`}>
        Open it
      </Link>
      {error && <p className="error">{error}</p>}
    </section>
  )
}
