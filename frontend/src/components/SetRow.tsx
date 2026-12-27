import type { SetInput } from '../api'
import type { DraftSet } from '../draft'
import { CountField, DistanceField, MinutesField, WeightField } from './fields'

type Props = {
  label: string
  set: DraftSet
  cardio: boolean
  busy: boolean
  onChange: (changes: Partial<SetInput>) => void
  onLog: () => void
  onUnlog: () => void
  onRemove: () => void
}

export function SetRow({ label, set, cardio, busy, onChange, onLog, onUnlog, onRemove }: Props) {
  const saved = set.savedId !== null && !set.edited
  const complete = cardio ? set.distance_m !== null || set.duration_s !== null : set.reps !== null

  return (
    <div
      className={saved ? 'set-row saved' : 'set-row'}
      // Enter in the weight or reps box ticks the set, for logging from a keyboard.
      onKeyDown={(e) => {
        if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement)) return
        e.preventDefault()
        if (!saved && complete && !busy) onLog()
      }}
    >
      <button
        type="button"
        className="set-label"
        aria-label={`Set ${label}, warm-up`}
        aria-pressed={set.is_warmup}
        onClick={() => onChange({ is_warmup: !set.is_warmup })}
      >
        {label}
      </button>
      {cardio ? (
        <>
          <DistanceField value={set.distance_m} onChange={(distance_m) => onChange({ distance_m })} />
          <MinutesField value={set.duration_s} onChange={(duration_s) => onChange({ duration_s })} />
        </>
      ) : (
        <>
          <WeightField value={set.weight_kg} onChange={(weight_kg) => onChange({ weight_kg })} />
          <CountField label="reps" value={set.reps} onChange={(reps) => onChange({ reps })} />
        </>
      )}
      <button
        type="button"
        className="tick"
        aria-label={saved ? 'Untick set' : set.edited ? 'Save changes' : 'Log set'}
        aria-pressed={saved}
        disabled={busy || (!saved && !complete)}
        onClick={saved ? onUnlog : onLog}
      >
        ✓
      </button>
      <button type="button" className="remove" aria-label="Remove set" disabled={busy} onClick={onRemove}>
        ×
      </button>
    </div>
  )
}
