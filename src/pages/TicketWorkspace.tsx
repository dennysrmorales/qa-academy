// The Lab workspace: ticket (left) · staging app (middle) · tools (right).
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { AppId, Ticket, TicketDraft } from '../types'
import { TICKETS_BY_ID } from '../content'
import { BADGES } from '../content/badges'
import { APPS } from '../apps/registry'
import { grade } from '../lab/grading/grade'
import { LabProvider, useCreateRuntime, useRuntime } from '../lab/LabContext'
import { BrowserFrame } from '../lab/browser/BrowserFrame'
import { ApiConsole } from '../lab/tools/ApiConsole'
import { TicketPanel } from '../lab/workspace/TicketPanel'
import { ReportsTab, verdictOptions } from '../lab/workspace/ReportsTab'
import { Checklist } from '../lab/workspace/Checklist'
import { NetworkPanel } from '../lab/workspace/NetworkPanel'
import { DbViewer } from '../lab/workspace/DbViewer'
import { useWorkspace } from '../lab/workspace/workspaceStore'
import type { ToolTab } from '../lab/workspace/workspaceStore'
import { ticketLock } from '../store/derive'
import { useProgress } from '../store/progress'
import { Button, EmptyState } from '../components/ui'
import { toast } from '../components/Toasts'

export function TicketWorkspace() {
  const { ticketId = '' } = useParams()
  const ticket = TICKETS_BY_ID[ticketId]
  const progress = useProgress()
  if (!ticket)
    return (
      <EmptyState>
        That ticket doesn't exist. <Link to="/lab" className="text-brand-700 underline">Back to the Lab</Link>
      </EmptyState>
    )
  const lock = ticketLock(progress, ticket)
  if (!lock.unlocked) {
    return (
      <div className="mx-auto max-w-xl p-8">
        <EmptyState>
          <span className="block font-semibold text-slate-800">🔒 {ticket.id} is locked</span>
          <span className="mt-1 block">{lock.reasons.join(' · ')}</span>
          <Link to="/lab" className="mt-2 inline-block text-brand-700 underline">
            Back to the Lab
          </Link>
        </EmptyState>
      </div>
    )
  }
  return <Workspace key={ticket.id} ticket={ticket} />
}

function Workspace({ ticket }: { ticket: Ticket }) {
  const draft = useProgress((s) => s.drafts[ticket.id])
  const startTicket = useProgress((s) => s.startTicket)
  const attemptNo = useProgress((s) => s.ticketAttempts[ticket.id]?.length ?? 0)

  // Start (or resume) the draft once, on entry. Not on every change: submitting deletes the draft
  // just before we navigate away, and that must not create a fresh one.
  useEffect(() => {
    startTicket(ticket.id)
  }, [startTicket, ticket.id])

  const { runtime, error } = useCreateRuntime({ key: `${ticket.id}:${attemptNo}`, snapshot: ticket.snapshot, flags: ticket.bugFlags })

  useEffect(() => {
    useWorkspace.setState({ toolTab: 'report', pendingEvidence: null, lastSql: null })
  }, [ticket.id])

  if (error) return <EmptyState>The practice app failed to start: {error}</EmptyState>
  if (!draft || !runtime) return <p className="p-8 text-center text-slate-500">Starting the staging environment…</p>
  return (
    <LabProvider runtime={runtime}>
      <WorkspaceLayout ticket={ticket} draft={draft} attemptNo={attemptNo} />
    </LabProvider>
  )
}

function useResizable(initial: number, min: number, max: number, dir: 1 | -1) {
  const [size, setSize] = useState(initial)
  const start = useRef<{ x: number; size: number } | null>(null)
  const onPointerDown = (e: React.PointerEvent) => {
    start.current = { x: e.clientX, size }
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
  }
  const onPointerMove = (e: React.PointerEvent) => {
    if (!start.current) return
    setSize(Math.max(min, Math.min(max, start.current.size + dir * (e.clientX - start.current.x))))
  }
  const onPointerUp = () => (start.current = null)
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') setSize((s) => Math.max(min, Math.min(max, s - dir * 20)))
    if (e.key === 'ArrowRight') setSize((s) => Math.max(min, Math.min(max, s + dir * 20)))
  }
  return { size, handle: { onPointerDown, onPointerMove, onPointerUp, onKeyDown } }
}

