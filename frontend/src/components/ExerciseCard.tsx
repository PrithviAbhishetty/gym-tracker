import { useState } from 'react'
import { deleteSet, errorMessage, logSet, updateSet, type SetInput } from '../api'
import { newSet, type DraftExercise, type DraftSet } from '../draft'
import { useSettings } from '../settings'
import { SetRow } from './SetRow'

type Props = {
  workoutId: number
  item: DraftExercise
  // Takes a function, so two quick changes can't overwrite each other.
  onSetsChange: (update: (sets: DraftSet[]) => DraftSet[]) => void
  onLogged: () => void
  onRemove: () => void
}

export function ExerciseCard({ workoutId, item, onSetsChange, onLogged, onRemove }: Props) {
  const { unit } = useSettings()
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [error, setError] = useState('')
  const cardio = item.exercise.kind === 'cardio'

  const change = (key: string, changes: Partial<DraftSet>) =>
    onSetsChange((sets) => sets.map((s) => (s.key === key ? { ...s, ...changes } : s)))

  /** Runs an API call with the row disabled, so a double tap can't log twice. */
  async function withBusy(key: string, action: () => Promise<void>) {
    setBusyKey(key)
    setError('')
    try {
      await action()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusyKey(null)
    }
  }

  const log = (set: DraftSet) =>
    withBusy(set.key, async () => {
      const values: SetInput = {
        weight_kg: set.weight_kg,
        reps: set.reps,
        distance_m: set.distance_m,
        duration_s: set.duration_s,
        is_warmup: set.is_warmup,
      }
      if (set.savedId === null) {
        const saved = await logSet(workoutId, item.exercise.id, values)
        change(set.key, { savedId: saved.id })
        onLogged()
      } else {
        await updateSet(set.savedId, values)
        change(set.key, { edited: false })
      }
    })

  const remove = (set: DraftSet) =>
    withBusy(set.key, async () => {
      if (set.savedId !== null) await deleteSet(set.savedId)
      onSetsChange((sets) => sets.filter((s) => s.key !== set.key))
    })

  function addSet() {
    const last = item.sets.at(-1)
    const empty = { weight_kg: null, reps: null, distance_m: null, duration_s: null }
    onSetsChange((sets) => [...sets, newSet(last ?? empty)])
  }

  // Warm-ups show "W"; the rest count 1, 2, 3...
  const labels = item.sets.map((set, i) =>
    set.is_warmup ? 'W' : String(item.sets.slice(0, i + 1).filter((s) => !s.is_warmup).length),
  )

  return (
    <section className="card" aria-label={item.exercise.name}>
      <div className="row between">
        <h2>{item.exercise.name}</h2>
        {item.sets.every((s) => s.savedId === null) && (
          <button type="button" className="quiet" onClick={onRemove}>
            Remove
          </button>
        )}
      </div>
      <div className="set-row set-head muted" aria-hidden>
        <span>Set</span>
        <span>{cardio ? 'km' : unit}</span>
        <span>{cardio ? 'min' : 'reps'}</span>
      </div>
      {item.sets.map((set, i) => (
        <SetRow
          key={set.key}
          label={labels[i]}
          set={set}
          cardio={cardio}
          busy={busyKey !== null}
          onChange={(changes) => change(set.key, { ...changes, edited: set.savedId !== null })}
          onLog={() => log(set)}
          onRemove={() => remove(set)}
        />
      ))}
      {error && <p className="error">{error}</p>}
      <button type="button" className="wide" onClick={addSet}>
        + Add set
      </button>
    </section>
  )
}
