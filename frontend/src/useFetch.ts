import { useEffect, useState } from 'react'
import { errorMessage, get } from './api'

/** Loads data when a component appears, and again if the path changes. */
export function useFetch<T>(path: string) {
  const [result, setResult] = useState<{ path: string; data?: T; error?: string }>({ path })

  useEffect(() => {
    // If the component goes away mid-request, ignore the late answer.
    let cancelled = false
    get<T>(path)
      .then((data) => !cancelled && setResult({ path, data }))
      .catch((error) => !cancelled && setResult({ path, error: errorMessage(error) }))
    return () => {
      cancelled = true
    }
  }, [path])

  // Don't show the previous path's data while the new one loads.
  return result.path === path ? result : { path }
}
