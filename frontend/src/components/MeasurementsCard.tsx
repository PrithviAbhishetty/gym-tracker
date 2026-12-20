import { useState } from 'react'
import {
  BODY_SITES,
  deleteMeasurement,
  logMeasurements,
  type BodySite,
  type Measurement,
} from '../api'
import { useAction } from '../useAction'
import { useFetch } from '../useFetch'
import { formatDay, tidy } from '../units'
import { Stepper } from './Stepper'

const siteName = (site: BodySite) => {
  const words = site.replace('_', ' ')
  return words[0].toUpperCase() + words.slice(1)
}

export function MeasurementsCard({ day }: { day: string }) {
  const { data: entries, error: loadError, reload } = useFetch<Measurement[]>('/body/measurements')
  // Only the sites filled in so far. Empty ones aren't saved.
  const [values, setValues] = useState<Partial<Record<BodySite, number | null>>>({})
  const { run, busy, error } = useAction()

  const filled = BODY_SITES.flatMap((site) => {
    const cm = values[site]
    return cm ? [{ measured_on: day, site, circumference_cm: cm }] : []
  })

  const save = () =>
    run(async () => {
      await logMeasurements(filled)
      setValues({})
      reload()
    })

  const remove = (id: number) =>
    run(async () => {
      await deleteMeasurement(id)
      reload()
    })

  return (
    <section className="card" aria-label="Measurements">
      <h2>Measurements (cm)</h2>
      <p className="muted">Fill in what you measured. Grey numbers are from last time.</p>
      <div className="targets">
        {BODY_SITES.map((site) => {
          // Entries come newest first, so the first match is the latest.
          const last = entries?.find((entry) => entry.site === site)?.circumference_cm
          return (
            <div className="target" key={site}>
              <span>{siteName(site)}</span>
              <Stepper
                label={siteName(site)}
                step={0.5}
                startFrom={last}
                placeholder={last === undefined ? undefined : tidy(last)}
                value={values[site] ?? null}
                onChange={(cm) => setValues((v) => ({ ...v, [site]: cm }))}
              />
            </div>
          )
        })}
      </div>
      <button
        type="button"
        className="primary wide"
        disabled={busy || filled.length === 0}
        onClick={save}
      >
        Save measurements
      </button>
      {(error || loadError) && <p className="error">{error || loadError}</p>}
      {entries && entries.length > 0 && (
        <details>
          <summary>Past measurements</summary>
          <ul className="plain entries">
            {entries.map((entry) => (
              <li className="row between" key={entry.id}>
                <span className="muted">{formatDay(entry.measured_on)}</span>
                <span>
                  {siteName(entry.site)} {tidy(entry.circumference_cm)} cm
                </span>
                <button
                  type="button"
                  className="quiet"
                  aria-label={`Delete ${siteName(entry.site)} from ${formatDay(entry.measured_on)}`}
                  disabled={busy}
                  onClick={() => confirm('Delete this measurement?') && remove(entry.id)}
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
