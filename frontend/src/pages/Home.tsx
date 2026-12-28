import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { errorMessage, startWorkout, type Routine } from '../api'
import { ForgottenWorkout } from '../components/ForgottenWorkout'
import { ChevronRight } from 'lucide-react'
import { Logo } from '../components/Logo'
import { ThisWeek } from '../components/ThisWeek'
import { plural } from '../units'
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
      <h1 className="brand">
        <Logo size={40} />
        GymBuddy
      </h1>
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
              {/* Quiet rows, not solid buttons: several solid buttons would all shout. */}
              {routines?.map((routine) => (
                <button
                  type="button"
                  className="start-row"
                  key={routine.id}
                  disabled={busy}
                  aria-label={routine.name}
                  aria-describedby={`routine-${routine.id}`}
                  onClick={() => start(routine.id)}
                >
                  <strong>{routine.name}</strong>
                  <span className="muted" id={`routine-${routine.id}`}>
                    {plural(routine.exercises.length, 'exercise')}
                  </span>
                  <ChevronRight size={18} aria-hidden />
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
          <ThisWeek />
          <h2 className="section-title">Recent workouts</h2>
          <WorkoutList limit={5} />
        </div>
      </div>
    </>
  )
}
