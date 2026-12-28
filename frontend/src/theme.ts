import { useEffect, useState } from 'react'

export type Theme = 'light' | 'dark'
export type ThemeChoice = Theme | 'system'

// Kept on the device, not in the backend: a phone and a laptop may differ.
// index.html reads the same key to set the theme before the first paint.
const STORAGE_KEY = 'gym-tracker:theme'
const systemDark = window.matchMedia('(prefers-color-scheme: dark)')

function loadChoice(): ThemeChoice {
  const saved = localStorage.getItem(STORAGE_KEY)
  return saved === 'light' || saved === 'dark' ? saved : 'system'
}

export function useTheme() {
  const [choice, setChoice] = useState(loadChoice)
  const [systemIsDark, setSystemIsDark] = useState(systemDark.matches)
  const theme: Theme = choice === 'system' ? (systemIsDark ? 'dark' : 'light') : choice

  // The system theme can change while the app is open, e.g. at sunset.
  useEffect(() => {
    const update = () => setSystemIsDark(systemDark.matches)
    systemDark.addEventListener('change', update)
    return () => systemDark.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    // index.css picks its colours from data-theme. colorScheme does the same for
    // the parts the browser draws: scrollbars, date pickers, dropdowns.
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
    // The phone's status bar, to match the page.
    document.querySelector<HTMLMetaElement>('meta[name=theme-color]')?.setAttribute(
      'content',
      theme === 'dark' ? '#090b10' : '#f6f7f9',
    )
  }, [theme])

  function choose(next: ThemeChoice) {
    localStorage.setItem(STORAGE_KEY, next)
    setChoice(next)
  }

  return { theme, choice, choose }
}