function Divider({ label, handle }: { label: string; handle: ReturnType<typeof useResizable>['handle'] }) {
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      tabIndex={0}
      {...handle}
      className="group hidden w-2 shrink-0 cursor-col-resize items-center justify-center lg:flex"
    >
      <span className="h-10 w-1 rounded-full bg-slate-300 group-hover:bg-brand-400 group-focus-visible:bg-brand-500" />
    </div>
  )
}

function WorkspaceLayout({ ticket, draft, attemptNo }: { ticket: Ticket; draft: TicketDraft; attemptNo: number }) {
  const left = useResizable(340, 240, 560, 1)
  const right = useResizable(400, 300, 640, -1)
  const [submitOpen, setSubmitOpen] = useState(false)
  const submit = useSubmit(ticket, attemptNo)

  return (
    <div className="flex -mx-3 -my-3 h-[calc(100vh-3.5rem)] flex-col">
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-white px-4 py-2">
        <Link to="/lab" className="text-sm text-slate-600 hover:text-brand-700">
          ← Lab
        </Link>
        <span className="font-mono text-sm font-semibold text-slate-800">{ticket.id}</span>
        <span className="hidden truncate text-sm text-slate-600 md:inline">{ticket.title}</span>
        <div className="ml-auto flex items-center gap-3">
          {ticket.timeLimitMin && <Timer ticket={ticket} draft={draft} onExpire={() => submit(true)} />}
          <ResetButton />
          <Button onClick={() => setSubmitOpen(true)}>Submit</Button>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-0 bg-slate-50 lg:flex-row">
        <aside
          aria-label="Ticket"
          className="max-h-80 shrink-0 overflow-auto border-b border-slate-200 bg-white lg:max-h-none lg:w-[var(--w)] lg:border-r lg:border-b-0"
          style={{ ['--w' as string]: `${left.size}px` }}
        >
          <TicketPanel ticket={ticket} draft={draft} />
        </aside>
        <Divider label="Resize ticket panel" handle={left.handle} />
        <main aria-label="Staging app" className="flex min-h-[28rem] min-w-0 flex-1 flex-col p-2">
          <AppArea ticket={ticket} />
        </main>
        <Divider label="Resize tools panel" handle={right.handle} />
        <aside aria-label="QA tools" className="flex min-h-96 shrink-0 flex-col border-t border-slate-200 bg-white lg:border-t-0 lg:border-l">
          <div className="flex h-full flex-col lg:w-[var(--w)]" style={{ ['--w' as string]: `${right.size}px` }}>
            <ToolsPanel ticket={ticket} draft={draft} />
          </div>
        </aside>
      </div>
      {submitOpen && <SubmitDialog ticket={ticket} draft={draft} onCancel={() => setSubmitOpen(false)} onSubmit={() => submit(false)} />}
    </div>
  )
}

function ResetButton() {
  const rt = useRuntime()
  const [, force] = useState(0)
  const [confirming, setConfirming] = useState(false)
  if (confirming)
    return (
      <span className="flex items-center gap-2 text-xs">
        Reset the app's data?
        <Button
          size="sm"
          variant="secondary"
          onClick={async () => {
            await rt.reset()
            setConfirming(false)
            force((n) => n + 1)
            window.dispatchEvent(new Event('qa-lab-reset'))
          }}
        >
          Reset
        </Button>
        <button type="button" className="underline" onClick={() => setConfirming(false)}>
          Cancel
        </button>
      </span>
    )
  return (
    <Button size="sm" variant="secondary" onClick={() => setConfirming(true)} title="Restore the starting data. Your notes and reports are kept.">
      ↺ Reset app
    </Button>
  )
}

function useGeneration() {
  const rt = useRuntime()
  const [gen, setGen] = useState(rt.generation)
  useEffect(() => {
    const h = () => setGen(rt.generation)
    window.addEventListener('qa-lab-reset', h)
    return () => window.removeEventListener('qa-lab-reset', h)
  }, [rt])
  return gen
}

