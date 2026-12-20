import { useEffect, useState } from 'react'
import { formatDuration } from '../units'

type Props = { endsAt: number; onChange: (endsAt: number | null) => void }

export function RestTimer({ endsAt, onChange }: Props) {
  const [now, setNow] = useState(() => Date.now())
  const secondsLeft = Math.ceil((endsAt - now) / 1000)
  const done = secondsLeft <= 0

  useEffect(() => {
    if (done) return
    const timer = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(timer)
  }, [done, endsAt])

  useEffect(() => {
    // Android only: iPhones don't let web pages vibrate.
    if (done) navigator.vibrate?.(300)
  }, [done])

  return (
    <div className={done ? 'rest-timer done' : 'rest-timer'} role="timer">
      <strong>{done ? 'Rest over' : `Rest ${formatDuration(secondsLeft)}`}</strong>
      {!done && (
        <button type="button" onClick={() => onChange(endsAt + 15_000)}>
          +15s
        </button>
      )}
      <button type="button" onClick={() => onChange(null)}>
        {done ? 'Close' : 'Skip'}
      </button>
    </div>
  )
}
