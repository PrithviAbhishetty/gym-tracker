import { useState } from 'react'
import { useNavigate } from 'react-router'
import { deleteWorkout, errorMessage, type LoggedSet, type Workout } from '../api'
import { EditTimes } from '../components/EditTimes'
import { clearDraft, draftFromWorkout, loadDraft, saveDraft } from '../draft'
import { useSettings } from '../settings'
import { useFetch } from '../useFetch'
import {
  formatDuration,
  formatTime,
  formatVolume,
  formatWorkoutLength,
  fromKg,
  tidy,
  type Unit,
} from '../units'

/** The two number columns of a set, as text, without units (the header has them). */
function cells(set: LoggedSet, unit: Unit): [string, string] {
  if (set.reps !== null) {
    return [set.weight_kg === null ? 'BW' : tidy(Math.round(fromKg(set.weight_kg, unit) * 100) / 100), String(set.reps)]
  }
  return [
    set.distance_m === null ? '–' : tidy(set.distance_m / 1000),
    set.duration_s === null ? '–' : formatDuration(set.duration_s),
  ]
}

type Props = { id: string; onChanged?: () => void } // onChanged: after an edit or delete

export function WorkoutDetail({ id, onChanged }: Props) {
  const navigate = useNavigate()
  const { unit } = useSettings()
  const { data: workout, error: loadError, reload } = useFetch<Workout>(`/workouts/${id}`)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(false)

  if (loadError) return <p className="error">{loadError}</p>
  if (!workout) return <p className="muted">Loading…</p>

  function resume(w: Workout) {
    // Keep this device's draft if it has one: it also holds unticked sets.
    if (loadDraft()?.workoutId !== w.id) saveDraft(draftFromWorkout(w))
    navigate('/workout')
  }

  async function remove(w: Workout) {
    if (!confirm('Delete this workout?')) return
    try {
      await deleteWorkout(w.id)
      if (loadDraft()?.workoutId === w.id) clearDraft()
      onChanged?.()
      navigate('/history', { replace: true })
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  const started = new Date(workout.started_at)
  // Continuing this one would replace a different workout already in progress.
  const otherInProgress = (loadDraft()?.workoutId ?? workout.id) !== workout.id

  return (
    <>
      <h1>{workout.routine_name ?? 'Workout'}</h1>
      <p className="muted">
        {started.toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'short' })}
        {workout.ended_at && ` to ${formatTime(workout.ended_at)}`}
      </p>
      <dl className="stats">
        <div>
          <dt>Duration</dt>
          <dd>
            <strong>{workout.ended_at ? formatWorkoutLength(workout.started_at, workout.ended_at) : 'In progress'}</strong>
          </dd>
        </div>
        <div>
          <dt>Sets</dt>
          <dd>
            <strong>{workout.set_count}</strong>
          </dd>
        </div>
        <div>
          <dt>Volume</dt>
          <dd>
            <strong>{formatVolume(workout.volume_kg, unit)}</strong>
          </dd>
        </div>
      </dl>
      {editing ? (
        <EditTimes
          workout={workout}
          onDone={(saved) => {
            setEditing(false)
            if (saved) {
              reload()
              onChanged?.()
            }
          }}
        />
      ) : (
        <button type="button" className="edit-times" onClick={() => setEditing(true)}>
          Edit times
        </button>
      )}
      {workout.notes && <p>{workout.notes}</p>}
      <div className="exercise-grid">
        {workout.exercises.map(({ exercise, sets }) => {
          const cardio = exercise.kind === 'cardio'
          let count = 0 // working sets are numbered; warm-ups show W
          return (
            <section className="card" key={exercise.id} aria-label={exercise.name}>
              <h2>{exercise.name}</h2>
              <table className="sets-table">
                <thead>
                  <tr>
                    <th scope="col">Set</th>
                    <th scope="col">{cardio ? 'km' : unit}</th>
                    <th scope="col">{cardio ? 'Time' : 'Reps'}</th>
                  </tr>
                </thead>
                <tbody>
                  {sets.map((set) => {
                    const [first, second] = cells(set, unit)
                    return (
                      <tr key={set.id} className={set.is_warmup ? 'warmup' : undefined}>
                        <td>{set.is_warmup ? <abbr title="Warm-up">W</abbr> : ++count}</td>
                        <td>{first}</td>
                        <td>{second}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </section>
          )
        })}
      </div>
      {error && <p className="error">{error}</p>}
      {!workout.ended_at && !otherInProgress && (
        <button type="button" className="primary wide" onClick={() => resume(workout)}>
          Continue workout
        </button>
      )}
      <button type="button" className="danger wide" onClick={() => remove(workout)}>
        Delete workout
      </button>
    </>
  )
}