function AppArea({ ticket }: { ticket: Ticket }) {
  const gen = useGeneration()
  type Tab = AppId | 'console'
  const tabs: Tab[] = ticket.type === 'api' ? ['console', ...ticket.appIds] : [...ticket.appIds, 'console']
  const [tab, setTab] = useState<Tab>(tabs[0])
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div role="tablist" aria-label="Apps" className="mb-1.5 flex gap-1">
        {tabs.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium ${tab === t ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200' : 'text-slate-600 hover:bg-white/60'}`}
          >
            {t === 'console' ? (
              '⌨ API console'
            ) : (
              <>
                <span className={`h-2 w-2 rounded-full ${APPS[t].dot}`} aria-hidden />
                {APPS[t].name}
              </>
            )}
          </button>
        ))}
      </div>
      {/* Keep every app mounted so switching tabs doesn't lose its history. */}
      {ticket.appIds.map((a) => (
        <div key={`${a}:${gen}`} className={`relative min-h-0 flex-1 ${tab === a ? 'flex flex-col' : 'hidden'}`}>
          <BrowserFrame appId={a} initialPath={APPS[a].startPath} render={APPS[a].render} />
        </div>
      ))}
      <div className={`min-h-0 flex-1 overflow-auto rounded-xl border border-slate-300 bg-white p-3 ${tab === 'console' ? 'block' : 'hidden'}`}>
        <ApiConsole appIds={ticket.appIds} />
      </div>
    </div>
  )
}

function ToolsPanel({ ticket, draft }: { ticket: Ticket; draft: TicketDraft }) {
  const tab = useWorkspace((s) => s.toolTab)
  const setTab = useWorkspace((s) => s.setToolTab)
  const tabs: { id: ToolTab; label: string }[] = [
    { id: 'report', label: ticket.type === 'exploratory' ? 'Bug reports' : 'Verdict & reports' },
    ...(ticket.type === 'feature' ? [{ id: 'checklist' as const, label: 'Checklist' }] : []),
    { id: 'network', label: 'Network' },
    { id: 'db', label: 'Database' },
  ]
  return (
    <>
      <div role="tablist" aria-label="Tools" className="flex shrink-0 gap-1 overflow-x-auto border-b border-slate-200 px-2 pt-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-t-md border-b-2 px-3 py-1.5 text-xs font-medium whitespace-nowrap ${tab === t.id ? 'border-brand-600 text-brand-800' : 'border-transparent text-slate-600 hover:text-slate-900'}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        {tab === 'report' && <ReportsTab ticket={ticket} draft={draft} />}
        {tab === 'checklist' && <Checklist ticket={ticket} draft={draft} />}
        {tab === 'network' && <NetworkPanel />}
        {tab === 'db' && <DbViewer appIds={ticket.appIds} />}
      </div>
    </>
  )
}

function Timer({ ticket, draft, onExpire }: { ticket: Ticket; draft: TicketDraft; onExpire(): void }) {
  const deadline = new Date(draft.startedAt).getTime() + (ticket.timeLimitMin ?? 0) * 60_000
  const [now, setNow] = useState(() => Date.now())
  const warned = useRef(false)
  const expired = useRef(false)
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  const left = Math.max(0, deadline - now)
  useEffect(() => {
    if (left <= 120_000 && left > 0 && !warned.current) {
      warned.current = true
      toast({ icon: '⏱', title: '2 minutes left', body: 'Your session submits automatically when the timer reaches zero.' })
    }
    if (left === 0 && !expired.current) {
      expired.current = true
      onExpire()
    }
  }, [left, onExpire])
  const m = Math.floor(left / 60_000)
  const s = Math.floor((left % 60_000) / 1000)
  return (
    <span
      role="timer"
      aria-label={`${m} minutes ${s} seconds left`}
      className={`rounded-md px-2 py-1 font-mono text-sm tabular-nums ${left <= 120_000 ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-700'}`}
    >
      ⏱ {String(m).padStart(2, '0')}:{String(s).padStart(2, '0')}
    </span>
  )
}

