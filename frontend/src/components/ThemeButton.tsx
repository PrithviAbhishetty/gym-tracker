import { useSettings } from '../settings'

/** Quick switch in the corner. Settings also has "System". */
export function ThemeButton() {
  const { theme, chooseTheme } = useSettings()
  const next = theme === 'dark' ? 'light' : 'dark'
  return (
    <button
      type="button"
      className="theme-button"
      aria-label={`Switch to ${next} mode`}
      onClick={() => chooseTheme(next)}
    >
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
        {next === 'light' ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M5 19l1.4-1.4M17.6 6.4L19 5" />
          </>
        ) : (
          <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />
        )}
      </svg>
    </button>
  )
}
