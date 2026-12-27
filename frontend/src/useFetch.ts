import { useEffect, useState } from 'react'
import { errorMessage, get } from './api'

/**
 * Loads data when a component appears, and again if the path changes.
 * Call reload() after saving something, to fetch the new version.
 * With keepPrevious, the old data stays (with loading: true) until the new data
 * arrives, so a chart can dim instead of disappearing.
 * Changing refresh fetches again, for a list shown next to something you can edit.
 */
export function useFetch<T>(
  path: string,
  { keepPrevious = false, refresh }: { keepPrevious?: boolean; refresh?: unknown } = {},
) {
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
  }, [path, version, refresh])

  const loading = result.path !== path
  const current: typeof result = loading && !keepPrevious ? { path } : result
  return { ...current, loading, reload: () => setVersion((v) => v + 1) }
}