function useSubmit(ticket: Ticket, attemptNo: number) {
  const navigate = useNavigate()
  const submitAttempt = useProgress((s) => s.submitAttempt)
  return useCallback(
    (timedOut: boolean) => {
      const draft = useProgress.getState().drafts[ticket.id]
      if (!draft) return
      const exploratory = ticket.type === 'exploratory'
      const reports = exploratory || draft.verdict === 'fail' ? draft.reports : []
      const sub = { verdict: exploratory ? null : draft.verdict, reports, criteria: draft.criteria, hintsUsed: draft.hintsUsed }
      const result = grade(ticket, sub)
      const { newBadges } = submitAttempt({ ticketId: ticket.id, ...sub, score: result.score, breakdown: result.breakdown, timestamp: new Date().toISOString(), timedOut })
      for (const id of newBadges) {
        const b = BADGES.find((x) => x.id === id)
        if (b) toast({ icon: b.icon, title: `Badge earned: ${b.name}`, body: b.description })
      }
      if (timedOut) toast({ icon: '⏱', title: "Time's up", body: 'Your session was submitted automatically.' })
      navigate(`/lab/${ticket.id}/report/${attemptNo + 1}`)
    },
    [ticket, attemptNo, submitAttempt, navigate],
  )
}

function SubmitDialog({ ticket, draft, onCancel, onSubmit }: { ticket: Ticket; draft: TicketDraft; onCancel(): void; onSubmit(): void }) {
  const exploratory = ticket.type === 'exploratory'
  const problems: string[] = []
  if (!exploratory && !draft.verdict) problems.push('Choose a verdict in the "Verdict & reports" tab.')
  if (!exploratory && draft.verdict === 'fail' && draft.reports.length === 0) problems.push('A "fail" verdict needs at least one bug report.')
  const warnings: string[] = []
  if (exploratory && draft.reports.length === 0) warnings.push("You haven't filed any bug reports.")
  if (ticket.type === 'feature') {
    const unmarked = (ticket.acceptanceCriteria ?? []).filter((_, i) => (draft.criteria[String(i)] ?? 'untested') === 'untested').length
    if (unmarked) warnings.push(`${unmarked} acceptance criteri${unmarked === 1 ? 'on is' : 'a are'} not marked (−5 points each).`)
  }
  if (!exploratory && draft.verdict !== 'fail' && draft.reports.length > 0) warnings.push(`Your ${draft.reports.length} bug report(s) won't be sent because your verdict isn't "fail".`)
  const verdictLabel = verdictOptions(ticket).find((v) => v.value === draft.verdict)?.label

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4" onKeyDown={(e) => e.key === 'Escape' && onCancel()}>
      <div role="dialog" aria-modal="true" aria-labelledby="submit-title" className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
        <h2 id="submit-title" className="text-lg font-semibold">
          Submit {ticket.id}?
        </h2>
        <dl className="mt-3 space-y-1 text-sm">
          {!exploratory && (
            <div className="flex justify-between">
              <dt className="text-slate-500">Verdict</dt>
              <dd className="font-medium">{verdictLabel ?? '—'}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-slate-500">Bug reports</dt>
            <dd className="font-medium">{draft.reports.length}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-500">Hints used</dt>
            <dd className="font-medium">{draft.hintsUsed}</dd>
          </div>
        </dl>
        {problems.length > 0 && (
          <ul className="mt-3 space-y-1 rounded-lg bg-rose-50 p-3 text-sm text-rose-800" role="alert">
            {problems.map((p) => (
              <li key={p}>• {p}</li>
            ))}
          </ul>
        )}
        {warnings.length > 0 && (
          <ul className="mt-3 space-y-1 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            {warnings.map((p) => (
              <li key={p}>• {p}</li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-slate-500">You'll get your score and feedback straight away. You can retry any ticket.</p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={onCancel} autoFocus>
            Keep testing
          </Button>
          <Button onClick={onSubmit} disabled={problems.length > 0}>
            Submit for grading
          </Button>
        </div>
      </div>
    </div>
  )
}
