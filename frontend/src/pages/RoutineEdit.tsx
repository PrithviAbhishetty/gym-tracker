import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import {
  createRoutine,
  deleteRoutine,
  errorMessage,
  replaceRoutine,
  type Exercise,
  type Routine,
  type Targets,
} from '../api'
import { ExercisePicker } from '../components/ExercisePicker'
import { CountField, DistanceField, MinutesField, RestField, WeightField } from '../components/fields'
import { useSettings } from '../settings'
import { useFetch } from '../useFetch'

type Item = Routine['exercises'][number]

const emptyTargets: Targets = {
  target_sets: null,
  target_reps: null,
  target_weight_kg: null,
  target_distance_m: null,
  target_duration_s: null,
  rest_seconds: null,
}

const newItem = (exercise: Exercise): Item =>
  exercise.kind === 'cardio'
    ? { ...emptyTargets, exercise, target_duration_s: 600 }
    : { ...emptyTargets, exercise, target_sets: 3, target_reps: 8, rest_seconds: 90 }

export function NewRoutine() {
  return <RoutineForm />
}

export function EditRoutine() {
  const { id } = useParams()
  const { data: routine, error } = useFetch<Routine>(`/routines/${id}`)
  if (error) return <p className="error">{error}</p>
  // The form copies the routine into its own state, so wait until it's loaded.
  return routine ? <RoutineForm routine={routine} /> : <p className="muted">Loading…</p>
}

function RoutineForm({ routine }: { routine?: Routine }) {
  const navigate = useNavigate()
  const [name, setName] = useState(routine?.name ?? '')
  const [items, setItems] = useState<Item[]>(routine?.exercises ?? [])
  const [picking, setPicking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const change = (index: number, changes: Partial<Targets>) =>
    setItems(items.map((item, i) => (i === index ? { ...item, ...changes } : item)))

  function move(index: number, by: 1 | -1) {
    const next = [...items]
    const [item] = next.splice(index, 1)
    next.splice(index + by, 0, item)
    setItems(next)
  }

  function add(exercise: Exercise) {
    setPicking(false)
    if (!items.some((item) => item.exercise.id === exercise.id)) {
      setItems([...items, newItem(exercise)])
    }
  }

  async function submit(action: () => Promise<unknown>) {
    setBusy(true)
    try {
      await action()
      navigate('/routines')
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }

  function save() {
    const data = {
      name,
      notes: routine?.notes ?? null,
      exercises: items.map(({ exercise, ...targets }) => ({ ...targets, exercise_id: exercise.id })),
    }
    submit(() => (routine ? replaceRoutine(routine.id, data) : createRoutine(data)))
  }

  function remove(id: number) {
    if (confirm('Delete this routine? Past workouts are kept.')) submit(() => deleteRoutine(id))
  }

  return (
    <>
      <h1>{routine ? 'Edit routine' : 'New routine'}</h1>
      <input
        aria-label="Routine name"
        placeholder="Name, e.g. Push"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      {items.map((item, i) => (
        <section className="card" key={item.exercise.id} aria-label={item.exercise.name}>
          <div className="row between">
            <h2>{item.exercise.name}</h2>
            <div className="row">
              <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>
                ↑
              </button>
              <button
                type="button"
                aria-label="Move down"
                disabled={i === items.length - 1}
                onClick={() => move(i, 1)}
              >
                ↓
              </button>
              <button
                type="button"
                aria-label="Remove exercise"
                onClick={() => setItems(items.filter((_, j) => j !== i))}
              >
                ×
              </button>
            </div>
          </div>
          <TargetFields item={item} onChange={(changes) => change(i, changes)} />
        </section>
      ))}
      {picking ? (
        <ExercisePicker onPick={add} onClose={() => setPicking(false)} />
      ) : (
        <button type="button" className="wide" onClick={() => setPicking(true)}>
          + Add exercise
        </button>
      )}
      {error && <p className="error">{error}</p>}
      <button type="button" className="primary wide" disabled={busy || !name.trim()} onClick={save}>
        Save routine
      </button>
      {routine && (
        <button type="button" className="danger wide" disabled={busy} onClick={() => remove(routine.id)}>
          Delete routine
        </button>
      )}
    </>
  )
}

type TargetProps = { item: Item; onChange: (changes: Partial<Targets>) => void }

function TargetFields({ item, onChange }: TargetProps) {
  const { unit } = useSettings()
  if (item.exercise.kind === 'cardio') {
    return (
      <div className="targets">
        <span>Distance (km)</span>
        <DistanceField
          value={item.target_distance_m}
          onChange={(target_distance_m) => onChange({ target_distance_m })}
        />
        <span>Time (min)</span>
        <MinutesField
          value={item.target_duration_s}
          onChange={(target_duration_s) => onChange({ target_duration_s })}
        />
      </div>
    )
  }
  return (
    <div className="targets">
      <span>Sets</span>
      <CountField
        label="sets"
        value={item.target_sets}
        onChange={(target_sets) => onChange({ target_sets })}
      />
      <span>Reps</span>
      <CountField
        label="reps"
        value={item.target_reps}
        onChange={(target_reps) => onChange({ target_reps })}
      />
      <span>Weight ({unit})</span>
      <WeightField
        value={item.target_weight_kg}
        onChange={(target_weight_kg) => onChange({ target_weight_kg })}
      />
      <span>Rest (seconds)</span>
      <RestField value={item.rest_seconds} onChange={(rest_seconds) => onChange({ rest_seconds })} />
    </div>
  )
}
