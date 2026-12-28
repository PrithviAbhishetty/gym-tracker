import { useState } from 'react'
import { createExercise, errorMessage, type Exercise } from '../api'
import { muscleList } from '../muscles'
import { useFetch } from '../useFetch'

type Props = { onPick: (exercise: Exercise) => void; onClose: () => void }

/** Search the exercise list, or add a new exercise if it isn't there. */
export function ExercisePicker({ onPick, onClose }: Props) {
  const { data: exercises, error } = useFetch<Exercise[]>('/exercises')
  const [search, setSearch] = useState('')
  const [createError, setCreateError] = useState('')

  const name = search.trim()
  const matches = exercises?.filter((e) => e.name.toLowerCase().includes(name.toLowerCase())) ?? []
  const exists = matches.some((e) => e.name.toLowerCase() === name.toLowerCase())

  async function create(kind: Exercise['kind']) {
    try {
      onPick(await createExercise({ name, kind }))
    } catch (e) {
      setCreateError(errorMessage(e))
    }
  }

  return (
    <section className="card">
      <div className="row">
        <input
          autoFocus
          aria-label="Search exercises"
          placeholder="Search exercises"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button type="button" onClick={onClose}>
          Cancel
        </button>
      </div>
      {(error || createError) && <p className="error">{error || createError}</p>}
      <div className="picker-list">
        {matches.map((exercise) => (
          <button type="button" key={exercise.id} onClick={() => onPick(exercise)}>
            {exercise.name}
            <span className="muted">{muscleList(exercise.primary_muscles)}</span>
          </button>
        ))}
      </div>
      {exercises && name && !exists && (
        <div className="row">
          <button type="button" onClick={() => create('strength')}>
            Add “{name}” (strength)
          </button>
          <button type="button" onClick={() => create('cardio')}>
            Add as cardio
          </button>
        </div>
      )}
    </section>
  )
}
