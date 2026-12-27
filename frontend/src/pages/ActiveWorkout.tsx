import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import {
  ApiError,
  deleteWorkout,
  errorMessage,
  finishWorkout,
  get,
  type Exercise,
  type Workout,
} from '../api'
import { ExerciseCard } from '../components/ExerciseCard'
import { ExercisePicker } from '../components/ExercisePicker'
import { RestTimer } from '../components/RestTimer'
import { WorkoutTimer } from '../components/WorkoutTimer'
import {
  clearDraft,
  loadDraft,
  newExercise,
  saveDraft,
  type Draft,
  type DraftExercise,
  type DraftSet,
} from '../draft'
import { lateFinish, minutesSince } from '../forgotten'
import { useSettings } from '../settings'
import { formatTime } from '../units'

const REST_STEP_SECONDS = 15

export function ActiveWorkout() {
  const [draft] = useState(loadDraft)
  return draft ? <Logger initial={draft} /> : <Navigate to="/" replace />
}

function Logger({ initial }: { initial: Draft }) {
  const navigate = useNavigate()
  const { defaultRestSeconds } = useSettings()
  const [draft, setDraft] = useState(initial)
  const [picking, setPicking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // Set when finishing long after the last set: offers to use that time instead.
  const [lastSetAt, setLastSetAt] = useState<string | null>(null)

  useEffect(() => saveDraft(draft), [draft])

  useEffect(() => {
    get<Workout>(`/workouts/${initial.workoutId}`)
      .then((workout) => setDraft((d) => ({ ...d, startedAt: workout.started_at })))
      .catch((e) => {
        // It may have been deleted elsewhere, e.g. by reseeding the database.
        if (e instanceof ApiError && e.status === 404) {
          clearDraft()
          navigate('/', { replace: true })
        }
      })
  }, [initial.workoutId, navigate])

  function restSecondsFor(item: DraftExercise) {
    if (item.restSeconds !== null) return item.restSeconds
    return item.exercise.kind === 'cardio' ? 0 : defaultRestSeconds
  }

  function startRest(item: DraftExercise, setKey: string) {
    const seconds = restSecondsFor(item)
    const rest = { endsAt: Date.now() + seconds * 1000, setKey, exerciseId: item.exercise.id }
    setDraft((d) => ({ ...d, rest: seconds > 0 ? rest : null }))
  }

  const stopRest = () => setDraft((d) => ({ ...d, rest: null }))

  /** Unticking a set stops the rest it started, but not a later set's rest. */
  const stopRestFrom = (setKey: string) =>
    setDraft((d) => (d.rest?.setKey === setKey ? { ...d, rest: null } : d))

  /** Changes this rest, and the exercise's next ones in this workout. */
  function adjustRest(seconds: number) {
    setDraft((d) => {
      if (!d.rest) return d
      const { rest } = d
      const endsAt = rest.endsAt + seconds * 1000
      return {
        ...d,
        rest: endsAt > Date.now() ? { ...rest, endsAt } : null,
        exercises: d.exercises.map((item) =>
          item.exercise.id === rest.exerciseId
            ? {
                ...item,
                restSeconds: Math.max(REST_STEP_SECONDS, restSecondsFor(item) + seconds),
                restChanged: true,
              }
            : item,
        ),
      }
    })
  }

  function changeSets(exerciseId: number, update: (sets: DraftSet[]) => DraftSet[]) {
    setDraft((d) => ({
      ...d,
      exercises: d.exercises.map((item) =>
        item.exercise.id === exerciseId ? { ...item, sets: update(item.sets) } : item,
      ),
    }))
  }

  function addExercise(exercise: Exercise) {
    setPicking(false)
    setDraft((d) =>
      // Already there? Leave it alone: one card per exercise.
      d.exercises.some((item) => item.exercise.id === exercise.id)
        ? d
        : { ...d, exercises: [...d.exercises, newExercise(exercise)] },
    )
  }

  async function leave(action: () => Promise<unknown>, to: string) {
    setBusy(true)
    try {
      await action()
      clearDraft()
      navigate(to, { replace: true })
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }

  const sets = draft.exercises.flatMap((item) => item.sets)
  const logged = sets.filter((s) => s.savedId !== null).length
  const unsaved = sets.filter((s) => s.savedId === null || s.edited).length

  async function finish() {
    const warning = `${unsaved} set(s) aren't ticked and won't be saved. Finish anyway?`
    if (unsaved > 0 && !confirm(warning)) return
    // Ask the server: it knows when each set was ticked, on any device.
    let late
    try {
      late = lateFinish((await get<Workout>(`/workouts/${draft.workoutId}`)).last_set_at)
    } catch (e) {
      setError(errorMessage(e))
      return
    }
    if (late) setLastSetAt(late)
    else finishAt()
  }

  const finishAt = (endedAt?: string) =>
    leave(() => finishWorkout(draft.workoutId, endedAt), `/history/${draft.workoutId}`)

  function discard() {
    if (!confirm('Delete this workout and everything logged in it?')) return
    leave(() => deleteWorkout(draft.workoutId), '/')
  }

  return (
    <>
      <h1>{draft.title}</h1>
      {draft.startedAt && <WorkoutTimer startedAt={draft.startedAt} />}
      <p className="muted">Tick a set to log it, and again to undo. Tap its number to mark it as a warm-up.</p>
      {draft.exercises.map((item) => (
        <ExerciseCard
          key={item.exercise.id}
          workoutId={draft.workoutId}
          item={item}
          onSetsChange={(update) => changeSets(item.exercise.id, update)}
          restSeconds={restSecondsFor(item)}
          onLogged={(setKey) => startRest(item, setKey)}
          onUnlogged={stopRestFrom}
          onRemove={() =>
            setDraft((d) => ({
              ...d,
              exercises: d.exercises.filter((e) => e.exercise.id !== item.exercise.id),
            }))
          }
        />
      ))}
      {picking ? (
        <ExercisePicker onPick={addExercise} onClose={() => setPicking(false)} />
      ) : (
        <button type="button" className="wide" onClick={() => setPicking(true)}>
          + Add exercise
        </button>
      )}
      {error && <p className="error">{error}</p>}
      {lastSetAt ? (
        <section className="card notice" aria-label="Finish time">
          <p>
            Your last set was at {formatTime(lastSetAt)}, {minutesSince(lastSetAt)} minutes ago. When
            did you finish?
          </p>
          <button type="button" className="primary wide" disabled={busy} onClick={() => finishAt(lastSetAt)}>
            At {formatTime(lastSetAt)}, the last set
          </button>
          <button type="button" className="wide" disabled={busy} onClick={() => finishAt()}>
            Now
          </button>
          <button type="button" className="quiet wide" disabled={busy} onClick={() => setLastSetAt(null)}>
            Cancel
          </button>
        </section>
      ) : (
        <button type="button" className="primary wide" disabled={busy || logged === 0} onClick={finish}>
          Finish workout
        </button>
      )}
      <button type="button" className="danger wide" disabled={busy} onClick={discard}>
        Discard workout
      </button>
      {draft.rest && (
        // The key gives each set's rest a fresh timer.
        <RestTimer
          key={draft.rest.setKey}
          endsAt={draft.rest.endsAt}
          onAdjust={adjustRest}
          onClose={stopRest}
        />
      )}
    </>
  )
}
