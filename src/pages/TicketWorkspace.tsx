// The Lab workspace: ticket (left) · staging app (middle) · tools (right).
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { AppId, Attempt, SessionPhase, Ticket, TicketDraft } from '../types'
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
import { bestTicket, ticketLock } from '../store/derive'
import { useProgress } from '../store/progress'
import { Button, EmptyState } from '../components/ui'
import { toast } from '../components/Toasts'
import { captureFrame, uploadScreenshot } from '../lab/evidence/screenshots'
import { debriefScore, draftSession, isSessionTicket } from '../lab/session/session'
import { DebriefView, IntroView, NotesTab } from '../lab/session/SessionPanels'
import { endSession, startSession } from '../lab/session/actions'
import { missingForGrading } from '../lab/workspace/reportChecks'
import { keepOpen, openReportChanged } from '../lab/workspace/reportActions'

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

/** A submitted attempt in the shape the workspace panels read. */
function attemptAsDraft(a: Attempt): TicketDraft {
  return {
    ticketId: a.ticketId,
    startedAt: a.timestamp,
    verdict: a.verdict,
    reports: a.reports,
    criteria: a.criteria ?? {},
    hintsUsed: a.hintsUsed,
    revisedFrom: a.revisedFrom,
    ...(a.session ? { session: a.session } : {}),
  }
}

