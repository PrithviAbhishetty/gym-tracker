import type { ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import type { Routine } from '../api'
import { useFetch } from '../useFetch'
import { useLaptop } from '../useScreen'

/**
 * /routines, and with an editor /routines/new and /routines/:id.
 * A phone shows the list or the editor; a laptop shows both.
 */
export function Routines({ editor }: { editor?: ReactNode }) {
  const laptop = useLaptop()
  // Fetch again when the address changes: saving or deleting goes back to
  // /routines, and the list should show it.
  const { pathname } = useLocation()
  const { data: routines, error } = useFetch<Routine[]>('/routines', { refresh: pathname })
  if (editor && !laptop) return editor

  const list = (
    <>
      <h1>Routines</h1>
      {error && <p className="error">{error}</p>}
      <ul className="list">
        {routines?.map((routine) => (
          <li key={routine.id}>
            <NavLink to={`/routines/${routine.id}`}>
              <strong>{routine.name}</strong>
              <span className="muted">
                {routine.exercises.map((item) => item.exercise.name).join(', ') || 'No exercises'}
              </span>
            </NavLink>
          </li>
        ))}
      </ul>
      <Link className="button primary wide" to="/routines/new">
        + New routine
      </Link>
    </>
  )
  if (!laptop) return list
  return (
    <div className="split">
      <div className="pane">{list}</div>
      <div className="pane">
        {editor ?? <p className="muted placeholder">Pick a routine to edit it, or make a new one.</p>}
      </div>
    </div>
  )
}
