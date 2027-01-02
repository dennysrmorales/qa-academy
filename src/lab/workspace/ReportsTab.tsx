// Right panel "Report" tab: the verdict and the bug reports for this ticket.
import { useEffect, useRef, useState } from 'react'
import type { BugReport, Category, Evidence, Priority, Screenshot, Severity, Ticket, TicketDraft, Verdict } from '../../types'
import { CATEGORIES, PRIORITIES, SEVERITIES } from '../../types'
import { APP_AREAS, APP_NAMES } from '../../apps/flags'
import { useProgress } from '../../store/progress'
import { Button, Pill } from '../../components/ui'
import { useNetworkLog } from '../LabContext'
import { networkSummary } from './NetworkPanel'
import { CATEGORY_HELP, CATEGORY_TIPS } from '../../content/categories'
import { useWorkspace } from './workspaceStore'
import { toast } from '../../components/Toasts'
import { ScreenshotGallery } from '../evidence/ScreenshotGallery'
import { MAX_SHOTS_PER_REPORT, fileToWebp, uploadScreenshot, withScreenshots } from '../evidence/screenshots'
import { draftSession } from '../session/session'
import { NotesList, PinnedNote, WriteupNotes } from '../session/SessionPanels'
import { pasteSteps } from './steps'
import { listWords, missingForGrading } from './reportChecks'
import { DraftPill } from './DraftPill'
import { addEvidence, evidenceList, MAX_EVIDENCE_PER_REPORT, removeEvidence } from './evidence'
import { newReport, openReportChanged, openReportInForm } from './reportActions'

/** Add screenshots to a report, up to the limit. Says so when some didn't fit. */
function addShots(r: BugReport, shots: Screenshot[]): BugReport {
  const have = r.screenshots ?? []
  const room = Math.max(0, MAX_SHOTS_PER_REPORT - have.length)
  if (shots.length > room) {
    toast({
      icon: '⚠️',
      title: `A report can have ${MAX_SHOTS_PER_REPORT} screenshots`,
      body: room ? `Only ${room} more fit, so ${shots.length - room} weren't added.` : 'Remove one to add another.',
    })
  }
  return withScreenshots(r, [...have, ...shots.slice(0, room)])
}

export function verdictOptions(ticket: Ticket): { value: Verdict; label: string; help: string }[] {
  const verify = ticket.type === 'verify'
  return [
    { value: 'pass', label: verify ? 'Verified (the fix works)' : 'Pass', help: verify ? 'Close the bug.' : 'Everything works as specified.' },
    { value: 'fail', label: verify ? 'Reopen (still broken)' : 'Fail: bug found', help: 'File at least one bug report below.' },
    { value: 'cannot_reproduce', label: 'Cannot reproduce', help: 'You followed the steps carefully and it does not happen.' },
    { value: 'works_as_designed', label: 'Works as designed', help: 'The behaviour is intended and documented.' },
  ]
}

