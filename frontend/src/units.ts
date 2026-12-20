// Mirrors backend/app/units.py. The API only speaks kg; convert at the edges.

export type Unit = 'kg' | 'lb'

const KG_PER_LB = 0.45359237

export const toKg = (value: number, unit: Unit) => (unit === 'kg' ? value : value * KG_PER_LB)
export const fromKg = (kg: number, unit: Unit) => (unit === 'kg' ? kg : kg / KG_PER_LB)

/** The smallest change you can usually load on a bar. */
export const weightStep = (unit: Unit) => (unit === 'kg' ? 2.5 : 5)

/** At most 2 decimals, without trailing zeros: 62.5, 60, 132.28 */
export const tidy = (value: number) => String(Math.round(value * 100) / 100)

export function formatWeight(kg: number | null, unit: Unit) {
  return kg === null ? 'Bodyweight' : `${tidy(fromKg(kg, unit))} ${unit}`
}

export function formatVolume(kg: number, unit: Unit) {
  return `${Math.round(fromKg(kg, unit)).toLocaleString()} ${unit}`
}

/** 95 -> "1:35" */
export function formatDuration(seconds: number) {
  const s = Math.max(0, Math.round(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
