import { Link } from 'react-router'
import type { Routine } from '../api'
import { useFetch } from '../useFetch'

export function Routines() {
  const { data: routines, error } = useFetch<Routine[]>('/routines')
  return (
    <>
      <h1>Routines</h1>
      {error && <p className="error">{error}</p>}
      <ul className="list">
        {routines?.map((routine) => (
          <li key={routine.id}>
            <Link to={`/routines/${routine.id}`}>
              <strong>{routine.name}</strong>
              <span className="muted">
                {routine.exercises.map((item) => item.exercise.name).join(', ') || 'No exercises'}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <Link className="button primary wide" to="/routines/new">
        + New routine
      </Link>
    </>
  )
}
