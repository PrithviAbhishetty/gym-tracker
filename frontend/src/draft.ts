// The workout in progress: what's on screen, including sets not ticked yet.
// Kept in localStorage so a refresh (or a locked phone) doesn't lose it.
import type { Exercise, PlannedExercise, SetInput, SetValues, Workout } from './api'

export type DraftSet = SetInput & {
  key: string // a stable identity for React, since unsaved sets have no id
  savedId: number | null // null until ticked
  edited: boolean // changed since it was saved
}
export type DraftExercise = {
  exercise: Exercise
  restSeconds: number | null // null: use the default from Settings
  restChanged?: boolean // adjusted during this workout
  sets: DraftSet[]
}
export type Rest = {
  // A clock time, not a countdown, so it stays right while the phone sleeps.
  endsAt: number
  setKey: string // the set that started it, so unticking that set can stop it
  exerciseId: number
}
export type Draft = {
  workoutId: number
  title: string
  exercises: DraftExercise[]
  startedAt?: string // missing in drafts saved by older versions
  rest?: Rest | null
}

const STORAGE_KEY = 'gym-tracker:workout'

export function loadDraft(): Draft | null {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
  } catch {
    return null
  }
}
export const saveDraft = (draft: Draft) => localStorage.setItem(STORAGE_KEY, JSON.stringify(draft))
export const clearDraft = () => localStorage.removeItem(STORAGE_KEY)

let nextKey = 0
export const newSet = (values: SetValues, isWarmup = false): DraftSet => ({
  weight_kg: values.weight_kg,
  reps: values.reps,
  distance_m: values.distance_m,
  duration_s: values.duration_s,
  is_warmup: isWarmup,
  key: `${Date.now()}-${nextKey++}`,
  savedId: null,
  edited: false,
})

/** An exercise added by hand, with sensible starting values. */
export function newExercise(exercise: Exercise): DraftExercise {
  const cardio = exercise.kind === 'cardio'
  return {
    exercise,
    restSeconds: null,
    sets: [
      newSet({
        weight_kg: null,
        reps: cardio ? null : 8,
        distance_m: null,
        duration_s: cardio ? 600 : null,
      }),
    ],
  }
}

export const draftFromPlan = (workout: Workout, plan: PlannedExercise[]): Draft => ({
  workoutId: workout.id,
  title: workout.routine_name ?? 'Workout',
  startedAt: workout.started_at,
  exercises: plan.map((item) => ({
    exercise: item.exercise,
    restSeconds: item.rest_seconds,
    sets: item.sets.map((values) => newSet(values)),
  })),
})

/** Rebuilds a draft from saved sets, to continue a workout on another device. */
export const draftFromWorkout = (workout: Workout): Draft => ({
  workoutId: workout.id,
  title: workout.routine_name ?? 'Workout',
  startedAt: workout.started_at,
  exercises: workout.exercises.map(({ exercise, sets }) => ({
    exercise,
    restSeconds: null,
    sets: sets.map((set) => ({ ...newSet(set, set.is_warmup), savedId: set.id })),
  })),
})
