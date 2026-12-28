import { useEffect, useRef, useState } from 'react'
import { Info } from 'lucide-react'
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
import { formatTime, formatVolume, plural } from '../units'

const REST_STEP_SECONDS = 15
// Set once the logging tip has been seen, so it only shows by itself once.
const TIP_SEEN_KEY = 'gym-tracker:tip-seen'

export function ActiveWorkout() {
  const [draft] = useState(loadDraft)
  return draft ? <Logger initial={draft} /> : <Navigate to="/" replace />
}

function Logger({ initial }: { initial: Draft }) {
  const navigate = useNavigate()
  const { defaultRestSeconds, unit } = useSettings()
  const [draft, setDraft] = useState(initial)
  const [picking, setPicking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // Set when finishing long after the last set: offers to use that time instead.
  const [lastSetAt, setLastSetAt] = useState<string | null>(null)
  const askRef = useRef<HTMLElement>(null)
  const [showTip, setShowTip] = useState(() => !localStorage.getItem(TIP_SEEN_KEY))

  useEffect(() => {
    localStorage.setItem(TIP_SEEN_KEY, '1')
  }, [])

  useEffect(() => {
    // On a phone the question appears at the bottom, maybe below the screen.
    if (lastSetAt) askRef.current?.scrollIntoView({
        block: 'nearest',
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      })
  }, [lastSetAt])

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
  const volumeKg = sets
    .filter((s) => s.savedId !== null && !s.is_warmup)
    .reduce((total, s) => total + (s.weight_kg ?? 0) * (s.reps ?? 0), 0)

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
    if (late) {
      stopRest() // you're done resting, and the bar would hide the question
      setLastSetAt(late)
    }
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
      {/* On a phone these boxes vanish (display: contents) and everything is one
          column. On a laptop the side panel sits on the right and stays in view. */}
      <div className="workout-layout">
        <aside className="workout-side" aria-label="This workout">
          {draft.startedAt && <WorkoutTimer startedAt={draft.startedAt} />}
          {showTip ? (
            <p className="muted" id="logging-tip">
              Tick a set to log it, and again to undo. Tap its number to mark it as a warm-up.
              <span className="laptop-only">Or press Enter in a set's boxes to tick it.</span>
            </p>
          ) : (
            <button type="button" className="quiet tip-button" onClick={() => setShowTip(true)}>
              <Info size={16} aria-hidden />
              How to log sets
            </button>
          )}
          <p className="laptop-only">
            {plural(logged, 'set')} logged · {formatVolume(volumeKg, unit)}
          </p>
          {draft.rest && (
            // The key gives each set's rest a fresh timer.
            <RestTimer
              key={draft.rest.setKey}
              endsAt={draft.rest.endsAt}
              onAdjust={adjustRest}
              onClose={stopRest}
            />
          )}
          <div className="workout-end">
            {error && <p className="error">{error}</p>}
            {lastSetAt ? (
              <section ref={askRef} className="card notice" aria-label="Finish time">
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
          </div>
        </aside>
        <div className="workout-main">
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
          <div className="span-all">
            {picking ? (
              <ExercisePicker onPick={addExercise} onClose={() => setPicking(false)} />
            ) : (
              <button type="button" className="wide" onClick={() => setPicking(true)}>
                + Add exercise
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
