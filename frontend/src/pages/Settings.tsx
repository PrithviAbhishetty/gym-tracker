import { useState } from 'react'
import { errorMessage } from '../api'
import { useSettings } from '../settings'
import type { Unit } from '../units'

export function Settings() {
  const { unit, setUnit } = useSettings()
  const [error, setError] = useState('')

  async function choose(next: Unit) {
    setError('')
    try {
      await setUnit(next)
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  return (
    <>
      <h1>Settings</h1>
      <section className="card">
        <h2>Weight unit</h2>
        <div className="row">
          {(['kg', 'lb'] as const).map((option) => (
            <button
              type="button"
              key={option}
              className={option === unit ? 'primary wide' : 'wide'}
              aria-pressed={option === unit}
              onClick={() => choose(option)}
            >
              {option}
            </button>
          ))}
        </div>
        <p className="muted">Only changes what you see. Your history isn't altered.</p>
        {error && <p className="error">{error}</p>}
      </section>
    </>
  )
}
