import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { AppId, Ticket, Tier } from '../types'
import { TICKETS } from '../content'
import { APP_NAMES } from '../apps/flags'
import { APPS } from '../apps/registry'
import { bestTicket, ticketLock, ticketStatus, TYPE_LABELS } from '../store/derive'
import { useProgress } from '../store/progress'
import { Pill } from '../components/ui'

const TIER_COLOR: Record<Tier, 'green' | 'blue' | 'violet'> = { junior: 'green', mid: 'blue', senior: 'violet' }
const PRIORITY_COLOR = { P1: 'red', P2: 'amber', P3: 'slate', P4: 'slate' } as const

function TicketCard({ t }: { t: Ticket }) {
  const p = useProgress()
  const lock = ticketLock(p, t)
  const best = bestTicket(p, t.id)
  const status = ticketStatus(p, t.id)
  const inner = (
    <div
      className={`rounded-lg border bg-white p-3 shadow-sm transition ${lock.unlocked ? (t.checkpoint ? 'border-brand-300 ring-1 ring-brand-200 hover:shadow' : 'border-slate-200 hover:border-brand-300 hover:shadow') : 'border-dashed border-slate-300 bg-slate-50'}`}
    >
      {t.checkpoint && (
        <p className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          <Pill color="blue">🏁 Checkpoint {t.checkpoint.number} · {t.checkpoint.covers}</Pill>
          <span className="text-slate-600">~{t.checkpoint.effort} · several bugs to find and write up</span>
        </p>
      )}
      <div className="flex items-center gap-2 text-xs">
        <span className="font-mono font-semibold text-slate-500">{t.id}</span>
        <Pill color={PRIORITY_COLOR[t.priority]}>{t.priority}</Pill>
        <Pill color={TIER_COLOR[t.tier]} className="capitalize">
          {t.tier}
        </Pill>
        {best !== null && (
          <Pill color={best >= 70 ? 'green' : 'amber'} className="ml-auto">
            Best {best}
          </Pill>
        )}
      </div>
      <p className={`mt-2 text-sm font-medium ${lock.unlocked ? 'text-slate-900' : 'text-slate-500'}`}>{t.title}</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
        <span>{TYPE_LABELS[t.type]}</span>
        <span className="flex items-center gap-1">
          {t.appIds.map((a) => (
            <span key={a} className="flex items-center gap-1">
              <span className={`h-2 w-2 rounded-full ${APPS[a].dot}`} aria-hidden />
              {APP_NAMES[a]}
            </span>
          ))}
        </span>
        <span className="font-mono">{t.build}</span>
        {t.timeLimitMin && <span>⏱ {t.timeLimitMin} min</span>}
        <span className="ml-auto grid h-5 w-5 place-items-center rounded-full bg-brand-100 text-[10px] font-semibold text-brand-800" title="Assignee: you">
          {status === 'todo' ? '–' : 'You'.slice(0, 1)}
        </span>
      </div>
      {!lock.unlocked && (
        <p className="mt-2 text-xs text-slate-500">
          🔒 {lock.reasons.join(' · ')}
        </p>
      )}
    </div>
  )
  return lock.unlocked ? (
    <Link to={`/lab/${t.id}`} aria-label={`${t.id}: ${t.title}`}>
      {inner}
    </Link>
  ) : (
    <div aria-label={`${t.id}: ${t.title} (locked)`}>{inner}</div>
  )
}

export function LabBoard() {
  const p = useProgress()
  const [app, setApp] = useState<AppId | ''>('')
  const [type, setType] = useState('')
  const [tier, setTier] = useState<Tier | ''>('')
  const [hideLocked, setHideLocked] = useState(false)

  const visible = TICKETS.filter(
    (t) => (!app || t.appIds.includes(app)) && (!type || t.type === type) && (!tier || t.tier === tier) && (!hideLocked || ticketLock(p, t).unlocked),
  )
  const columns = [
    { id: 'todo', label: 'To Do' },
    { id: 'in_progress', label: 'In Progress' },
    { id: 'done', label: 'Done' },
  ] as const
  const unlockedCount = TICKETS.filter((t) => ticketLock(p, t).unlocked).length

  const select = 'rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm'
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Lab</h1>
        <p className="max-w-3xl text-slate-600">
          Your QA job simulator. Each ticket opens a practice app on "staging" with a known set of bugs switched on, or none. Decide whether it's broken, file bug
          reports, and get graded straight away. {unlockedCount} of {TICKETS.length} tickets unlocked.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="f-app">
          Filter by app
        </label>
        <select id="f-app" className={select} value={app} onChange={(e) => setApp(e.target.value as AppId | '')}>
          <option value="">All apps</option>
          {(Object.keys(APP_NAMES) as AppId[]).map((a) => (
            <option key={a} value={a}>
              {APP_NAMES[a]}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="f-type">
          Filter by type
        </label>
        <select id="f-type" className={select} value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">All types</option>
          {Object.entries(TYPE_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="f-tier">
          Filter by level
        </label>
        <select id="f-tier" className={select} value={tier} onChange={(e) => setTier(e.target.value as Tier | '')}>
          <option value="">All levels</option>
          <option value="junior">Junior</option>
          <option value="mid">Mid</option>
          <option value="senior">Senior</option>
        </select>
        <label className="ml-2 flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" className="accent-brand-600" checked={hideLocked} onChange={(e) => setHideLocked(e.target.checked)} />
          Hide locked
        </label>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {columns.map((c) => {
          const items = visible.filter((t) => ticketStatus(p, t.id) === c.id)
          return (
            <section key={c.id} aria-label={c.label} className="rounded-xl bg-slate-100 p-3">
              <h2 className="mb-3 flex items-center justify-between text-sm font-semibold text-slate-700">
                {c.label} <span className="rounded-full bg-white px-2 text-xs text-slate-500">{items.length}</span>
              </h2>
              <ul className="space-y-2">
                {items.map((t) => (
                  <li key={t.id}>
                    <TicketCard t={t} />
                  </li>
                ))}
                {items.length === 0 && <li className="p-4 text-center text-xs text-slate-400">Nothing here.</li>}
              </ul>
            </section>
          )
        })}
      </div>
    </div>
  )
}