function Workspace({ ticket }: { ticket: Ticket }) {
  const draft = useProgress((s) => s.drafts[ticket.id])
  const startTicket = useProgress((s) => s.startTicket)
  const attempts = useProgress((s) => s.ticketAttempts[ticket.id])
  const attemptNo = attempts?.length ?? 0

  // On entry, start a draft only for a ticket that has never been submitted. A finished ticket opens
  // read-only (view mode) and only gets a new draft when the user chooses Revise or Retake.
  // Runs once, not on every change: submitting deletes the draft just before we navigate away,
  // and that must not create a fresh one.
  useEffect(() => {
    const s = useProgress.getState()
    if (!s.drafts[ticket.id] && !(s.ticketAttempts[ticket.id]?.length ?? 0)) startTicket(ticket.id)
  }, [startTicket, ticket.id])

  const { runtime, error } = useCreateRuntime({ key: `${ticket.id}:${attemptNo}`, snapshot: ticket.snapshot, flags: ticket.bugFlags })

  useEffect(() => {
    useWorkspace.setState({ toolTab: 'report', pendingEvidence: null, lastSql: null, pendingShots: [] })
  }, [ticket.id])

  if (error) return <EmptyState>The practice app failed to start: {error}</EmptyState>
  const viewing = !draft && attemptNo > 0
  const shown = draft ?? (viewing ? attemptAsDraft(attempts![attemptNo - 1]) : undefined)
  if (!shown || !runtime) return <p className="p-8 text-center text-slate-500">Starting the staging environment…</p>
  return (
    <LabProvider runtime={runtime}>
      <WorkspaceLayout ticket={ticket} draft={shown} attemptNo={attemptNo} readOnly={viewing} />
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

function WorkspaceLayout({ ticket, draft, attemptNo, readOnly }: { ticket: Ticket; draft: TicketDraft; attemptNo: number; readOnly: boolean }) {
  const left = useResizable(340, 240, 560, 1)
  const right = useResizable(400, 300, 640, -1)
  const [submitOpen, setSubmitOpen] = useState(false)
  const submit = useSubmit(ticket, attemptNo)
  const navigate = useNavigate()
  const session = readOnly ? null : draftSession(ticket, draft)
  const phase = session?.phase

  return (
    <div className="flex -mx-3 -my-3 h-[calc(100vh-3.5rem)] flex-col">
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-white px-4 py-2">
        <Link to="/lab" className="text-sm text-slate-600 hover:text-brand-700">
          ← Lab
        </Link>
        <span className="font-mono text-sm font-semibold text-slate-800">{ticket.id}</span>
        <span className="hidden truncate text-sm text-slate-600 md:inline">{ticket.title}</span>
        {readOnly ? (
          <ViewModeActions ticket={ticket} attemptNo={attemptNo} />
        ) : (
          <div className="ml-auto flex items-center gap-3">
            {draft.revisedFrom && <span className="text-xs text-slate-500">Revising attempt {draft.revisedFrom}</span>}
            {phase === 'intro' && <span className="text-xs text-slate-600">Not started · the timer starts when you click Start session</span>}
            {session && phase !== 'intro' && <PhaseSteps phase={session.phase} />}
            {/* Session tickets time only the explore phase, and end it instead of submitting. A session
                ticket started before sessions existed (no session in its draft) carries on untimed. */}
            {ticket.timeLimitMin && !isSessionTicket(ticket) && <Timer ticket={ticket} draft={draft} onExpire={() => submit(true)} />}
            {ticket.timeLimitMin && phase === 'explore' && (
              <Timer ticket={ticket} draft={draft} onExpire={() => endSession(ticket.id)} warning="Your session ends when the timer reaches zero. Your notes are kept." />
            )}
            {attemptNo > 0 && phase !== 'intro' && <DiscardButton ticket={ticket} />}
            {phase !== 'debrief' && phase !== 'intro' && <ResetButton />}
            {phase === 'explore' ? (
              <EndSessionButton ticket={ticket} />
            ) : phase === 'debrief' || phase === 'intro' ? null : (
              <Button onClick={() => setSubmitOpen(true)}>Submit</Button>
            )}
          </div>
        )}
      </div>
      {readOnly && <ViewModeBanner ticket={ticket} draft={draft} attemptNo={attemptNo} />}
      {session && phase === 'debrief' ? (
        <div className="flex min-h-0 flex-1 overflow-auto bg-slate-50">
          <DebriefView ticket={ticket} draft={draft} session={session} />
        </div>
      ) : (
      <div className="flex min-h-0 flex-1 flex-col gap-0 bg-slate-50 lg:flex-row">
        <aside
          aria-label="Ticket"
          className="max-h-80 shrink-0 overflow-auto border-b border-slate-200 bg-white lg:max-h-none lg:w-[var(--w)] lg:border-r lg:border-b-0"
          style={{ ['--w' as string]: `${left.size}px` }}
        >
          <TicketPanel ticket={ticket} draft={draft} readOnly={readOnly} />
        </aside>
        <Divider label="Resize ticket panel" handle={left.handle} />
        {phase === 'intro' ? (
          <div className="min-w-0 flex-1 overflow-auto">
            <IntroView
              ticket={ticket}
              onStart={() => startSession(ticket.id)}
              onLeave={() => {
                // Nothing has happened yet: drop the unstarted attempt, so the ticket keeps its status.
                useProgress.getState().discardDraft(ticket.id)
                navigate('/lab')
              }}
            />
          </div>
        ) : (
          <>
        <main aria-label="Staging app" className="flex min-h-[28rem] min-w-0 flex-1 flex-col p-2">
          <AppArea ticket={ticket} readOnly={readOnly} />
        </main>
        <Divider label="Resize tools panel" handle={right.handle} />
        <aside aria-label="QA tools" className="flex min-h-96 shrink-0 flex-col border-t border-slate-200 bg-white lg:border-t-0 lg:border-l">
          <div className="flex h-full flex-col lg:w-[var(--w)]" style={{ ['--w' as string]: `${right.size}px` }}>
            <ToolsPanel ticket={ticket} draft={draft} readOnly={readOnly} />
          </div>
        </aside>
          </>
        )}
      </div>
      )}
      {submitOpen && !readOnly && <SubmitDialog ticket={ticket} draft={draft} onCancel={() => setSubmitOpen(false)} onSubmit={() => submit(false)} />}
    </div>
  )
}

/** Where a three-part session is: explore -> debrief -> write-up. */
function PhaseSteps({ phase }: { phase: SessionPhase }) {
  const steps = [
    { id: 'explore', label: '1 Explore' },
    { id: 'debrief', label: '2 Debrief' },
    { id: 'writeup', label: '3 Write-up' },
  ] as const
  const at = steps.findIndex((s) => s.id === phase)
  return (
    <ol aria-label="Session progress" className="flex items-center gap-1 text-xs">
      {steps.map((s, i) => (
        <li
          key={s.id}
          aria-current={i === at ? 'step' : undefined}
          className={`rounded-full px-2 py-0.5 ${i === at ? 'bg-brand-600 font-semibold text-white' : i < at ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'}`}
        >
          {i < at ? '✓ ' : ''}
          {s.label}
          {s.id === 'writeup' && i === at ? ' · untimed' : ''}
        </li>
      ))}
    </ol>
  )
}

/** Finish the timed part early. */
function EndSessionButton({ ticket }: { ticket: Ticket }) {
  const [confirming, setConfirming] = useState(false)
  if (confirming)
    return (
      <span className="flex items-center gap-2 text-xs">
        End the session? Your notes will be locked.
        <Button size="sm" onClick={() => endSession(ticket.id)}>
          End session
        </Button>
        <button type="button" className="underline" onClick={() => setConfirming(false)}>
          Cancel
        </button>
      </span>
    )
  return <Button onClick={() => setConfirming(true)}>End session</Button>
}

/** Header buttons for a finished ticket opened read-only. */
function ViewModeActions({ ticket, attemptNo }: { ticket: Ticket; attemptNo: number }) {
  const startTicket = useProgress((s) => s.startTicket)
  const rt = useRuntime()
  // Start from the app's starting data, whatever was left in it.
  const begin = async (revise?: number) => {
    await rt.reset()
    window.dispatchEvent(new Event('qa-lab-reset'))
    startTicket(ticket.id, revise)
  }
  return (
    <div className="ml-auto flex flex-wrap items-center gap-2">
      <Link
        to={`/lab/${ticket.id}/report/${attemptNo}`}
        className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-sm font-medium text-slate-700 hover:bg-slate-50"
      >
        See results
      </Link>
      <Button size="sm" variant="secondary" onClick={() => begin(attemptNo)} title="Start a new attempt with your last answers filled in, to fix and resubmit.">
        ✎ Revise
      </Button>
      <Button size="sm" onClick={() => begin()} title="Start a new attempt from a blank slate.">
        ↺ Retake
      </Button>
    </div>
  )
}

function ViewModeBanner({ ticket, draft, attemptNo }: { ticket: Ticket; draft: TicketDraft; attemptNo: number }) {
  const p = useProgress()
  const last = p.ticketAttempts[ticket.id]?.[attemptNo - 1]
  const best = bestTicket(p, ticket.id)
  return (
    <div role="status" className="border-b border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-900">
      <p>
        <strong>🔒 Viewing your submitted attempt {attemptNo}</strong>
        {last && (
          <>
            {' '}
            · Score {last.score}
            {best !== null && best !== last.score && <> · Best {best}</>}
          </>
        )}
        {draft.revisedFrom && <> · revised from attempt {draft.revisedFrom}</>}. Everything is locked. Nothing changes unless you choose Revise or Retake.
      </p>
      <p className="mt-0.5 text-xs text-emerald-800">
        <strong>Revise</strong> starts a new attempt with these answers filled in. <strong>Retake</strong> starts from a blank slate, the real test of whether you can do it from
        scratch. Your best score is kept either way.
      </p>
    </div>
  )
}

/** Throw away an in-progress retake or revision; the ticket goes back to Done. */
function DiscardButton({ ticket }: { ticket: Ticket }) {
  const discardDraft = useProgress((s) => s.discardDraft)
  const rt = useRuntime()
  const [confirming, setConfirming] = useState(false)
  if (confirming)
    return (
      <span className="flex items-center gap-2 text-xs">
        Discard this attempt?
        <Button
          size="sm"
          variant="secondary"
          onClick={async () => {
            await rt.reset()
            window.dispatchEvent(new Event('qa-lab-reset'))
            discardDraft(ticket.id)
          }}
        >
          Discard
        </Button>
        <button type="button" className="underline" onClick={() => setConfirming(false)}>
          Cancel
        </button>
      </span>
    )
  return (
    <Button size="sm" variant="secondary" onClick={() => setConfirming(true)} title="Throw this attempt away. The ticket goes back to Done with your earlier results.">
      ✕ Discard attempt
    </Button>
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

/** Capture this app's frame and upload it. */
function captureAndUpload(frame: HTMLElement | null | undefined) {
  if (!frame) return Promise.reject(new Error('Open one of the practice apps to capture it.'))
  return captureFrame(frame).then((image) => uploadScreenshot(image))
}

/** 📷 in the address bar: capture what's on screen and attach it to the open report (or a new one). */
function CaptureButton({ getFrame }: { getFrame(): HTMLElement | null | undefined }) {
  const attachShot = useWorkspace((s) => s.attachShot)
  const [busy, setBusy] = useState(false)
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true)
        try {
          attachShot(await captureAndUpload(getFrame()))
          toast({ icon: '📷', title: 'Screenshot captured', body: 'It was added to the open bug report, or a new one.' })
        } catch (e) {
          toast({ icon: '⚠️', title: "Couldn't capture the app", body: e instanceof Error ? e.message : String(e) })
        } finally {
          setBusy(false)
        }
      }}
      title="Capture what's on screen in this app and attach it to a bug report"
      className="ml-1 rounded-full px-2 py-1 text-xs font-medium whitespace-nowrap text-slate-700 hover:bg-slate-200 disabled:text-slate-400"
    >
      {busy ? 'Capturing…' : '📷 Capture'}
    </button>
  )
}

