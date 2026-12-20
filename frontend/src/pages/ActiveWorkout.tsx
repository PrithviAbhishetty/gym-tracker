import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { ApiError, deleteWorkout, errorMessage, finishWorkout, get, type Exercise } from '../api'
import { ExerciseCard } from '../components/ExerciseCard'
import { ExercisePicker } from '../components/ExercisePicker'
import { RestTimer } from '../components/RestTimer'
import { clearDraft, loadDraft, newExercise, saveDraft, type Draft, type DraftSet } from '../draft'

export function ActiveWorkout() {
  const [draft] = useState(loadDraft)
  return draft ? <Logger initial={draft} /> : <Navigate to="/" replace />
}

function Logger({ initial }: { initial: Draft }) {
  const navigate = useNavigate()
  const [draft, setDraft] = useState(initial)
  const [picking, setPicking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => saveDraft(draft), [draft])

  // The workout may have been deleted elsewhere, e.g. by reseeding the database.
  useEffect(() => {
    get(`/workouts/${initial.workoutId}`).catch((e) => {
      if (e instanceof ApiError && e.status === 404) {
        clearDraft()
        navigate('/', { replace: true })
      }
    })
  }, [initial.workoutId, navigate])

  const setRestEndsAt = (restEndsAt: number | null) => setDraft((d) => ({ ...d, restEndsAt }))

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

  function finish() {
    const warning = `${unsaved} set(s) aren't ticked and won't be saved. Finish anyway?`
    if (unsaved > 0 && !confirm(warning)) return
    leave(() => finishWorkout(draft.workoutId), `/history/${draft.workoutId}`)
  }

  function discard() {
    if (!confirm('Delete this workout and everything logged in it?')) return
    leave(() => deleteWorkout(draft.workoutId), '/')
  }

  return (
    <>
      <h1>{draft.title}</h1>
      <p className="muted">Tick a set to log it. Tap its number to mark it as a warm-up.</p>
      {draft.exercises.map((item) => (
        <ExerciseCard
          key={item.exercise.id}
          workoutId={draft.workoutId}
          item={item}
          onSetsChange={(update) => changeSets(item.exercise.id, update)}
          onLogged={() =>
            setRestEndsAt(item.restSeconds ? Date.now() + item.restSeconds * 1000 : null)
          }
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
      <button type="button" className="primary wide" disabled={busy || logged === 0} onClick={finish}>
        Finish workout
      </button>
      <button type="button" className="danger wide" disabled={busy} onClick={discard}>
        Discard workout
      </button>
      {draft.restEndsAt !== null && (
        // The key gives each rest a fresh timer.
        <RestTimer key={draft.restEndsAt} endsAt={draft.restEndsAt} onChange={setRestEndsAt} />
      )}
    </>
  )
}
