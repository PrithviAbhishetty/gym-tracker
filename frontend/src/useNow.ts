import { useEffect, useState } from 'react'

/** The current time, updating while `running`. Only for components that tick. */
export function useNow(running = true) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!running) return
    // Four times a second, so the display never skips or lags a second.
    const timer = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(timer)
  }, [running])
  return now
}