function AppArea({ ticket, readOnly }: { ticket: Ticket; readOnly: boolean }) {
  const gen = useGeneration()
  type Tab = AppId | 'console'
  const tabs: Tab[] = ticket.type === 'api' ? ['console', ...ticket.appIds] : [...ticket.appIds, 'console']
  const [tab, setTab] = useState<Tab>(tabs[0])
  const frames = useRef<Partial<Record<AppId, HTMLDivElement | null>>>({})
  const setCaptureApp = useWorkspace((s) => s.setCaptureApp)

  // Let the report form's "Capture app" button capture whichever app is showing.
  useEffect(() => {
    if (readOnly || tab === 'console') {
      setCaptureApp(null)
      return
    }
    setCaptureApp(() => captureAndUpload(frames.current[tab]))
    return () => setCaptureApp(null)
  }, [tab, readOnly, setCaptureApp])
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {readOnly && (
        <div className="absolute inset-0 z-10 grid place-items-center rounded-xl bg-slate-900/5">
          <p className="rounded-lg bg-white px-4 py-3 text-center text-sm text-slate-700 shadow ring-1 ring-slate-200">
            🔒 The app is locked while you view a finished ticket.
            <span className="block text-xs text-slate-500">Choose Revise or Retake to test again.</span>
          </p>
        </div>
      )}
      <div role="tablist" aria-label="Apps" className="mb-1.5 flex gap-1" inert={readOnly}>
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
        <div
          key={`${a}:${gen}`}
          ref={(el) => {
            frames.current[a] = el
          }}
          className={`relative min-h-0 flex-1 ${tab === a ? 'flex flex-col' : 'hidden'}`}
          inert={readOnly}
        >
          <BrowserFrame
            appId={a}
            initialPath={APPS[a].startPath}
            render={APPS[a].render}
            toolbarEnd={readOnly ? undefined : <CaptureButton getFrame={() => frames.current[a]} />}
          />
        </div>
      ))}
      <div className={`min-h-0 flex-1 overflow-auto rounded-xl border border-slate-300 bg-white p-3 ${tab === 'console' ? 'block' : 'hidden'}`} inert={readOnly}>
        <ApiConsole appIds={ticket.appIds} />
      </div>
    </div>
  )
}

