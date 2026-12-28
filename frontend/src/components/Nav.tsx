import { CalendarDays, ClipboardList, Dumbbell, House, Ruler, Settings, TrendingUp } from 'lucide-react'
import { NavLink, useLocation } from 'react-router'
import { Logo } from './Logo'
import { ThemeButton } from './ThemeButton'

/**
 * Bottom tabs on a phone, a sidebar on a laptop (index.css does the switch).
 * A phone has five tabs: Body sits under Progress, and Settings is the gear at
 * the top of each page. The sidebar has room for both.
 */
export function Nav() {
  const { pathname } = useLocation()
  const onBody = pathname.startsWith('/body')
  return (
    <nav>
      <strong className="nav-brand">
        <Logo size={34} />
        GymBuddy
      </strong>
      <NavLink to="/" end>
        <House aria-hidden />
        Home
      </NavLink>
      <NavLink to="/routines">
        <ClipboardList aria-hidden />
        Routines
      </NavLink>
      <NavLink to="/exercises">
        <Dumbbell aria-hidden />
        Exercises
      </NavLink>
      {/* On a phone, Progress leads to Body, so it stays lit there (index.css). */}
      <NavLink to="/progress" className={onBody ? 'via-body' : undefined}>
        <TrendingUp aria-hidden />
        Progress
      </NavLink>
      <NavLink to="/body" className="nav-body">
        <Ruler aria-hidden />
        Body
      </NavLink>
      <NavLink to="/history">
        <CalendarDays aria-hidden />
        History
      </NavLink>
      <div className="nav-bottom">
        <NavLink className="icon-button nav-settings" to="/settings">
          <Settings aria-hidden />
          Settings
        </NavLink>
        <ThemeButton withLabel />
      </div>
    </nav>
  )
}

/** Lifts or body, at the top of Progress and Body on a phone. */
export function ProgressSwitch() {
  return (
    <div className="toggle phone-only" role="group" aria-label="Show">
      <NavLink to="/progress" className="button">
        Lifts
      </NavLink>
      <NavLink to="/body" className="button">
        Body
      </NavLink>
    </div>
  )
}
