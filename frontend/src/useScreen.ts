import { useSyncExternalStore } from 'react'

/**
 * Keep in step with the @media widths in index.css. CSS does the arranging;
 * this is only for the few places where a laptop shows different content,
 * like History showing the list and a workout side by side.
 */
const LAPTOP = '(min-width: 1024px)'

function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const list = matchMedia(query)
      list.addEventListener('change', onChange)
      return () => list.removeEventListener('change', onChange)
    },
    () => matchMedia(query).matches,
  )
}

export const useLaptop = () => useMediaQuery(LAPTOP)
