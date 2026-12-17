// Right panel "Report" tab: the verdict and the bug reports for this ticket.
import { useEffect, useState } from 'react'
import type { BugReport, Category, Evidence, Priority, Severity, Ticket, TicketDraft, Verdict } from '../../types'
import { CATEGORIES, PRIORITIES, SEVERITIES } from '../../types'
import { APP_AREAS, APP_NAMES } from '../../apps/flags'
import { useProgress } from '../../store/progress'
import { Button, Pill } from '../../components/ui'
import { useNetworkLog } from '../LabContext'
import { networkSummary } from './NetworkPanel'
import { CATEGORY_HELP, CATEGORY_TIPS } from '../../content/categories'
import { useWorkspace } from './workspaceStore'

export function verdictOptions(ticket: Ticket): { value: Verdict; label: string; help: string }[] {
  const verify = ticket.type === 'verify'
  return [
    { value: 'pass', label: verify ? 'Verified (the fix works)' : 'Pass', help: verify ? 'Close the bug.' : 'Everything works as specified.' },
    { value: 'fail', label: verify ? 'Reopen (still broken)' : 'Fail: bug found', help: 'File at least one bug report below.' },
    { value: 'cannot_reproduce', label: 'Cannot reproduce', help: 'You followed the steps carefully and it does not happen.' },
    { value: 'works_as_designed', label: 'Works as designed', help: 'The behaviour is intended and documented.' },
  ]
}

const newReport = (ticket: Ticket): BugReport => ({
  id: `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
  title: '',
  steps: ['', ''],
  expected: '',
  actual: '',
  severity: '',
  priority: '',
  category: '',
  area: '',
  evidence: undefined,
  ...(ticket ? {} : {}),
})

export function ReportsTab({ ticket, draft, readOnly = false }: { ticket: Ticket; draft: TicketDraft; readOnly?: boolean }) {
  const updateDraft = useProgress((s) => s.updateDraft)
  const pending = useWorkspace((s) => s.pendingEvidence)
  const takeEvidence = useWorkspace((s) => s.takeEvidence)
  const [editing, setEditing] = useState<BugReport | null>(null)
  const exploratory = ticket.type === 'exploratory'
  const needsReports = exploratory || draft.verdict === 'fail'

  // Evidence picked in the Network panel or DB viewer goes into the open report, or a new one.
  useEffect(() => {
    if (!pending) return
    const ev = takeEvidence()
    if (!ev) return
    setEditing((cur) => ({ ...(cur ?? newReport(ticket)), evidence: ev }))
  }, [pending, takeEvidence, ticket])

  const saveReport = (r: BugReport) => {
    const exists = draft.reports.some((x) => x.id === r.id)
    updateDraft(ticket.id, { reports: exists ? draft.reports.map((x) => (x.id === r.id ? r : x)) : [...draft.reports, r] })
    setEditing(null)
  }
  const deleteReport = (id: string) => updateDraft(ticket.id, { reports: draft.reports.filter((x) => x.id !== id) })

  if (readOnly) return <SubmittedAnswers ticket={ticket} draft={draft} />

  if (editing) {
    return <BugReportForm ticket={ticket} initial={editing} onSave={saveReport} onCancel={() => setEditing(null)} />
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
          <Button size="sm" onClick={() => setEditing(newReport(ticket))} disabled={!needsReports}>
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
                {r.category && <Pill>{r.category}</Pill>}
                {r.area && <Pill color="blue">{r.area}</Pill>}
                {r.severity && <Pill color="amber">{r.severity}</Pill>}
                {r.evidence && <Pill color="violet">📎 evidence</Pill>}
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
              {r.evidence && <p className="mt-2 truncate rounded bg-violet-50 px-2 py-1 font-mono text-xs text-violet-900">📎 {r.evidence.summary}</p>}
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}

function BugReportForm({ ticket, initial, onSave, onCancel }: { ticket: Ticket; initial: BugReport; onSave(r: BugReport): void; onCancel(): void }) {
  const [r, setR] = useState<BugReport>(initial)
  const [attempted, setAttempted] = useState(false)
  const [showCategoryHelp, setShowCategoryHelp] = useState(false)
  const entries = useNetworkLog((s) => s.entries)
  const lastSql = useWorkspace((s) => s.lastSql)
  const set = (patch: Partial<BugReport>) => setR((x) => ({ ...x, ...patch }))
  const env = `${ticket.appIds.map((a) => APP_NAMES[a]).join(' + ')} · ${ticket.environment} · ${ticket.build}`
  const areas = ticket.appIds.length > 1 ? ticket.appIds.flatMap((a) => APP_AREAS[a].map((x) => ({ value: x, label: `${APP_NAMES[a]}: ${x}` }))) : APP_AREAS[ticket.appIds[0]].map((x) => ({ value: x, label: x }))

  const missing = [!r.title.trim() && 'title', !r.category && 'category', !r.area && 'affected area'].filter(Boolean) as string[]
  const field = 'w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm'
  const label = 'mb-1 block text-xs font-medium text-slate-700'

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
  ]

  return (
    <form
      className="space-y-3 p-3 text-sm"
      onSubmit={(e) => {
        e.preventDefault()
        setAttempted(true)
        if (missing.length === 0) onSave({ ...r, steps: r.steps.map((s) => s.trim()).filter(Boolean) })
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
        <legend className={label}>Steps to reproduce</legend>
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
      <div>
        <label htmlFor="br-ev" className={label}>
          Evidence <span className="font-normal text-slate-400">(optional, earns a bonus)</span>
        </label>
        {r.evidence ? (
          <div className="flex items-center gap-2 rounded-lg bg-violet-50 px-2.5 py-1.5 text-xs text-violet-900">
            📎 <span className="flex-1 truncate font-mono">{r.evidence.summary}</span>
            <button type="button" className="underline" onClick={() => set({ evidence: undefined })}>
              Remove
            </button>
          </div>
        ) : (
          <select
            id="br-ev"
            value=""
            onChange={(e) => {
              const ev = evidenceChoices[Number(e.target.value)]
              if (ev) set({ evidence: ev })
            }}
            className={field}
          >
            <option value="">{evidenceChoices.length ? 'Attach a request or SQL result…' : 'Use the app or run a query first'}</option>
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
          Please add: {missing.join(', ')}.
        </p>
      )}
      <div className="flex gap-2 pt-1">
        <Button type="submit">Save report</Button>
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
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
