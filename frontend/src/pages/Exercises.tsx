import type { ReactNode } from 'react'
import { NavLink, useSearchParams } from 'react-router'
import type { Exercise } from '../api'
import { Toggle } from '../components/Toggle'
import {
  DIFFICULTIES,
  difficultyName,
  EQUIPMENT_NAMES,
  equipmentList,
  MUSCLE_GROUPS,
  MUSCLE_NAMES,
  muscleList,
  type Equipment,
} from '../muscles'
import { plural } from '../units'
import { useFetch } from '../useFetch'
import { useLaptop } from '../useScreen'

const levels = [['', 'All'], ...DIFFICULTIES] as const

/**
 * /exercises, and with a detail /exercises/:id. A phone shows one or the other;
 * a laptop shows both. The filters live in the address (?muscle=chest&...), so
 * going back to the list, or following a variation, keeps them.
 */
export function Exercises({ detail }: { detail?: ReactNode }) {
  const laptop = useLaptop()
  const [params, setParams] = useSearchParams()
  const filters = {
    q: params.get('q') ?? '',
    muscle: params.get('muscle') ?? '',
    equipment: params.get('equipment') ?? '',
    difficulty: params.get('difficulty') ?? '',
  }
  // Only send the filters that are set.
  const query = new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString()
  const { data: exercises, error, loading } = useFetch<Exercise[]>(`/exercises?${query}`, {
    keepPrevious: true,
  })
  if (detail && !laptop) return detail

  function set(name: keyof typeof filters, value: string) {
    // Start from the address itself: two quick changes in a row (clear the
    // search, pick a muscle) could otherwise both start from the same old one.
    const next = new URLSearchParams(window.location.search)
    if (value) next.set(name, value)
    else next.delete(name)
    setParams(next, { replace: true }) // typing shouldn't fill up the back button
  }
  const filtered = Object.values(filters).some(Boolean)

  const list = (
    <>
      <h1>Exercises</h1>
      <input
        type="search"
        aria-label="Search exercises"
        placeholder="Search exercises"
        value={filters.q}
        onChange={(e) => set('q', e.target.value)}
      />
      <div className="filters">
        <select aria-label="Muscle" value={filters.muscle} onChange={(e) => set('muscle', e.target.value)}>
          <option value="">Any muscle</option>
          {MUSCLE_GROUPS.map(([group, muscles]) => (
            <optgroup key={group} label={group}>
              {muscles.map((m) => (
                <option key={m} value={m}>
                  {MUSCLE_NAMES[m]}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <select
          aria-label="Equipment"
          value={filters.equipment}
          onChange={(e) => set('equipment', e.target.value)}
        >
          <option value="">Any equipment</option>
          {(Object.entries(EQUIPMENT_NAMES) as [Equipment, string][]).map(([value, name]) => (
            <option key={value} value={value}>
              {name}
            </option>
          ))}
        </select>
      </div>
      <Toggle
        label="Difficulty"
        options={levels}
        value={filters.difficulty as (typeof levels)[number][0]}
        onChange={(value) => set('difficulty', value)}
      />
      {error && <p className="error">{error}</p>}
      {exercises && (
        <p className="row between muted" aria-live="polite">
          {plural(exercises.length, 'exercise')}
          {filtered && (
            <button type="button" className="quiet" onClick={() => setParams({}, { replace: true })}>
              Clear filters
            </button>
          )}
        </p>
      )}
      <ul className={loading ? 'list stale' : 'list'}>
        {exercises?.map((exercise) => (
          <li key={exercise.id}>
            <NavLink to={{ pathname: `/exercises/${exercise.id}`, search: params.toString() }}>
              <span className="row between">
                <strong>{exercise.name}</strong>
                {exercise.difficulty && <span className="badge">{difficultyName(exercise.difficulty)}</span>}
              </span>
              <span className="muted">
                {/* When filtering by a muscle, say if this one only helps. */}
                {muscleList(exercise.primary_muscles) || 'Your own exercise'}
                {filters.muscle &&
                  !exercise.primary_muscles.includes(filters.muscle as Exercise['primary_muscles'][number]) &&
                  ` · also ${MUSCLE_NAMES[filters.muscle as keyof typeof MUSCLE_NAMES].toLowerCase()}`}
                {exercise.equipment.length > 0 && ` · ${equipmentList(exercise.equipment)}`}
              </span>
            </NavLink>
          </li>
        ))}
      </ul>
      {exercises?.length === 0 && <p className="muted">No exercises match. Try fewer filters.</p>}
    </>
  )
  if (!laptop) return list
  return (
    <div className="split">
      <div className="pane">{list}</div>
      <div className="pane">{detail ?? <p className="muted placeholder">Pick an exercise to see how to do it.</p>}</div>
    </div>
  )
}
