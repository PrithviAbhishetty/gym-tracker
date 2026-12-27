import { useState } from 'react'
import { updateWorkoutTimes, type Workout } from '../api'
import { clearDraft, loadDraft } from '../draft'
import { toLocalInput } from '../units'
import { useAction } from '../useAction'

type Props = { workout: Workout; onDone: (saved: boolean) => void }

export function EditTimes({ workout, onDone }: Props) {
  const original = {
    start: toLocalInput(workout.started_at),
    end: workout.ended_at ? toLocalInput(workout.ended_at) : '',
  }
  const [start, setStart] = useState(original.start)
  const [end, setEnd] = useState(original.end)
  const { run, busy, error } = useAction()
  // Read once, when the form opens: the time it opened is close enough.
  const [now] = useState(() => toLocalInput(new Date()))

  // The same rules the backend checks, here so you see the problem straight away.
  // The strings compare correctly because they're all in the same format.
  const problem =
    !start
      ? 'Choose a start time.'
      : start > now || end > now
        ? "Times can't be in the future."
        : end && end <= start
          ? 'The finish has to be after the start.'
          : ''

  function save() {
    // Send only what changed: the inputs drop seconds, so resending an
    // unchanged time would still shift it a little.
    const changes: { started_at?: string; ended_at?: string } = {}
    if (start !== original.start) changes.started_at = new Date(start).toISOString()
    if (end && end !== original.end) changes.ended_at = new Date(end).toISOString()
    run(async () => {
      await updateWorkoutTimes(workout.id, changes)
      // Given a finish time, a workout in progress on this device is over.
      if (changes.ended_at && loadDraft()?.workoutId === workout.id) clearDraft()
      onDone(true)
    })
  }

  return (
    <section className="card" aria-label="Edit times">
      <label className="field">
        <span>Started</span>
        <input type="datetime-local" value={start} max={now} onChange={(e) => setStart(e.target.value)} />
      </label>
      <label className="field">
        <span>Finished</span>
        <input type="datetime-local" value={end} min={start} max={now} onChange={(e) => setEnd(e.target.value)} />
      </label>
      {!workout.ended_at && <p className="muted">Leave Finished empty to keep it running.</p>}
      {(problem || error) && <p className="error">{problem || error}</p>}
      <div className="row">
        <button
          type="button"
          className="primary wide"
          disabled={busy || !!problem || (start === original.start && end === original.end)}
          onClick={save}
        >
          Save times
        </button>
        <button type="button" className="wide" disabled={busy} onClick={() => onDone(false)}>
          Cancel
        </button>
      </div>
    </section>
  )
}
