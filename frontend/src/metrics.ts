// What the exercise chart can show, and how to read each one from a point.
import type { ExerciseProgress, ProgressPoint } from './api'
import { formatDuration, fromKg, tidy, type Unit } from './units'

export type Metric = {
  key: string
  name: string
  unit: string
  hint?: string // shown in the chart title, after the unit
  read: (point: ProgressPoint, unit: Unit) => number | null
  format: (value: number) => string
}

const weight = (kg: number | null, unit: Unit) => (kg === null ? null : fromKg(kg, unit))
const round = (digits: number) => (value: number) =>
  value.toLocaleString(undefined, { maximumFractionDigits: digits })

const strength = (unit: Unit): Metric[] => [
  { key: 'e1rm', name: 'Est. 1RM', unit, read: (p, u) => weight(p.e1rm_kg, u), format: round(1) },
  { key: 'top', name: 'Top set', unit, read: (p, u) => weight(p.top_weight_kg, u), format: tidy },
  { key: 'volume', name: 'Volume', unit, read: (p, u) => weight(p.volume_kg, u), format: round(0) },
  {
    key: 'relative',
    name: 'Relative',
    unit: '× body weight',
    read: (p) => p.relative_strength,
    format: (v) => v.toFixed(2),
  },
]

const bodyweight: Metric[] = [
  { key: 'reps', name: 'Best set', unit: 'reps', read: (p) => p.top_reps, format: tidy },
]

const cardio: Metric[] = [
  {
    key: 'distance',
    name: 'Distance',
    unit: 'km',
    read: (p) => (p.distance_m === null ? null : p.distance_m / 1000),
    format: round(2),
  },
  {
    key: 'pace',
    name: 'Pace',
    unit: 'min per km',
    hint: 'lower is faster',
    read: (p) => p.pace_s_per_km,
    format: (seconds) => formatDuration(Math.round(seconds)),
  },
]

export function metricsFor({ exercise, points }: ExerciseProgress, unit: Unit): Metric[] {
  if (exercise.kind === 'cardio') return cardio
  // Pull-ups and the like have no weight to chart, only reps.
  const weighted = points.some((p) => p.top_weight_kg !== null)
  return weighted || points.length === 0 ? strength(unit) : bodyweight
}
