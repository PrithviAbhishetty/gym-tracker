import { useState } from 'react'
import { errorMessage } from './api'

/** Tracks a save or delete: `busy` while it runs, `error` if it fails. */
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return { run, busy, error }
}
