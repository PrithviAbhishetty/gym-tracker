import { Moon, Settings, Sun } from 'lucide-react'
import { NavLink } from 'react-router'
import { useSettings } from '../settings'

/** Top right of every page: Settings (phones only) and the theme switch. */
export function CornerButtons() {
  return (
    <div className="corner">
      <NavLink className="icon-button corner-settings" to="/settings" aria-label="Settings">
        <Settings size={22} aria-hidden />
      </NavLink>
      <ThemeButton />
    </div>
  )
}

/** Quick switch in the corner. Settings also has "System". */
export function ThemeButton({ withLabel = false }: { withLabel?: boolean }) {
  const { theme, chooseTheme } = useSettings()
  const next = theme === 'dark' ? 'light' : 'dark'
  return (
    <button
      type="button"
      className="icon-button"
      aria-label={withLabel ? undefined : `Switch to ${next} mode`}
      onClick={() => chooseTheme(next)}
    >
      {next === 'light' ? <Sun size={22} aria-hidden /> : <Moon size={22} aria-hidden />}
      {withLabel && `${next === 'light' ? 'Light' : 'Dark'} mode`}
    </button>
  )
}
