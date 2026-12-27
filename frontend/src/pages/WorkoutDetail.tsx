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
  formatWeight,
  formatWorkoutLength,
  plural,
  tidy,
  type Unit,
} from '../units'

function describe(set: LoggedSet, unit: Unit) {
  if (set.reps !== null) return `${formatWeight(set.weight_kg, unit)} × ${set.reps}`
  const parts = []
  if (set.distance_m !== null) parts.push(`${tidy(set.distance_m / 1000)} km`)
  if (set.duration_s !== null) parts.push(formatDuration(set.duration_s))
  return parts.join(' in ')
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
        <br />
        {workout.ended_at ? formatWorkoutLength(workout.started_at, workout.ended_at) : 'In progress'} · {plural(workout.set_count, 'set')} ·{' '}
        {formatVolume(workout.volume_kg, unit)} total
      </p>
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
        <button type="button" className="wide" onClick={() => setEditing(true)}>
          Edit times
        </button>
      )}
      {workout.notes && <p>{workout.notes}</p>}
      {workout.exercises.map(({ exercise, sets }) => (
        <section className="card" key={exercise.id}>
          <h2>{exercise.name}</h2>
          <ul className="plain">
            {sets.map((set) => (
              <li key={set.id}>
                {describe(set, unit)} {set.is_warmup && <span className="muted">warm-up</span>}
              </li>
            ))}
          </ul>
        </section>
      ))}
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
