// Steppers that show friendly units but read and write the API's units.
import { useSettings } from '../settings'
import { fromKg, toKg, weightStep } from '../units'
import { Stepper } from './Stepper'

type FieldProps = { value: number | null; onChange: (value: number | null) => void }

export function WeightField({ value, onChange }: FieldProps) {
  const { unit } = useSettings()
  return (
    <Stepper
      label={`weight (${unit})`}
      placeholder="BW"
      step={weightStep(unit)}
      value={value === null ? null : fromKg(value, unit)}
      onChange={(v) => onChange(v === null ? null : toKg(v, unit))}
    />
  )
}

/** Whole numbers from 1: reps and sets. */
export function CountField({ label, value, onChange }: FieldProps & { label: string }) {
  return (
    <Stepper
      label={label}
      step={1}
      min={1}
      value={value}
      onChange={(v) => onChange(v === null ? null : Math.round(v))}
    />
  )
}

export function DistanceField({ value, onChange }: FieldProps) {
  return (
    <Stepper
      label="distance (km)"
      step={0.1}
      value={value === null ? null : value / 1000}
      onChange={(km) => onChange(km ? Math.round(km * 1000) : null)}
    />
  )
}

export function MinutesField({ value, onChange }: FieldProps) {
  return (
    <Stepper
      label="time (min)"
      step={1}
      value={value === null ? null : value / 60}
      onChange={(minutes) => onChange(minutes ? Math.round(minutes * 60) : null)}
    />
  )
}

/** Left empty, an exercise uses the default rest, shown in grey. */
export function RestField({ value, onChange }: FieldProps) {
  const { defaultRestSeconds } = useSettings()
  return (
    <Stepper
      label="rest (seconds)"
      step={15}
      startFrom={defaultRestSeconds}
      placeholder={String(defaultRestSeconds)}
      value={value}
      onChange={(v) => onChange(v === null ? null : Math.round(v))}
    />
  )
}
