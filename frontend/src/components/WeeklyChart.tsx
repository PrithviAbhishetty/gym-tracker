import { useState } from 'react'
import type { Range, WeekTotal } from '../api'
import { useSettings } from '../settings'
import { useFetch } from '../useFetch'
import { dayToTime, formatShortDate, formatVolume, fromKg } from '../units'
import { DataTable, WeeklyBars } from './charts'
import { Toggle } from './Toggle'

const measures = [
  ['volume', 'Volume'],
  ['workouts', 'Workouts'],
] as const

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

export function WeeklyChart({ range }: { range: Range }) {
  const { unit } = useSettings()
  const [measure, setMeasure] = useState<'volume' | 'workouts'>('volume')
  const { data, error, loading } = useFetch<WeekTotal[]>(`/progress/weekly?range=${range}`, {
    keepPrevious: true,
  })
  const byVolume = measure === 'volume'

  return (
    <section className={loading ? 'card stale' : 'card'} aria-label="Weekly chart">
      <Toggle label="Weekly measure" options={measures} value={measure} onChange={setMeasure} />
      <h2>
        Per week, all exercises <span className="muted">({byVolume ? unit : 'workouts'})</span>
      </h2>
      {error && <p className="error">{error}</p>}
      {data?.length === 0 && <p className="muted">No workouts in this range.</p>}
      {data && data.length > 0 && (
        <>
          <WeeklyBars
            label={`${byVolume ? 'Volume' : 'Workouts'} per week`}
            points={data.map((week) => ({
              time: dayToTime(week.week_start),
              value: byVolume ? fromKg(week.volume_kg, unit) : week.workouts,
              note: `${byVolume ? `${plural(week.workouts, 'workout')}, ` : ''}${plural(week.sets, 'set')}`,
            }))}
            format={(v) =>
              byVolume ? `${Math.round(v).toLocaleString()} ${unit}` : plural(v, 'workout')
            }
          />
          <DataTable
            columns={['Week of', 'Workouts', 'Sets', 'Volume']}
            rows={data
              .map((week) => [
                formatShortDate(dayToTime(week.week_start)),
                week.workouts,
                week.sets,
                formatVolume(week.volume_kg, unit),
              ])
              .reverse()}
          />
        </>
      )}
    </section>
  )
}
