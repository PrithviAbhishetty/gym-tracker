import { lazy, Suspense, useEffect, useState } from 'react'
import { BrowserRouter, NavLink, Route, Routes } from 'react-router'
import { errorMessage, get, updateSettings, type Settings as SettingsData } from './api'
import { CornerButtons } from './components/ThemeButton'
import { ActiveWorkout } from './pages/ActiveWorkout'
import { History } from './pages/History'
import { Home } from './pages/Home'
import { ExerciseDetail } from './pages/ExerciseDetail'
import { Exercises } from './pages/Exercises'
import { EditRoutine, NewRoutine } from './pages/RoutineEdit'
import { Routines } from './pages/Routines'
import { Settings } from './pages/Settings'
import { SettingsContext } from './settings'
import { useTheme } from './theme'

// The chart library is bigger than the rest of the app put together, so the two
// pages that use it are only downloaded when you open them.
const Body = lazy(() => import('./pages/Body').then((m) => ({ default: m.Body })))
const Progress = lazy(() => import('./pages/Progress').then((m) => ({ default: m.Progress })))

function App() {
  // null until loaded, so weights never flash up in the wrong unit.
  const [settings, setSettings] = useState<SettingsData | null>(null)
  const { theme, choice, choose } = useTheme()
  const [error, setError] = useState('')

  useEffect(() => {
    get<SettingsData>('/settings')
      .then(setSettings)
      .catch((e) => setError(errorMessage(e)))
  }, [])

  async function save(changes: Partial<SettingsData>) {
    setSettings(await updateSettings(changes))
  }

  if (error) return <main className="error">{error}</main>
  if (!settings) return <main className="muted">Loading…</main>

  return (
    <SettingsContext
      value={{
        unit: settings.preferred_unit,
        defaultRestSeconds: settings.default_rest_seconds,
        save,
        theme,
        themeChoice: choice,
        chooseTheme: choose,
      }}
    >
      <BrowserRouter>
        <main>
          <CornerButtons />
          <Suspense fallback={<p className="muted">Loading…</p>}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/workout" element={<ActiveWorkout />} />
              <Route path="/routines" element={<Routines />} />
              <Route path="/routines/new" element={<Routines editor={<NewRoutine />} />} />
              <Route path="/routines/:id" element={<Routines editor={<EditRoutine />} />} />
              <Route path="/exercises" element={<Exercises />} />
              <Route path="/exercises/:id" element={<Exercises detail={<ExerciseDetail />} />} />
              <Route path="/history" element={<History />} />
              <Route path="/history/:id" element={<History />} />
              <Route path="/progress" element={<Progress />} />
              <Route path="/body" element={<Body />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<p>Page not found.</p>} />
            </Routes>
          </Suspense>
        </main>
        <nav>
          <strong className="nav-brand">Gym Tracker</strong>
          <NavLink to="/">Home</NavLink>
          <NavLink to="/routines">Routines</NavLink>
          <NavLink to="/exercises">Exercises</NavLink>
          <NavLink to="/history">History</NavLink>
          <NavLink to="/progress">Progress</NavLink>
          <NavLink to="/body">Body</NavLink>
          {/* On a phone, Settings is the gear at the top: six tabs is enough. */}
          <NavLink className="nav-settings" to="/settings">
            Settings
          </NavLink>
        </nav>
      </BrowserRouter>
    </SettingsContext>
  )
}

export default App