function ToolsPanel({ ticket, draft, readOnly }: { ticket: Ticket; draft: TicketDraft; readOnly: boolean }) {
  const tab = useWorkspace((s) => s.toolTab)
  const setTab = useWorkspace((s) => s.setToolTab)
  const session = readOnly ? null : draftSession(ticket, draft)
  const exploring = session?.phase === 'explore'
  const tabs: { id: ToolTab; label: string }[] = [
    { id: 'report', label: exploring ? 'Session notes' : ticket.type === 'exploratory' ? 'Bug reports' : 'Verdict & reports' },
    ...(ticket.type === 'feature' ? [{ id: 'checklist' as const, label: 'Checklist' }] : []),
    // Live tools have nothing to show for a finished ticket (and are locked), so view mode hides them.
    ...(readOnly
      ? []
      : [
          { id: 'network' as const, label: 'Network' },
          { id: 'db' as const, label: 'Database' },
        ]),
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
        {(tab === 'report' || (readOnly && tab !== 'checklist')) &&
          (exploring && session ? <NotesTab ticket={ticket} session={session} /> : <ReportsTab ticket={ticket} draft={draft} readOnly={readOnly} />)}
        {tab === 'checklist' && <Checklist ticket={ticket} draft={draft} readOnly={readOnly} />}
        {!readOnly && tab === 'network' && <NetworkPanel ticket={ticket} />}
        {!readOnly && tab === 'db' && <DbViewer ticket={ticket} />}
      </div>
    </>
  )
}

