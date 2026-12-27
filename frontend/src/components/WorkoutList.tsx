import { NavLink } from 'react-router'
import type { WorkoutSummary } from '../api'
import { useSettings } from '../settings'
import { useFetch } from '../useFetch'
import { formatVolume, formatWorkoutLength, plural } from '../units'

const formatDay = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })

export function WorkoutList({ limit, refresh }: { limit: number; refresh?: number }) {
  const { unit } = useSettings()
  const { data: workouts, error } = useFetch<WorkoutSummary[]>(`/workouts?limit=${limit}`, {
    keepPrevious: true,
    refresh,
  })

  if (error) return <p className="error">{error}</p>
  if (!workouts) return <p className="muted">Loading…</p>
  if (workouts.length === 0) return <p className="muted">No workouts yet.</p>
  return (
    <ul className="list">
      {workouts.map((w) => (
        <li key={w.id}>
          {/* NavLink marks the open workout when it's shown alongside. */}
          <NavLink to={`/history/${w.id}`}>
            <strong>{w.routine_name ?? 'Workout'}</strong>
            <span className="muted">
              {formatDay(w.started_at)} ·{' '}
              {w.ended_at ? formatWorkoutLength(w.started_at, w.ended_at) : 'in progress'} ·{' '}
              {plural(w.set_count, 'set')} ·{' '}
              {formatVolume(w.volume_kg, unit)}
            </span>
          </NavLink>
        </li>
      ))}
    </ul>
  )
}
