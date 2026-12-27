import { useState } from 'react'
import { useParams } from 'react-router'
import { WorkoutList } from '../components/WorkoutList'
import { useLaptop } from '../useScreen'
import { WorkoutDetail } from './WorkoutDetail'

/** /history and /history/:id. A phone shows one or the other; a laptop both. */
export function History() {
  const { id } = useParams()
  const laptop = useLaptop()
  // Bumped when the open workout changes, so the list beside it catches up.
  const [changes, setChanges] = useState(0)
  const changed = () => setChanges((n) => n + 1)

  const list = (
    <>
      <h1>History</h1>
      <WorkoutList limit={200} refresh={changes} />
    </>
  )
  if (!laptop) return id ? <WorkoutDetail id={id} /> : list
  return (
    <div className="split">
      <div className="pane">{list}</div>
      <div className="pane">
        {id ? (
          <WorkoutDetail key={id} id={id} onChanged={changed} />
        ) : (
          <p className="muted placeholder">Pick a workout to see it here.</p>
        )}
      </div>
    </div>
  )
}