function Timer({ ticket, draft, onExpire, warning = 'Your session submits automatically when the timer reaches zero.' }: { ticket: Ticket; draft: TicketDraft; onExpire(): void; warning?: string }) {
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
      toast({ icon: '⏱', title: '2 minutes left', body: warning })
    }
    if (left === 0 && !expired.current) {
      expired.current = true
      onExpire()
    }
  }, [left, onExpire, warning])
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
      // A report still open in the form is submitted as it is, so no work is lost.
      const all = keepOpen(draft).reports
      const reports = exploratory || draft.verdict === 'fail' ? all : []
      const sub = { verdict: exploratory ? null : draft.verdict, reports, criteria: draft.criteria, hintsUsed: draft.hintsUsed }
      const result = grade(ticket, sub)
      const { newBadges } = submitAttempt({
        ticketId: ticket.id,
        ...sub,
        score: result.score,
        breakdown: result.breakdown,
        timestamp: new Date().toISOString(),
        timedOut,
        ...(draft.revisedFrom ? { revisedFrom: draft.revisedFrom } : {}),
        ...(draft.session
          ? {
              session: { ...draft.session, startedAt: draft.session.startedAt ?? draft.startedAt },
              debriefScore: debriefScore(ticket, draft.session.answers),
            }
          : {}),
      })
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
  const allReports = keepOpen(draft).reports
  if (!exploratory && draft.verdict === 'fail' && allReports.length === 0) problems.push('A "fail" verdict needs at least one bug report.')
  const warnings: string[] = []
  if (openReportChanged(draft))
    warnings.push(`Your open report "${draft.openReport!.title.trim() || 'Untitled report'}" isn't saved yet. It will be submitted as it is.`)
  if (exploratory && allReports.length === 0) warnings.push("You haven't filed any bug reports.")
  {
    const sent = exploratory || draft.verdict === 'fail' ? allReports : []
    const ungradable = sent.filter((r) => missingForGrading(r).length).length
    if (ungradable)
      warnings.push(
        `${ungradable} report${ungradable === 1 ? ' is' : 's are'} missing a category or affected area. ${ungradable === 1 ? "It can't" : "They can't"} match a bug and will count against your score.`,
      )
  }
  if (draft.session) {
    const unwritten = draft.session.notes.filter((n) => !draft.reports.some((r) => r.noteId === n.id)).length
    if (unwritten) warnings.push(`${unwritten} note${unwritten === 1 ? ' has' : 's have'} no bug report yet. Only reports are graded.`)
  }
  if (ticket.type === 'feature') {
    const unmarked = (ticket.acceptanceCriteria ?? []).filter((_, i) => (draft.criteria[String(i)] ?? 'untested') === 'untested').length
    if (unmarked) warnings.push(`${unmarked} acceptance criteri${unmarked === 1 ? 'on is' : 'a are'} not marked (−5 points each).`)
  }
  if (!exploratory && draft.verdict !== 'fail' && allReports.length > 0) warnings.push(`Your ${allReports.length} bug report(s) won't be sent because your verdict isn't "fail".`)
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
