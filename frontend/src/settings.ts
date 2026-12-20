import { createContext, useContext } from 'react'
import type { Unit } from './units'

type SettingsValue = { unit: Unit; setUnit: (unit: Unit) => Promise<void> }

// Context lets any component read the unit without passing it through every
// component in between. App.tsx provides the value.
export const SettingsContext = createContext<SettingsValue>({
  unit: 'kg',
  setUnit: async () => {},
})

export const useSettings = () => useContext(SettingsContext)
