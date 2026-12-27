import { useState } from 'react'
import { RestField } from '../components/fields'
import { Toggle } from '../components/Toggle'
import { useSettings } from '../settings'
import { useAction } from '../useAction'

const themes = [
  ['light', 'Light'],
  ['dark', 'Dark'],
  ['system', 'System'],
] as const

const units = [
  ['kg', 'kg'],
  ['lb', 'lb'],
] as const

export function Settings() {
  const { unit, defaultRestSeconds, save, themeChoice, chooseTheme } = useSettings()
  const [rest, setRest] = useState<number | null>(defaultRestSeconds)
  const { run, busy, error } = useAction()

  return (
    <div className="stack narrow">
      <h1>Settings</h1>
      {error && <p className="error">{error}</p>}
      <section className="card">
        <h2>Appearance</h2>
        <Toggle label="Appearance" options={themes} value={themeChoice} onChange={chooseTheme} />
        <p className="muted">Saved on this device. System follows your phone or computer.</p>
      </section>
      <section className="card">
        <h2>Weight unit</h2>
        <Toggle
          label="Weight unit"
          options={units}
          value={unit}
          onChange={(preferred_unit) => run(() => save({ preferred_unit }))}
        />
        <p className="muted">Only changes what you see. Your history isn't altered.</p>
      </section>
      <section className="card">
        <h2>Default rest (seconds)</h2>
        <RestField value={rest} onChange={setRest} />
        <button
          type="button"
          className="primary wide"
          disabled={busy || rest === null || rest > 900 || rest === defaultRestSeconds}
          onClick={() => rest !== null && run(() => save({ default_rest_seconds: rest }))}
        >
          Save default rest
        </button>
        <p className="muted">
          Used when a routine doesn't set its own rest for an exercise. 0 turns the timer off, 900 is
          the most.
        </p>
      </section>
    </div>
  )
}
