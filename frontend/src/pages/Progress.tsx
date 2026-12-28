import { useState } from 'react'
import { useSearchParams } from 'react-router'
import type { Exercise, ExerciseProgress, Range } from '../api'
import { ProgressSwitch } from '../components/Nav'
import { ExerciseChart } from '../components/ExerciseChart'
import { RecentPRs } from '../components/RecentPRs'
import { Toggle } from '../components/Toggle'
import { WeeklyChart } from '../components/WeeklyChart'
import { useFetch } from '../useFetch'

const ranges = [
  ['4w', '4 weeks'],
  ['12w', '12 weeks'],
  ['all', 'All'],
] as const

export function Progress() {
  // Sorted by the backend, most trained first, so the first is a good default.
  const { data: exercises, error } = useFetch<Exercise[]>('/progress/exercises')
  // ?exercise=5 opens that exercise, as linked from the Exercises tab.
  const [params] = useSearchParams()
  const [pickedId, setPickedId] = useState<number | null>(
    params.get('exercise') ? Number(params.get('exercise')) : null,
  )
  const [range, setRange] = useState<Range>('12w')
  const exerciseId = pickedId ?? exercises?.[0]?.id

  if (error) return <p className="error">{error}</p>
  if (!exercises) return <p className="muted">Loading…</p>
  return (
    <>
      <h1>Progress</h1>
      <ProgressSwitch />
      {exerciseId === undefined ? (
        <p className="muted">Log a workout and your progress shows up here.</p>
      ) : (
        <>
          <div className="controls">
            <Toggle label="Range" options={ranges} value={range} onChange={setRange} />
            <select
              aria-label="Exercise"
              value={exerciseId}
              onChange={(e) => setPickedId(Number(e.target.value))}
            >
              {exercises.map((exercise) => (
                <option key={exercise.id} value={exercise.id}>
                  {exercise.name}
                </option>
              ))}
            </select>
          </div>
          <ExerciseSection exerciseId={exerciseId} range={range} />
          <div className="two-col">
            <WeeklyChart range={range} />
            <RecentPRs />
          </div>
        </>
      )}
    </>
  )
}

function ExerciseSection({ exerciseId, range }: { exerciseId: number; range: Range }) {
  const { data, error, loading } = useFetch<ExerciseProgress>(
    `/progress/exercises/${exerciseId}?range=${range}`,
    { keepPrevious: true },
  )
  if (error) return <p className="error">{error}</p>
  if (!data) return <p className="muted">Loading…</p>
  return (
    <div className={loading ? 'stack stale' : 'stack'}>
      <ExerciseChart progress={data} range={range} />
    </div>
  )
}
