// Typed client for the backend. These types mirror backend/app/schemas.py.
import type { Difficulty, Equipment, Muscle } from './muscles'
import type { Unit } from './units'

export type Settings = { preferred_unit: Unit; default_rest_seconds: number }

export type Exercise = {
  id: number
  name: string
  kind: 'strength' | 'cardio'
  difficulty: Difficulty | null
  primary_muscles: Muscle[]
  secondary_muscles: Muscle[]
  equipment: Equipment[]
  is_custom: boolean
}

/** One exercise with its whole guide. */
export type ExerciseDetail = Exercise & {
  how_to: string | null
  form_tips: string[]
  common_mistakes: string[]
  injury_risks: string[]
  variations: { exercise: Exercise; note: string }[]
  trained: boolean
}

export type Targets = {
  target_sets: number | null
  target_reps: number | null
  target_weight_kg: number | null
  target_distance_m: number | null
  target_duration_s: number | null
  rest_seconds: number | null
}
export type Routine = {
  id: number
  name: string
  notes: string | null
  exercises: (Targets & { exercise: Exercise })[]
}
export type RoutineInput = {
  name: string
  notes: string | null
  exercises: (Targets & { exercise_id: number })[]
}

export type SetValues = {
  weight_kg: number | null
  reps: number | null
  distance_m: number | null
  duration_s: number | null
}
export type SetInput = SetValues & { is_warmup: boolean }
export type LoggedSet = SetInput & {
  id: number
  exercise_id: number
  set_number: number
  logged_at: string | null // null for sets logged before this was recorded
}

export type WorkoutSummary = {
  id: number
  started_at: string
  ended_at: string | null
  routine_name: string | null
  set_count: number
  volume_kg: number
  last_set_at: string | null
}
export type Workout = WorkoutSummary & {
  notes: string | null
  exercises: { exercise: Exercise; sets: LoggedSet[] }[]
}
export type PlannedExercise = {
  exercise: Exercise
  rest_seconds: number | null
  sets: SetValues[]
}

export const BODY_SITES = [
  'neck',
  'shoulders',
  'chest',
  'waist',
  'hips',
  'left_arm',
  'right_arm',
  'left_quad',
  'right_quad',
  'left_calf',
  'right_calf',
] as const
export type BodySite = (typeof BODY_SITES)[number]

// Dates here are plain days, "2026-12-20", with no time or timezone.
export type BodyWeight = { id: number; measured_on: string; weight_kg: number }
export type Measurement = {
  id: number
  measured_on: string
  site: BodySite
  circumference_cm: number
}

export type Range = '4w' | '12w' | 'all'

export type ProgressPoint = {
  workout_id: number
  date: string
  top_weight_kg: number | null
  top_reps: number | null
  e1rm_kg: number | null
  volume_kg: number
  is_pr: boolean
  body_weight_kg: number | null
  relative_strength: number | null
  distance_m: number | null
  duration_s: number | null
  pace_s_per_km: number | null
}
export type ExerciseProgress = {
  exercise: Exercise
  points: ProgressPoint[]
  summary: {
    current_e1rm_kg: number
    change_kg: number
    change_percent: number
    best_e1rm_kg: number
  } | null
}
export type WeekTotal = {
  week_start: string
  workouts: number
  sets: number
  volume_kg: number
}
export type PersonalRecord = {
  workout_id: number
  date: string
  exercise: Exercise
  weight_kg: number
  reps: number
  e1rm_kg: number
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => {
    // fetch only throws when there was no answer at all. Status 0 stands for that.
    throw new ApiError(0, "Can't reach the server. Check your connection and try again.")
  })
  if (!response.ok) {
    // Our own errors are { detail: "message" }. FastAPI's validation errors
    // use a list there, and a dead backend sends no JSON at all.
    const detail = (await response.json().catch(() => null))?.detail
    const message = typeof detail === 'string' ? detail : detail?.[0]?.msg
    throw new ApiError(response.status, message ?? `The server had a problem (${response.status}). Try again.`)
  }
  return response.status === 204 ? (undefined as T) : response.json()
}

export const get = <T>(path: string) => request<T>('GET', path)

export const updateSettings = (changes: Partial<Settings>) =>
  request<Settings>('PATCH', '/settings', changes)

export const createExercise = (data: Pick<Exercise, 'name' | 'kind'>) =>
  request<Exercise>('POST', '/exercises', data)

export const createRoutine = (data: RoutineInput) => request<Routine>('POST', '/routines', data)
export const replaceRoutine = (id: number, data: RoutineInput) =>
  request<Routine>('PUT', `/routines/${id}`, data)
export const deleteRoutine = (id: number) => request<void>('DELETE', `/routines/${id}`)

export const startWorkout = (routineId: number | null) =>
  request<{ workout: Workout; plan: PlannedExercise[] }>('POST', '/workouts', {
    routine_id: routineId,
  })
export const finishWorkout = (id: number, endedAt = new Date().toISOString()) =>
  request<Workout>('PATCH', `/workouts/${id}`, { ended_at: endedAt })
export const updateWorkoutTimes = (id: number, times: { started_at?: string; ended_at?: string }) =>
  request<Workout>('PATCH', `/workouts/${id}`, times)
export const deleteWorkout = (id: number) => request<void>('DELETE', `/workouts/${id}`)

export const logSet = (workoutId: number, exerciseId: number, set: SetInput) =>
  request<LoggedSet>('POST', `/workouts/${workoutId}/sets`, { exercise_id: exerciseId, ...set })
export const updateSet = (id: number, set: SetInput) =>
  request<LoggedSet>('PATCH', `/sets/${id}`, set)
export const deleteSet = (id: number) => request<void>('DELETE', `/sets/${id}`)

export const logBodyWeight = (data: Omit<BodyWeight, 'id'>) =>
  request<BodyWeight>('POST', '/body/weights', data)
export const deleteBodyWeight = (id: number) => request<void>('DELETE', `/body/weights/${id}`)
export const logMeasurements = (data: Omit<Measurement, 'id'>[]) =>
  request<Measurement[]>('POST', '/body/measurements', data)
export const deleteMeasurement = (id: number) => request<void>('DELETE', `/body/measurements/${id}`)

export const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : 'Something went wrong'
