import { lazy, Suspense, useEffect, useState } from 'react'
import { BrowserRouter, NavLink, Route, Routes } from 'react-router'
import { errorMessage, get, updateSettings, type Settings as SettingsData } from './api'
import { ActiveWorkout } from './pages/ActiveWorkout'
import { History } from './pages/History'
import { Home } from './pages/Home'
import { EditRoutine, NewRoutine } from './pages/RoutineEdit'
import { Routines } from './pages/Routines'
import { Settings } from './pages/Settings'
import { WorkoutDetail } from './pages/WorkoutDetail'
import { SettingsContext } from './settings'
import type { Unit } from './units'

// The chart library is bigger than the rest of the app put together, so the two
// pages that use it are only downloaded when you open them.
const Body = lazy(() => import('./pages/Body').then((m) => ({ default: m.Body })))
const Progress = lazy(() => import('./pages/Progress').then((m) => ({ default: m.Progress })))

function App() {
  // null until loaded, so weights never flash up in the wrong unit.
  const [unit, setUnit] = useState<Unit | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    get<SettingsData>('/settings')
      .then((settings) => setUnit(settings.preferred_unit))
      .catch((e) => setError(errorMessage(e)))
  }, [])

  async function changeUnit(next: Unit) {
    const saved = await updateSettings({ preferred_unit: next })
    setUnit(saved.preferred_unit)
  }

  if (error) return <main className="error">Can't reach the backend: {error}</main>
  if (!unit) return <main className="muted">Loading…</main>

  return (
    <SettingsContext value={{ unit, setUnit: changeUnit }}>
      <BrowserRouter>
        <main>
          <Suspense fallback={<p className="muted">Loading…</p>}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/workout" element={<ActiveWorkout />} />
              <Route path="/routines" element={<Routines />} />
              <Route path="/routines/new" element={<NewRoutine />} />
              <Route path="/routines/:id" element={<EditRoutine />} />
              <Route path="/history" element={<History />} />
              <Route path="/history/:id" element={<WorkoutDetail />} />
              <Route path="/progress" element={<Progress />} />
              <Route path="/body" element={<Body />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<p>Page not found.</p>} />
            </Routes>
          </Suspense>
        </main>
        <nav>
          <NavLink to="/">Home</NavLink>
          <NavLink to="/routines">Routines</NavLink>
          <NavLink to="/history">History</NavLink>
          <NavLink to="/progress">Progress</NavLink>
          <NavLink to="/body">Body</NavLink>
          <NavLink to="/settings">Settings</NavLink>
        </nav>
      </BrowserRouter>
    </SettingsContext>
  )
}

export default App
