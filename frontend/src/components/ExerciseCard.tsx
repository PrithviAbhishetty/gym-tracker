import { useRef, useState } from 'react'
import { ApiError, deleteSet, errorMessage, logSet, updateSet, type SetInput } from '../api'
import { newSet, type DraftExercise, type DraftSet } from '../draft'
import { useSettings } from '../settings'
import { formatDuration } from '../units'
import { SetRow } from './SetRow'

type Props = {
  workoutId: number
  item: DraftExercise
  // Takes a function, so two quick changes can't overwrite each other.
  onSetsChange: (update: (sets: DraftSet[]) => DraftSet[]) => void
  restSeconds: number
  onLogged: (setKey: string) => void
  onUnlogged: (setKey: string) => void
  onRemove: () => void
}

export function ExerciseCard(props: Props) {
  const { workoutId, item, onSetsChange, restSeconds, onLogged, onUnlogged, onRemove } = props
  const { unit } = useSettings()
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [error, setError] = useState('')
  const lastTick = useRef({ key: '', time: 0 })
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
        onLogged(set.key)
      } else {
        await updateSet(set.savedId, values)
        change(set.key, { edited: false })
      }
    })

  async function deleteSaved(set: DraftSet) {
    if (set.savedId === null) return
    try {
      await deleteSet(set.savedId)
    } catch (e) {
      // 404 means it's already gone, e.g. the reply to an earlier try got lost.
      if (!(e instanceof ApiError && e.status === 404)) throw e
    }
    onUnlogged(set.key)
  }

  /** Deletes the saved set but keeps the row, ready to be ticked again. */
  const unlog = (set: DraftSet) =>
    withBusy(set.key, async () => {
      // The tick only changes once the server agrees, so a failure leaves it on.
      await deleteSaved(set)
      change(set.key, { savedId: null, edited: false })
    })

  const remove = (set: DraftSet) =>
    withBusy(set.key, async () => {
      await deleteSaved(set)
      onSetsChange((sets) => sets.filter((s) => s.key !== set.key))
    })

  function addSet() {
    const last = item.sets.at(-1)
    const empty = { weight_kg: null, reps: null, distance_m: null, duration_s: null }
    onSetsChange((sets) => [...sets, newSet(last ?? empty)])
  }

  const restSource = item.restChanged
    ? 'changed for this workout'
    : item.restSeconds !== null
      ? 'from your routine'
      : 'your default'

  /** Ticks or unticks, unless this is the second half of a double tap, which
   * would undo the first. */
  function tick(set: DraftSet, action: (set: DraftSet) => void) {
    const { key, time } = lastTick.current
    if (key === set.key && Date.now() - time < 500) return
    lastTick.current = { key: set.key, time: Date.now() }
    action(set)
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
      {restSeconds > 0 && (
        <p className="muted">
          Rest {formatDuration(restSeconds)} · {restSource}
        </p>
      )}
      <div className="set-row set-head muted" aria-hidden>
        <span>Set</span>
        <span>{cardio ? 'km' : unit}</span>
        <span>{cardio ? 'min' : 'Reps'}</span>
      </div>
      {item.sets.map((set, i) => (
        <SetRow
          key={set.key}
          label={labels[i]}
          set={set}
          cardio={cardio}
          busy={busyKey !== null}
          onChange={(changes) => change(set.key, { ...changes, edited: set.savedId !== null })}
          onLog={() => tick(set, log)}
          onUnlog={() => tick(set, unlog)}
          onRemove={() => remove(set)}
        />
      ))}
      {error && <p className="error">{error}</p>}
      <button type="button" className="wide add-set" onClick={addSet}>
        + Add set
      </button>
    </section>
  )
}
