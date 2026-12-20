import { useState } from 'react'
import type { ExerciseProgress, Range } from '../api'
import { metricsFor } from '../metrics'
import { useSettings } from '../settings'
import { formatShortDate, formatWeight, fromKg, tidy } from '../units'
import { DataTable, StatTiles, TrendChart } from './charts'
import { Toggle } from './Toggle'

const rangeNames: Record<Range, string> = {
  '4w': 'over 4 weeks',
  '12w': 'over 12 weeks',
  all: 'since you started',
}

const signed = (value: number, text: string) => (value > 0 ? `+${text}` : text)

export function ExerciseChart({ progress, range }: { progress: ExerciseProgress; range: Range }) {
  const { unit } = useSettings()
  const [metricKey, setMetricKey] = useState('e1rm')

  const metrics = metricsFor(progress, unit)
  // Switching from a lift to a run leaves a metric that doesn't apply.
  const metric = metrics.find((m) => m.key === metricKey) ?? metrics[0]
  const { summary } = progress

  const points = progress.points.flatMap((p) => {
    const value = metric.read(p, unit)
    if (value === null) return []
    // PRs are judged on estimated 1RM, so only mark them on that chart.
    const highlight = metric.key === 'e1rm' && p.is_pr
    const topSet = p.top_reps && `Top set ${formatWeight(p.top_weight_kg, unit)} × ${p.top_reps}`
    return [
      {
        time: new Date(p.date).getTime(),
        value,
        highlight,
        note: [highlight && 'New PR', topSet].filter(Boolean).join(' · ') || undefined,
      },
    ]
  })

  return (
    <>
      {summary && (
        <StatTiles
          tiles={[
            ['Est. 1RM', formatTile(summary.current_e1rm_kg), 'latest'],
            [
              'Change',
              signed(summary.change_kg, formatTile(summary.change_kg)),
              `${signed(summary.change_percent, summary.change_percent.toFixed(1))}% ${rangeNames[range]}`,
            ],
            ['Best', formatTile(summary.best_e1rm_kg), 'all time'],
          ]}
        />
      )}
      <section className="card" aria-label="Exercise chart">
        {metrics.length > 1 && (
          <Toggle
            label="Metric"
            options={metrics.map((m) => [m.key, m.name] as const)}
            value={metric.key}
            onChange={setMetricKey}
          />
        )}
        <h2>
          {progress.exercise.name}: {metric.name.toLowerCase().replace('1rm', '1RM')}{' '}
          <span className="muted">({[metric.unit, metric.hint].filter(Boolean).join(', ')})</span>
        </h2>
        {points.length < 2 ? (
          <p className="muted">
            {points.length === 0 ? 'Nothing to show' : 'Only one workout'} in this range. A trend needs
            at least two.
          </p>
        ) : (
          <>
            <TrendChart
              label={`${metric.name} for ${progress.exercise.name}, ${rangeNames[range]}`}
              points={points}
              format={metric.format}
              unit={metric.unit}
            />
            {points.some((p) => p.highlight) && (
              <p className="muted">
                <span className="pr-dot" /> New personal record
              </p>
            )}
            <DataTable
              columns={['Date', metric.name, 'Notes']}
              rows={points
                .map((p) => [formatShortDate(p.time), metric.format(p.value), p.note ?? ''])
                .reverse()}
            />
          </>
        )}
      </section>
    </>
  )

  function formatTile(kg: number) {
    return `${tidy(Math.round(fromKg(kg, unit) * 10) / 10)} ${unit}`
  }
}
