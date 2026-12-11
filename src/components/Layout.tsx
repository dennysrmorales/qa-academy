import { useEffect } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { levelFor } from '../store/derive'
import { useProgress } from '../store/progress'
import { Toasts } from './Toasts'

const NAV = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/learn', label: 'Learn' },
  { to: '/lab', label: 'Lab' },
  { to: '/glossary', label: 'Glossary' },
  { to: '/settings', label: 'Settings' },
]

export function Layout({ wide = false }: { wide?: boolean }) {
  const xp = useProgress((s) => s.xp)
  const streak = useProgress((s) => s.streakDays)
  const visit = useProgress((s) => s.visit)
  const location = useLocation()
  const level = levelFor(xp)

  useEffect(() => {
    // "Continue where you left off" points at lessons, quizzes and tickets, not at menus.
    if (/^\/(lesson|learn\/[^/]+\/quiz|lab\/QA-\d+$)/.test(location.pathname)) visit(location.pathname)
    window.scrollTo(0, 0)
  }, [location.pathname, visit])

  return (
    <div className="flex min-h-full flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className={`mx-auto flex h-14 items-center gap-4 px-4 ${wide ? '' : 'max-w-6xl'}`}>
          <NavLink to="/" className="flex items-center gap-2 font-bold text-slate-900">
            <span aria-hidden className="grid h-7 w-7 place-items-center rounded-lg bg-brand-600 text-white">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </span>
            <span>QA Academy</span>
          </NavLink>
          <nav aria-label="Main" className="flex items-center gap-1 overflow-x-auto">
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap ${isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`
                }
              >
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto hidden items-center gap-3 text-sm sm:flex">
            {streak > 0 && (
              <span className="text-slate-600" title="Days in a row you've practised">
                <span aria-hidden>🔥</span> {streak} day{streak === 1 ? '' : 's'}
              </span>
            )}
            <span className="rounded-full bg-brand-50 px-3 py-1 font-medium text-brand-800">
              {level.name} · {xp} XP
            </span>
          </div>
        </div>
      </header>
      <main id="main" className={`mx-auto w-full flex-1 ${wide ? 'px-3 py-3' : 'max-w-6xl px-4 py-8'}`}>
        <Outlet />
      </main>
      <Toasts />
    </div>
  )
}
