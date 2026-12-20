import { useEffect, useState } from 'react'
import { errorMessage, get } from './api'

/**
 * Loads data when a component appears, and again if the path changes.
 * Call reload() after saving something, to fetch the new version.
 */
export function useFetch<T>(path: string) {
  const [result, setResult] = useState<{ path: string; data?: T; error?: string }>({ path })
  const [version, setVersion] = useState(0)

  useEffect(() => {
    // If the component goes away mid-request, ignore the late answer.
    let cancelled = false
    get<T>(path)
      .then((data) => !cancelled && setResult({ path, data }))
      .catch((error) => !cancelled && setResult({ path, error: errorMessage(error) }))
    return () => {
      cancelled = true
    }
  }, [path, version])

  // Don't show the previous path's data while the new one loads.
  const current = result.path === path ? result : { path }
  return { ...current, reload: () => setVersion((v) => v + 1) }
}
