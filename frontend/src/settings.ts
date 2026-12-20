import { createContext, useContext } from 'react'
import type { Settings } from './api'
import type { Theme, ThemeChoice } from './theme'
import type { Unit } from './units'

type SettingsValue = {
  unit: Unit
  defaultRestSeconds: number
  save: (changes: Partial<Settings>) => Promise<void>
  theme: Theme
  themeChoice: ThemeChoice
  chooseTheme: (choice: ThemeChoice) => void
}

// Context lets any component read the settings without passing them through
// every component in between. App.tsx provides the value.
export const SettingsContext = createContext<SettingsValue | null>(null)

export function useSettings() {
  const settings = useContext(SettingsContext)
  if (!settings) throw new Error('useSettings needs SettingsContext around it')
  return settings
}
