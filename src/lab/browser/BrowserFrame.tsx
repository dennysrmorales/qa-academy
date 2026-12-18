// A fake browser window around each practice app: URL bar, Back / Forward / Reload, and history entries.
// Each navigation remounts the page (like a real page load), so pages fetch fresh data, unless an app's
// planted bug decides to reuse a cached history entry (SU4).
import { createContext, useCallback, useContext, useMemo, useReducer, useState } from 'react'
import type { AnchorHTMLAttributes, ReactNode } from 'react'
import type { AppId } from '../../types'
import { APP_HOSTS } from '../api/server'

export type NavType = 'initial' | 'push' | 'replace' | 'back' | 'forward' | 'reload'
type Entry = { path: string; state: Record<string, unknown> }
type State = { entries: Entry[]; index: number; navType: NavType; reloads: number }

type Action =
  | { type: 'push'; path: string }
  | { type: 'replace'; path: string }
  | { type: 'back' }
  | { type: 'forward' }
  | { type: 'reload' }
  | { type: 'setState'; patch: Record<string, unknown> }

function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'push':
      return { ...s, entries: [...s.entries.slice(0, s.index + 1), { path: a.path, state: {} }], index: s.index + 1, navType: 'push' }
    case 'replace': {
      const entries = [...s.entries]
      entries[s.index] = { path: a.path, state: {} }
      return { ...s, entries, navType: 'replace', reloads: s.reloads + 1 }
    }
    case 'back':
      return s.index > 0 ? { ...s, index: s.index - 1, navType: 'back' } : s
    case 'forward':
      return s.index < s.entries.length - 1 ? { ...s, index: s.index + 1, navType: 'forward' } : s
    case 'reload':
      return { ...s, navType: 'reload', reloads: s.reloads + 1 }
    case 'setState': {
      const entries = [...s.entries]
      entries[s.index] = { ...entries[s.index], state: { ...entries[s.index].state, ...a.patch } }
      return { ...s, entries }
    }
  }
}

export type BrowserApi = {
  appId: AppId
  path: string
  pathname: string
  query: URLSearchParams
  navType: NavType
  entryState: Record<string, unknown>
  setEntryState(patch: Record<string, unknown>): void
  navigate(to: string, opts?: { replace?: boolean }): void
  back(): void
  reload(): void
}

const BrowserCtx = createContext<BrowserApi | null>(null)

export function useBrowser(): BrowserApi {
  const b = useContext(BrowserCtx)
  if (!b) throw new Error('useBrowser must be used inside <BrowserFrame>')
  return b
}

/** A link inside a practice app. */
export function AppLink({ to, children, className, ...rest }: { to: string; children: ReactNode } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  const { navigate, appId } = useBrowser()
  return (
    <a
      href={APP_HOSTS[appId] + to}
      className={className}
      {...rest}
      onClick={(e) => {
        e.preventDefault()
        navigate(to)
      }}
    >
      {children}
    </a>
  )
}

export function BrowserFrame({
  appId,
  initialPath = '/',
  render,
  height = 'h-full',
  toolbarEnd,
}: {
  appId: AppId
  initialPath?: string
  render: () => ReactNode
  height?: string
  /** Extra controls at the right of the address bar (left out of screenshots). */
  toolbarEnd?: ReactNode
}) {
  const [s, dispatch] = useReducer(reducer, { entries: [{ path: initialPath, state: {} }], index: 0, navType: 'initial', reloads: 0 })
  const entry = s.entries[s.index]
  const [urlDraft, setUrlDraft] = useState<string | null>(null)

  const navigate = useCallback((to: string, opts?: { replace?: boolean }) => {
    setUrlDraft(null)
    dispatch({ type: opts?.replace ? 'replace' : 'push', path: to.startsWith('/') ? to : `/${to}` })
  }, [])

  const api = useMemo<BrowserApi>(() => {
    const [pathname, qs = ''] = entry.path.split('?')
    return {
      appId,
      path: entry.path,
      pathname,
      query: new URLSearchParams(qs),
      navType: s.navType,
      entryState: entry.state,
      setEntryState: (patch) => dispatch({ type: 'setState', patch }),
      navigate,
      back: () => dispatch({ type: 'back' }),
      reload: () => dispatch({ type: 'reload' }),
    }
  }, [appId, entry, s.navType, navigate])

  const host = APP_HOSTS[appId]
  const submitUrl = () => {
    if (urlDraft === null) return
    let p = urlDraft.trim()
    if (p.startsWith(host)) p = p.slice(host.length)
    else p = p.replace(/^https?:\/\/[^/]+/, '')
    navigate(p || '/')
  }

  const navBtn = 'grid h-7 w-7 place-items-center rounded-full text-slate-600 hover:bg-slate-200 disabled:text-slate-300 disabled:hover:bg-transparent'
  return (
    <div className={`flex ${height} flex-col overflow-hidden rounded-xl border border-slate-300 bg-white shadow-sm`}>
      {/* data-capture marks the parts a screenshot takes: the address bar, and what's on screen of the page. */}
      <div data-capture="chrome" className="flex items-center gap-1.5 border-b border-slate-200 bg-slate-100 px-2 py-1.5">
        <span className="mr-1 hidden gap-1 sm:flex" aria-hidden>
          <span className="h-2.5 w-2.5 rounded-full bg-rose-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-300" />
        </span>
        <button type="button" className={navBtn} onClick={() => dispatch({ type: 'back' })} disabled={s.index === 0} aria-label="Back" title="Back">
          ←
        </button>
        <button type="button" className={navBtn} onClick={() => dispatch({ type: 'forward' })} disabled={s.index >= s.entries.length - 1} aria-label="Forward" title="Forward">
          →
        </button>
        <button type="button" className={navBtn} onClick={() => dispatch({ type: 'reload' })} aria-label="Reload" title="Reload">
          ↻
        </button>
        <form
          className="flex flex-1 items-center rounded-full bg-white px-3 py-1 text-xs ring-1 ring-slate-200 focus-within:ring-2 focus-within:ring-brand-500"
          onSubmit={(e) => {
            e.preventDefault()
            submitUrl()
          }}
        >
          <span aria-hidden className="mr-1.5 text-slate-400">
            🔒
          </span>
          <label className="sr-only" htmlFor={`url-${appId}`}>
            Address
          </label>
          <input
            id={`url-${appId}`}
            className="w-full bg-transparent font-mono text-slate-700 outline-none"
            value={urlDraft ?? host + entry.path}
            onChange={(e) => setUrlDraft(e.target.value)}
            onBlur={() => setUrlDraft(null)}
            spellCheck={false}
          />
        </form>
        {toolbarEnd && (
          <div data-capture-ignore className="flex items-center">
            {toolbarEnd}
          </div>
        )}
      </div>
      <BrowserCtx.Provider value={api}>
        <div data-capture="viewport" className="relative flex-1 overflow-auto" key={`${s.index}:${s.reloads}`}>
          {/* Same height as the viewport, so the apps' min-h-full works as before. */}
          <div data-capture="content" className="h-full">
            {render()}
          </div>
        </div>
      </BrowserCtx.Provider>
    </div>
  )
}
