import { useEffect } from 'react'
import { formatDuration } from '../units'
import { useNow } from '../useNow'

type Props = { endsAt: number; onAdjust: (seconds: number) => void; onClose: () => void }

export function RestTimer({ endsAt, onAdjust, onClose }: Props) {
  const now = useNow()
  const secondsLeft = Math.ceil((endsAt - now) / 1000)
  const done = secondsLeft <= 0

  useEffect(() => {
    // Android only: iPhones don't let web pages vibrate.
    if (done) navigator.vibrate?.(300)
  }, [done])

  return (
    <div className={done ? 'rest-timer done' : 'rest-timer'} role="timer" aria-label="Rest">
      <strong>{done ? 'Rest over' : `Rest ${formatDuration(secondsLeft)}`}</strong>
      {!done && (
        <>
          <button type="button" onClick={() => onAdjust(-15)}>
            −15s
          </button>
          <button type="button" onClick={() => onAdjust(15)}>
            +15s
          </button>
        </>
      )}
      <button type="button" onClick={onClose}>
        {done ? 'Close' : 'Skip'}
      </button>
    </div>
  )
}
