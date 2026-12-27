import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { errorMessage, startWorkout, type Routine } from '../api'
import { ForgottenWorkout } from '../components/ForgottenWorkout'
import { WorkoutList } from '../components/WorkoutList'
import { draftFromPlan, loadDraft, saveDraft } from '../draft'
import { useFetch } from '../useFetch'

export function Home() {
  const navigate = useNavigate()
  const { data: routines, error: loadError } = useFetch<Routine[]>('/routines')
  const [draft] = useState(loadDraft)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function start(routineId: number | null) {
    setBusy(true)
    try {
      const { workout, plan } = await startWorkout(routineId)
      saveDraft(draftFromPlan(workout, plan))
      navigate('/workout')
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }

  return (
    <>
      <h1>Gym Tracker</h1>
      <div className="two-col">
        <div className="stack">
          <ForgottenWorkout />
          {draft ? (
            <Link className="button primary wide" to="/workout">
              Resume {draft.title}
            </Link>
          ) : (
            <section className="card">
              <h2>Start workout</h2>
              {routines?.map((routine) => (
                <button
                  type="button"
                  className="primary wide"
                  key={routine.id}
                  disabled={busy}
                  onClick={() => start(routine.id)}
                >
                  {routine.name}
                </button>
              ))}
              <button type="button" className="wide" disabled={busy} onClick={() => start(null)}>
                Empty workout
              </button>
            </section>
          )}
          {(error || loadError) && <p className="error">{error || loadError}</p>}
        </div>
        <div className="stack">
          <h2>Recent</h2>
          <WorkoutList limit={5} />
        </div>
      </div>
    </>
  )
}