export function ReportsTab({ ticket, draft, readOnly = false }: { ticket: Ticket; draft: TicketDraft; readOnly?: boolean }) {
  const updateDraft = useProgress((s) => s.updateDraft)
  // The open report is part of the draft (autosaved), so switching tabs or reloading keeps it.
  const editing = readOnly ? null : (draft.openReport ?? null)
  const setEditing = (r: BugReport | null) => (r ? openReportInForm(ticket.id, r) : updateDraft(ticket.id, { openReport: undefined }))
  const exploratory = ticket.type === 'exploratory'
  const needsReports = exploratory || draft.verdict === 'fail'
  // In a session's write-up, reports only come from notes, so nothing may start a report by itself.
  const session = readOnly ? null : draftSession(ticket, draft)
  const fromNotesOnly = !!session

  // A screenshot captured from the app area with no report open starts a new report.
  // (With a report open, the form picks it up itself.)
  const pendingShots = useWorkspace((s) => s.pendingShots)
  const takeShots = useWorkspace((s) => s.takeShots)
  const hasOpen = !!editing
  useEffect(() => {
    if (hasOpen || readOnly || pendingShots.length === 0) return
    const shots = takeShots()
    if (!shots.length) return
    if (fromNotesOnly) {
      toast({ icon: '📷', title: 'Open a report first', body: 'Choose "Write bug report" or "Edit report" on a note, then capture again. Screenshots taken with a report open go straight into it.' })
      return
    }
    openReportInForm(ticket.id, addShots(newReport(), shots))
  }, [hasOpen, readOnly, pendingShots, takeShots, ticket.id, fromNotesOnly])

  const saveReport = (r: BugReport) => {
    const exists = draft.reports.some((x) => x.id === r.id)
    updateDraft(ticket.id, { reports: exists ? draft.reports.map((x) => (x.id === r.id ? r : x)) : [...draft.reports, r], openReport: undefined })
  }
  const autosave = (r: BugReport) => updateDraft(ticket.id, { openReport: r })
  const deleteReport = (id: string) => updateDraft(ticket.id, { reports: draft.reports.filter((x) => x.id !== id) })

  if (readOnly) return <SubmittedAnswers ticket={ticket} draft={draft} />

  if (editing) {
    const noteIndex = session && editing.noteId ? session.notes.findIndex((n) => n.id === editing.noteId) : -1
    const note = noteIndex >= 0 ? session!.notes[noteIndex] : null
    return (
      <>
        {note && <PinnedNote note={note} index={noteIndex} severity={session!.severities[note.id]} />}
        <BugReportForm
          key={editing.id}
          ticket={ticket}
          initial={editing}
          changed={openReportChanged(draft)}
          onChange={autosave}
          onSave={saveReport}
          onDiscard={() => setEditing(null)}
        />
      </>
    )
  }

  if (session) {
    const loose = draft.reports.filter((r) => !r.noteId || !session.notes.some((n) => n.id === r.noteId))
    return (
      <div className="space-y-4 p-3 text-sm">
        <WriteupNotes session={session} reports={draft.reports} onWrite={setEditing} onEdit={setEditing} onDelete={(r) => deleteReport(r.id)} />
        {loose.length > 0 && (
          <section>
            <h3 className="mb-2 font-semibold text-slate-900">Other reports</h3>
            <ul className="space-y-2">
              {loose.map((r) => (
                <li key={r.id} className="rounded-lg border border-slate-200 bg-white p-2.5">
                  <p className="font-medium text-slate-900">{r.title || 'Untitled report'}</p>
                  <DraftPill r={r} />
                  <div className="mt-2 flex gap-3 text-xs">
                    <button type="button" className="text-brand-700 underline" onClick={() => setEditing(r)}>
                      Edit
                    </button>
                    <button type="button" className="text-rose-700 underline" onClick={() => deleteReport(r.id)}>
                      Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-4 p-3 text-sm">
      {!exploratory && (
        <fieldset>
          <legend className="mb-2 font-semibold text-slate-900">1. Your verdict</legend>
          <div className="space-y-1.5">
            {verdictOptions(ticket).map((v) => (
              <label key={v.value} className={`flex cursor-pointer items-start gap-2 rounded-lg border p-2 ${draft.verdict === v.value ? 'border-brand-500 bg-brand-50' : 'border-slate-200 hover:bg-slate-50'}`}>
                <input
                  type="radio"
                  name="verdict"
                  className="mt-0.5 accent-brand-600"
                  checked={draft.verdict === v.value}
                  onChange={() => updateDraft(ticket.id, { verdict: v.value })}
                />
                <span>
                  <span className="font-medium text-slate-900">{v.label}</span>
                  <span className="block text-xs text-slate-500">{v.help}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="font-semibold text-slate-900">{exploratory ? 'Bug reports' : '2. Bug reports'}</h3>
          <Button size="sm" onClick={() => setEditing(newReport())} disabled={!needsReports}>
            + New bug report
          </Button>
        </div>
        {!needsReports && draft.reports.length === 0 && <p className="text-xs text-slate-500">Bug reports are only needed when your verdict is "{verdictOptions(ticket)[1].label}".</p>}
        {!needsReports && draft.reports.length > 0 && (
          <p className="mb-2 rounded bg-amber-50 p-2 text-xs text-amber-900">Your verdict isn't "fail", so these reports won't be submitted.</p>
        )}
        <ul className="space-y-2">
          {draft.reports.map((r, i) => (
            <li key={r.id} className="rounded-lg border border-slate-200 bg-white p-2.5">
              <p className="font-medium text-slate-900">
                {i + 1}. {r.title || <span className="text-slate-400 italic">Untitled report</span>}
              </p>
              <div className="mt-1 flex flex-wrap gap-1">
                <DraftPill r={r} />
                {r.category && <Pill>{r.category}</Pill>}
                {r.area && <Pill color="blue">{r.area}</Pill>}
                {r.severity && <Pill color="amber">{r.severity}</Pill>}
                {evidenceList(r).length > 0 && <Pill color="violet">📎 {evidenceList(r).length} evidence</Pill>}
                {!!r.screenshots?.length && (
                  <Pill color="violet">
                    📷 {r.screenshots.length} screenshot{r.screenshots.length === 1 ? '' : 's'}
                  </Pill>
                )}
              </div>
              <div className="mt-2 flex gap-3 text-xs">
                <button type="button" className="text-brand-700 underline" onClick={() => setEditing(r)}>
                  Edit
                </button>
                <button type="button" className="text-rose-700 underline" onClick={() => deleteReport(r.id)}>
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

/** The submitted verdict and reports, shown read-only when looking at a finished ticket. */
function SubmittedAnswers({ ticket, draft }: { ticket: Ticket; draft: TicketDraft }) {
  const exploratory = ticket.type === 'exploratory'
  const verdict = verdictOptions(ticket).find((v) => v.value === draft.verdict)
  return (
    <div className="space-y-4 p-3 text-sm">
      {!exploratory && (
        <section>
          <h3 className="mb-2 font-semibold text-slate-900">1. Your verdict</h3>
          <p className="rounded-lg border border-brand-500 bg-brand-50 p-2 font-medium text-slate-900">{verdict?.label ?? 'No verdict'}</p>
        </section>
      )}
      {draft.session && (
        <section>
          <h3 className="mb-2 font-semibold text-slate-900">Session notes</h3>
          <NotesList notes={draft.session.notes} />
        </section>
      )}
      <section>
        <h3 className="mb-2 font-semibold text-slate-900">{exploratory ? 'Bug reports' : '2. Bug reports'}</h3>
        {draft.reports.length === 0 && <p className="text-xs text-slate-500">No bug reports were submitted.</p>}
        <ol className="space-y-2">
          {draft.reports.map((r, i) => (
            <li key={r.id} className="rounded-lg border border-slate-200 bg-white p-2.5">
              <p className="font-medium text-slate-900">
                {i + 1}. {r.title || <span className="text-slate-400 italic">Untitled report</span>}
              </p>
              <div className="mt-1 flex flex-wrap gap-1">
                {r.category && <Pill>{r.category}</Pill>}
                {r.area && <Pill color="blue">{r.area}</Pill>}
                {r.severity && <Pill color="amber">{r.severity}</Pill>}
                {r.priority && <Pill>{r.priority}</Pill>}
              </div>
              {r.steps.length > 0 && (
                <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-xs text-slate-700">
                  {r.steps.map((step, j) => (
                    <li key={j}>{step}</li>
                  ))}
                </ol>
              )}
              {(r.expected || r.actual) && (
                <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 text-xs">
                  <dt className="text-slate-500">Expected</dt>
                  <dd className="text-slate-800">{r.expected || '—'}</dd>
                  <dt className="text-slate-500">Actual</dt>
                  <dd className="text-slate-800">{r.actual || '—'}</dd>
                </dl>
              )}
              {evidenceList(r).map((ev, k) => (
                <p key={k} className="mt-2 truncate rounded bg-violet-50 px-2 py-1 font-mono text-xs text-violet-900">
                  📎 {ev.summary}
                </p>
              ))}
              {!!r.screenshots?.length && (
                <div className="mt-2">
                  <ScreenshotGallery shots={r.screenshots} />
                </div>
              )}
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}

function BugReportForm({
  ticket,
  initial,
  changed,
  onChange,
  onSave,
  onDiscard,
}: {
  ticket: Ticket
  initial: BugReport
  /** The report differs from its saved version (or from blank). */
  changed: boolean
  /** Autosave: called with every change. */
  onChange(r: BugReport): void
  onSave(r: BugReport): void
  onDiscard(): void
}) {
  const [r, setR] = useState<BugReport>(initial)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  // Autosave every change into the draft, so switching tabs or reloading loses nothing.
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    onChange(r)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r])
  const [attempted, setAttempted] = useState(false)
  const [showCategoryHelp, setShowCategoryHelp] = useState(false)
  const entries = useNetworkLog((s) => s.entries)
  const lastSql = useWorkspace((s) => s.lastSql)
  const set = (patch: Partial<BugReport>) => setR((x) => ({ ...x, ...patch }))

  // ---- Screenshots ----
  const captureApp = useWorkspace((s) => s.captureApp)
  const pendingShots = useWorkspace((s) => s.pendingShots)
  const takeShots = useWorkspace((s) => s.takeShots)
  const [shotBusy, setShotBusy] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  // The latest report, for async work (uploads) that finishes after more edits.
  const current = useRef(r)
  useEffect(() => {
    current.current = r
  }, [r])
  const shots = r.screenshots ?? []
  const full = shots.length >= MAX_SHOTS_PER_REPORT
  const putShots = (added: Screenshot[]) => setR(addShots(current.current, added))

  // Captured with the 📷 button in the app's address bar while this form is open.
  useEffect(() => {
    if (pendingShots.length === 0) return
    const taken = takeShots()
    if (taken.length) setR(addShots(current.current, taken))
  }, [pendingShots, takeShots])

  const run = async (what: string, job: () => Promise<Screenshot[]>) => {
    setShotBusy(what)
    try {
      putShots(await job())
    } catch (e) {
      toast({ icon: '⚠️', title: "Couldn't add the screenshot", body: e instanceof Error ? e.message : String(e) })
    } finally {
      setShotBusy(null)
    }
  }
  /** Uploaded or pasted image files. Only as many as still fit are converted and sent. */
  const addFiles = (files: File[]) => {
    const images = files.filter((f) => f.type.startsWith('image/'))
    if (images.length < files.length) toast({ icon: '⚠️', title: 'Only images can be attached', body: 'Choose PNG, JPEG or WebP files.' })
    if (!images.length) return
    const room = Math.max(0, MAX_SHOTS_PER_REPORT - (current.current.screenshots?.length ?? 0))
    if (images.length > room) {
      toast({
        icon: '⚠️',
        title: `A report can have ${MAX_SHOTS_PER_REPORT} screenshots`,
        body: room ? `Only ${room} more fit, so ${images.length - room} weren't added.` : 'Remove one to add another.',
      })
    }
    const take = images.slice(0, room)
    if (!take.length) return
    void run('Saving…', async () => {
      const out: Screenshot[] = []
      for (const f of take) out.push(await uploadScreenshot(await fileToWebp(f)))
      return out
    })
  }
  const env = `${ticket.appIds.map((a) => APP_NAMES[a]).join(' + ')} · ${ticket.environment} · ${ticket.build}`
  const areas = ticket.appIds.length > 1 ? ticket.appIds.flatMap((a) => APP_AREAS[a].map((x) => ({ value: x, label: `${APP_NAMES[a]}: ${x}` }))) : APP_AREAS[ticket.appIds[0]].map((x) => ({ value: x, label: x }))

  // Only a title is needed to save. Category and area are needed for grading: flagged, not required.
  const missing = r.title.trim() ? [] : ['title']
  const forGrading = missingForGrading(r)
  const field = 'w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm'
  const label = 'mb-1 block text-xs font-medium text-slate-700'

  const attached = new Set(evidenceList(r).map((e) => e.summary + JSON.stringify(e.payload)))
  const evidenceChoices: Evidence[] = [
    ...(lastSql ? [lastSql] : []),
    ...[...entries]
      .reverse()
      .slice(0, 15)
      .map((e) => ({
        kind: 'network' as const,
        summary: `${APP_NAMES[e.appId]}: ${networkSummary(e)}`,
        payload: { method: e.method, url: e.url, status: e.status, request: e.requestBody, response: e.responseBody },
      })),
  ].filter((e) => !attached.has(e.summary + JSON.stringify(e.payload)))

  return (
    <form
      className="space-y-3 p-3 text-sm"
      onPaste={(e) => {
        const files = [...e.clipboardData.files].filter((f) => f.type.startsWith('image/'))
        if (!files.length) return // ordinary text paste
        e.preventDefault()
        addFiles(files)
      }}
      onSubmit={(e) => {
        e.preventDefault()
        setAttempted(true)
        if (missing.length) return
        onSave({ ...r, steps: r.steps.map((s) => s.trim()).filter(Boolean) })
        if (forGrading.length)
          toast({ icon: '📝', title: 'Saved as a draft', body: `It still needs a ${listWords(forGrading)} before it can be graded.` })
      }}
    >
      <h3 className="font-semibold text-slate-900">Bug report</h3>
      <div>
        <label htmlFor="br-title" className={label}>
          Title
        </label>
        <input id="br-title" value={r.title} onChange={(e) => set({ title: e.target.value })} className={field} placeholder="What is wrong, and where?" />
      </div>
      <div>
        <span className={label}>Environment</span>
        <p className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600">{env}</p>
      </div>
      <fieldset>
        <legend className={label}>
          Steps to reproduce <span className="font-normal text-slate-400">(tip: paste a whole list into a box to fill several steps)</span>
        </legend>
        <ol className="space-y-1.5">
          {r.steps.map((s, i) => (
            <li key={i} className="flex items-center gap-1.5">
              <span className="w-5 text-right text-xs text-slate-500">{i + 1}.</span>
              <label className="sr-only" htmlFor={`br-step-${i}`}>
                Step {i + 1}
              </label>
              <input
                id={`br-step-${i}`}
                value={s}
                onChange={(e) => set({ steps: r.steps.map((x, j) => (j === i ? e.target.value : x)) })}
                onPaste={(e) => {
                  // A pasted list becomes one step per line.
                  const next = pasteSteps(r.steps, i, e.clipboardData.getData('text'))
                  if (!next) return
                  e.preventDefault()
                  set({ steps: next })
                }}
                className={field}
              />
              {r.steps.length > 1 && (
                <button type="button" aria-label={`Remove step ${i + 1}`} className="px-1 text-slate-400 hover:text-rose-600" onClick={() => set({ steps: r.steps.filter((_, j) => j !== i) })}>
                  ✕
                </button>
              )}
            </li>
          ))}
        </ol>
        <button type="button" className="mt-1 text-xs text-brand-700 underline" onClick={() => set({ steps: [...r.steps, ''] })}>
          + Add step
        </button>
      </fieldset>
      <div className="grid gap-2 sm:grid-cols-2">
        <div>
          <label htmlFor="br-exp" className={label}>
            Expected result
          </label>
          <textarea id="br-exp" rows={2} value={r.expected} onChange={(e) => set({ expected: e.target.value })} className={field} />
        </div>
        <div>
          <label htmlFor="br-act" className={label}>
            Actual result
          </label>
          <textarea id="br-act" rows={2} value={r.actual} onChange={(e) => set({ actual: e.target.value })} className={field} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor="br-sev" className={label}>
            Severity
          </label>
          <select id="br-sev" value={r.severity} onChange={(e) => set({ severity: e.target.value as Severity })} className={field}>
            <option value="">Choose…</option>
            {SEVERITIES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="br-pri" className={label}>
            Priority
          </label>
          <select id="br-pri" value={r.priority} onChange={(e) => set({ priority: e.target.value as Priority })} className={field}>
            <option value="">Choose…</option>
            {PRIORITIES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <div>
          <div className="mb-1 flex items-center gap-1">
            <label htmlFor="br-cat" className="text-xs font-medium text-slate-700">
              Category
            </label>
            <button
              type="button"
              aria-expanded={showCategoryHelp}
              aria-controls="br-cat-help"
              title="What do the categories mean?"
              onClick={() => setShowCategoryHelp((v) => !v)}
              className={`grid h-4 w-4 place-items-center rounded-full border text-[10px] leading-none font-bold ${showCategoryHelp ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-400 text-slate-500 hover:border-brand-600 hover:text-brand-700'}`}
            >
              ?<span className="sr-only"> What do the categories mean?</span>
            </button>
          </div>
          <select id="br-cat" value={r.category} onChange={(e) => set({ category: e.target.value as Category })} className={field}>
            <option value="">Choose…</option>
            {CATEGORIES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="br-area" className={label}>
            Affected area
          </label>
          <select id="br-area" value={r.area} onChange={(e) => set({ area: e.target.value })} className={field}>
            <option value="">Choose…</option>
            {areas.map((a) => (
              <option key={a.label} value={a.value}>
                {a.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      {r.category && !showCategoryHelp && <p className="-mt-1 text-xs text-slate-500"><strong className="text-slate-700">{r.category}:</strong> {CATEGORY_HELP[r.category].definition}</p>}
      {showCategoryHelp && (
        <CategoryHelpPanel
          selected={r.category}
          onPick={(c) => {
            set({ category: c })
            setShowCategoryHelp(false)
          }}
          onClose={() => setShowCategoryHelp(false)}
        />
      )}
      <fieldset>
        <legend className={label}>
          Screenshots{' '}
          <span className="font-normal text-slate-400">
            (optional, count as evidence · {shots.length}/{MAX_SHOTS_PER_REPORT})
          </span>
        </legend>
        <ScreenshotGallery shots={shots} onChange={(next) => setR((x) => withScreenshots(x, next))} />
        <div className={`flex flex-wrap items-center gap-2 ${shots.length ? 'mt-2' : ''}`}>
          <Button
            size="sm"
            variant="secondary"
            disabled={!captureApp || !!shotBusy || full}
            title={captureApp ? 'Capture what is on screen in the practice app' : 'Show one of the practice apps to capture it'}
            onClick={() => captureApp && run('Capturing…', async () => [await captureApp()])}
          >
            📷 Capture app
          </Button>
          <Button size="sm" variant="secondary" disabled={!!shotBusy || full} onClick={() => fileInput.current?.click()}>
            ⬆ Upload image
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            multiple
            className="hidden"
            aria-label="Upload screenshot images"
            onChange={(e) => {
              addFiles([...(e.target.files ?? [])])
              e.target.value = ''
            }}
          />
          {shotBusy && (
            <span role="status" className="text-xs text-slate-500">
              {shotBusy}
            </span>
          )}
        </div>
        <p className="mt-1 text-xs text-slate-500">
          {full ? `That's the limit of ${MAX_SHOTS_PER_REPORT}. Remove one to add another.` : 'Tip: you can also paste an image here with Ctrl+V. Add a caption like "Before" and "After" to show a change.'}
        </p>
      </fieldset>
      <div>
        <label htmlFor="br-ev" className={label}>
          Request or SQL evidence <span className="font-normal text-slate-400">(optional, earns a bonus)</span>
        </label>
        {evidenceList(r).length > 0 && (
          <ul className="mb-1.5 space-y-1">
            {evidenceList(r).map((ev, i) => (
              <li key={i} className="flex items-center gap-2 rounded-lg bg-violet-50 px-2.5 py-1.5 text-xs text-violet-900">
                {ev.kind === 'sql' ? '🗄️' : '🌐'} <span className="flex-1 truncate font-mono">{ev.summary}</span>
                <button type="button" className="underline" aria-label={`Remove evidence ${i + 1}`} onClick={() => setR((x) => removeEvidence(x, i))}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
        {evidenceList(r).length >= MAX_EVIDENCE_PER_REPORT ? (
          <p className="text-xs text-slate-500">That's the limit of {MAX_EVIDENCE_PER_REPORT}. Remove one to add another.</p>
        ) : (
          <select
            id="br-ev"
            value=""
            onChange={(e) => {
              const ev = evidenceChoices[Number(e.target.value)]
              if (!ev) return
              const res = addEvidence(r, ev)
              if (res.outcome === 'duplicate') toast({ icon: '📎', title: 'Already attached' })
              setR(res.report)
            }}
            className={field}
          >
            <option value="">{evidenceChoices.length ? (evidenceList(r).length ? 'Add another request or SQL result…' : 'Attach a request or SQL result…') : 'Use the app or run a query first'}</option>
            {evidenceChoices.map((ev, i) => (
              <option key={i} value={i}>
                {ev.summary}
              </option>
            ))}
          </select>
        )}
      </div>
      {attempted && missing.length > 0 && (
        <p role="alert" className="text-xs text-rose-700">
          Please add a title to save the report.
        </p>
      )}
      {forGrading.length > 0 && (
        <p className="text-xs text-amber-800">
          You can save now. Before you submit, add a {listWords(forGrading)}: grading matches your report to a bug using them.
        </p>
      )}
      {confirmDiscard ? (
        <div role="alert" className="flex flex-wrap items-center gap-2 rounded-lg bg-rose-50 p-2 text-xs text-rose-900">
          <span className="flex-1">Throw away the changes to this report?</span>
          <Button size="sm" variant="secondary" onClick={() => setConfirmDiscard(false)}>
            Keep editing
          </Button>
          <Button size="sm" variant="danger" onClick={onDiscard}>
            Discard changes
          </Button>
        </div>
      ) : (
        <div className="flex items-center gap-2 pt-1">
          <Button type="submit">Save report</Button>
          <Button variant="secondary" onClick={() => (changed ? setConfirmDiscard(true) : onDiscard())}>
            {changed ? 'Discard changes' : 'Close'}
          </Button>
          <span className="ml-auto text-xs text-slate-500" aria-live="polite">
            {changed ? '✓ Autosaved · safe to switch tabs' : ''}
          </span>
        </div>
      )}
    </form>
  )
}

/** Every category with its definition and an example; picking one fills in the dropdown. */
function CategoryHelpPanel({ selected, onPick, onClose }: { selected: Category | ''; onPick(c: Category): void; onClose(): void }) {
  return (
    <section id="br-cat-help" aria-label="Bug categories" className="rounded-lg border border-brand-200 bg-brand-50/40 p-2.5 text-xs">
      <div className="mb-1.5 flex items-center justify-between">
        <h4 className="font-semibold text-slate-900">Which category?</h4>
        <button type="button" className="text-slate-500 underline" onClick={onClose}>
          Close
        </button>
      </div>
      <ul className="mb-2 space-y-1 text-slate-700">
        {CATEGORY_TIPS.map((t) => (
          <li key={t}>💡 {t}</li>
        ))}
      </ul>
      <ul className="max-h-72 space-y-1.5 overflow-auto pr-1">
        {CATEGORIES.map((c) => {
          const h = CATEGORY_HELP[c]
          return (
            <li key={c} className={`rounded-md border bg-white p-2 ${selected === c ? 'border-brand-500' : 'border-slate-200'}`}>
              <div className="flex items-start gap-2">
                <p className="flex-1">
                  <strong className="text-slate-900">{c}</strong>
                  <span className="text-slate-700">: {h.definition}</span>
                </p>
                <button type="button" className="shrink-0 rounded border border-slate-300 px-1.5 py-0.5 text-[11px] hover:bg-slate-50" onClick={() => onPick(c)} aria-label={`Use ${c}`}>
                  {selected === c ? 'Chosen' : 'Use'}
                </button>
              </div>
              {h.example && <p className="mt-0.5 text-slate-500">e.g. {h.example}</p>}
              {h.notTo && <p className="mt-0.5 text-slate-500">↔ {h.notTo}</p>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
