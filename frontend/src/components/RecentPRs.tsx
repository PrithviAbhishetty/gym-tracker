import { Link } from 'react-router'
import type { PersonalRecord } from '../api'
import { useSettings } from '../settings'
import { useFetch } from '../useFetch'
import { formatShortDate, formatWeight, fromKg } from '../units'

export function RecentPRs() {
  const { unit } = useSettings()
  const { data: records, error } = useFetch<PersonalRecord[]>('/progress/prs?limit=5')
  return (
    <>
      <h2>Recent personal records</h2>
      {error && <p className="error">{error}</p>}
      {records?.length === 0 && (
        <p className="muted">None yet. Beat a previous lift and it shows up here.</p>
      )}
      <ul className="list">
        {records?.map((record) => (
          <li key={`${record.workout_id}-${record.exercise.id}`}>
            <Link to={`/history/${record.workout_id}`}>
              <strong>{record.exercise.name}</strong>
              <span className="muted">
                {formatWeight(record.weight_kg, unit)} × {record.reps} · est. 1RM{' '}
                {fromKg(record.e1rm_kg, unit).toFixed(1)} {unit} ·{' '}
                {formatShortDate(new Date(record.date).getTime())}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
