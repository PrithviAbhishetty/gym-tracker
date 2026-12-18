import { useEffect, useState } from 'react'

// Where the FastAPI backend runs locally. Later this will come from an env var.
const API_URL = 'http://localhost:8000'

type Status = 'loading' | 'ok' | 'error'

function App() {
  const [status, setStatus] = useState<Status>('loading')

  useEffect(() => {
    fetch(`${API_URL}/health`)
      .then((res) => res.json())
      .then((data: { status: string }) => setStatus(data.status === 'ok' ? 'ok' : 'error'))
      .catch(() => setStatus('error'))
  }, [])

  return (
    <main>
      <h1>Gym Tracker</h1>
      <p>
        Backend status:{' '}
        {status === 'loading' && 'checking…'}
        {status === 'ok' && '✅ ok'}
        {status === 'error' && '❌ unreachable (is the backend running on port 8000?)'}
      </p>
    </main>
  )
}

export default App
