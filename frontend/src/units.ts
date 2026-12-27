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

/** 1 -> "1 set", 2 -> "2 sets" */
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

const twoDigits = (n: number) => String(n).padStart(2, '0')

/** 95 -> "1:35", 3700 -> "1:01:40" */
export function formatDuration(seconds: number) {
  const s = Math.max(0, Math.floor(seconds))
  const hours = Math.floor(s / 3600)
  const minutes = Math.floor(s / 60) % 60
  const rest = twoDigits(s % 60)
  return hours > 0 ? `${hours}:${twoDigits(minutes)}:${rest}` : `${minutes}:${rest}`
}

/** "17:42", in the browser's own style */
export const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })

/**
 * A time for <input type="datetime-local">, which wants local time as
 * "2026-12-27T17:42". toISOString() alone would give UTC.
 */
export function toLocalInput(iso: string | Date) {
  const date = new Date(iso)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

/** How long a finished workout took: "52 min" or "1 h 5 min" */
export function formatWorkoutLength(startedAt: string, endedAt: string) {
  const ms = new Date(endedAt).getTime() - new Date(startedAt).getTime()
  const total = Math.max(0, Math.round(ms / 60_000))
  const hours = Math.floor(total / 60)
  return hours > 0 ? `${hours} h ${total % 60} min` : `${total} min`
}

/** An axis or tooltip date: "20 Dec" */
export const formatShortDate = (time: number) =>
  new Date(time).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

/** "2026-12-20" -> midnight that day, local time, as a number for chart axes */
export const dayToTime = (day: string) => new Date(`${day}T00:00`).getTime()

/** "2026-12-20" -> "20 Dec 2026", in the browser's own style */
export function formatDay(day: string) {
  // Without a time, JavaScript reads the date as UTC, which can show up as the
  // day before. Adding one makes it local.
  return new Date(`${day}T00:00`).toLocaleDateString(undefined, { dateStyle: 'medium' })
}
