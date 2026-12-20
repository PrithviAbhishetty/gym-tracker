import { useState } from 'react'
import { deleteBodyWeight, logBodyWeight, type BodyWeight } from '../api'
import { useSettings } from '../settings'
import { withRollingAverage } from '../rollingAverage'
import { useAction } from '../useAction'
import { useFetch } from '../useFetch'
import { dayToTime, formatDay, formatWeight, fromKg, tidy, toKg } from '../units'
import { TrendChart } from './charts'
import { Stepper } from './Stepper'

export function BodyWeightCard({ day }: { day: string }) {
  const { unit } = useSettings()
  const { data: entries, error: loadError, reload } = useFetch<BodyWeight[]>('/body/weights?limit=365')
  const [kg, setKg] = useState<number | null>(null)
  const { run, busy, error } = useAction()

  const last = entries?.[0]
  const lastValue = last && fromKg(last.weight_kg, unit)

  // The API sends newest first; charts run oldest to newest.
  const points = withRollingAverage(
    (entries ?? [])
      .map((e) => ({ time: dayToTime(e.measured_on), value: fromKg(e.weight_kg, unit) }))
      .reverse(),
  )

  const save = (weight_kg: number) =>
    run(async () => {
      await logBodyWeight({ measured_on: day, weight_kg })
      setKg(null)
      reload()
    })

  const remove = (id: number) =>
    run(async () => {
      await deleteBodyWeight(id)
      reload()
    })

  return (
    <section className="card" aria-label="Body weight">
      <h2>Weight ({unit})</h2>
      <Stepper
        label="body weight"
        step={unit === 'kg' ? 0.1 : 0.2}
        startFrom={lastValue}
        placeholder={lastValue === undefined ? undefined : tidy(lastValue)}
        value={kg === null ? null : fromKg(kg, unit)}
        onChange={(v) => setKg(v === null ? null : toKg(v, unit))}
      />
      <button
        type="button"
        className="primary wide"
        disabled={busy || !kg}
        onClick={() => kg && save(kg)}
      >
        Save weight
      </button>
      {(error || loadError) && <p className="error">{error || loadError}</p>}
      {points.length >= 2 && (
        <>
          <TrendChart
            label="Body weight over time"
            points={points}
            format={(v) => v.toFixed(1)}
            unit={unit}
          />
          <p className="muted legend">
            <span className="weigh-in-dot" /> Weigh-in <span className="line-key" /> 7-day average
          </p>
        </>
      )}
      {points.length === 1 && <p className="muted">Log one more weigh-in to see a trend.</p>}
      {entries && entries.length > 0 && (
        <details>
          <summary>
            Last: {formatWeight(entries[0].weight_kg, unit)}, {formatDay(entries[0].measured_on)}
          </summary>
          <ul className="plain entries">
            {entries.map((entry) => (
              <li className="row between" key={entry.id}>
                <span className="muted">{formatDay(entry.measured_on)}</span>
                <span>{formatWeight(entry.weight_kg, unit)}</span>
                <button
                  type="button"
                  className="quiet"
                  aria-label={`Delete weight from ${formatDay(entry.measured_on)}`}
                  disabled={busy}
                  onClick={() => confirm('Delete this weight?') && remove(entry.id)}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
