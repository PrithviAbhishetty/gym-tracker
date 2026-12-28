import type { BodyWeight, WorkoutSummary } from '../api'
import { useSettings } from '../settings'
import { formatVolume, formatWeight } from '../units'
import { useFetch } from '../useFetch'

/** Midnight at the start of this Monday, in local time. */
function startOfWeek() {
  const day = new Date()
  day.setHours(0, 0, 0, 0)
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7)) // getDay() is 0 on Sunday
  return day
}

/** Workouts, volume and the latest weigh-in, at a glance. */
export function ThisWeek() {
  const { unit } = useSettings()
  // A week can't hold more than 50 workouts, so this covers it.
  const { data: workouts } = useFetch<WorkoutSummary[]>('/workouts?limit=50')
  const { data: weights } = useFetch<BodyWeight[]>('/body/weights?limit=1')
  if (!workouts) return null

  const monday = startOfWeek()
  const thisWeek = workouts.filter((w) => new Date(w.started_at) >= monday)
  const weight = weights?.[0]
  return (
    <section aria-label="This week" className="stack">
      <h2 className="section-title">This week</h2>
      <dl className="stats">
        <div>
          <dt>Workouts</dt>
          <dd>
            <strong>{thisWeek.length}</strong>
          </dd>
        </div>
        <div>
          <dt>Volume</dt>
          <dd>
            <strong>{formatVolume(thisWeek.reduce((total, w) => total + w.volume_kg, 0), unit)}</strong>
          </dd>
        </div>
        <div>
          <dt>Body weight</dt>
          <dd>
            <strong>{weight ? formatWeight(weight.weight_kg, unit) : '–'}</strong>
          </dd>
        </div>
      </dl>
    </section>
  )
}
