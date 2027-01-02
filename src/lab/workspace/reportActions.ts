// The open (autosaved) bug report, and attaching request / SQL evidence to any report.
import type { BugReport, Evidence, Ticket, TicketDraft } from '../../types'
import { useProgress } from '../../store/progress'
import { draftSession, reportFromNote } from '../session/session'
import { addEvidence, evidenceList, MAX_EVIDENCE_PER_REPORT } from './evidence'

export const newReport = (): BugReport => ({
  id: `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
  title: '',
  steps: ['', ''],
  expected: '',
  actual: '',
  severity: '',
  priority: '',
  category: '',
  area: '',
})

const withoutId = ({ id: _id, ...rest }: BugReport) => JSON.stringify(rest)

/** What the open report looked like before any edits: its saved version, or the blank it started as. */
function startingPoint(draft: TicketDraft, r: BugReport): BugReport | null {
  const saved = draft.reports.find((x) => x.id === r.id)
  if (saved) return saved
  const note = r.noteId ? draft.session?.notes.find((n) => n.id === r.noteId) : undefined
  return note ? reportFromNote(note) : newReport()
}

/** True when the open report has changes that Save report would keep. */
export function openReportChanged(draft: TicketDraft): boolean {
  const r = draft.openReport
  if (!r) return false
  const base = startingPoint(draft, r)
  return !base || withoutId(base) !== withoutId(r)
}

/** The draft's reports with the open report kept in them (when it has changes), and no open report. */
export function keepOpen(draft: TicketDraft): Pick<TicketDraft, 'reports' | 'openReport'> {
  const r = draft.openReport
  if (!r || !openReportChanged(draft)) return { reports: draft.reports, openReport: undefined }
  const exists = draft.reports.some((x) => x.id === r.id)
  return { reports: exists ? draft.reports.map((x) => (x.id === r.id ? r : x)) : [...draft.reports, r], openReport: undefined }
}

/** Open a report in the form. One that is already open with changes is kept first, so nothing is lost. */
export function openReportInForm(ticketId: string, r: BugReport) {
  const { drafts, updateDraft } = useProgress.getState()
  const draft = drafts[ticketId]
  if (!draft) return
  if (draft.openReport?.id === r.id) return updateDraft(ticketId, { openReport: r })
  updateDraft(ticketId, { ...keepOpen(draft), openReport: r })
}

export type AttachTarget = { kind: 'open' } | { kind: 'report'; id: string } | { kind: 'note'; noteId: string } | { kind: 'new' }

export type AttachChoice = { target: AttachTarget; icon: string; label: string; detail?: string; full: boolean }

/** Where a piece of evidence can go, the open report first. */
export function attachChoices(ticket: Ticket, draft: TicketDraft): AttachChoice[] {
  const full = (r: BugReport) => evidenceList(r).length >= MAX_EVIDENCE_PER_REPORT
  const title = (r: BugReport) => r.title.trim() || 'Untitled report'
  const open = draft.openReport
  const choices: AttachChoice[] = []
  if (open) choices.push({ target: { kind: 'open' }, icon: '✏️', label: title(open), detail: 'open now', full: full(open) })
  for (const r of draft.reports) if (r.id !== open?.id) choices.push({ target: { kind: 'report', id: r.id }, icon: '📄', label: title(r), full: full(r) })
  const session = draftSession(ticket, draft)
  if (session) {
    session.notes.forEach((n, i) => {
      const written = draft.reports.some((r) => r.noteId === n.id) || open?.noteId === n.id
      if (!written)
        choices.push({ target: { kind: 'note', noteId: n.id }, icon: '📝', label: `Note ${i + 1}: ${n.text || 'Untitled note'}`, detail: 'start its report', full: false })
    })
  } else {
    choices.push({ target: { kind: 'new' }, icon: '＋', label: 'New report', full: false })
  }
  return choices
}

export type AttachResult = { ok: boolean; title: string; body?: string }

/** Add the evidence to the chosen report and open that report in the form. */
export function attachEvidence(ticketId: string, target: AttachTarget, ev: Evidence): AttachResult {
  const { drafts, updateDraft } = useProgress.getState()
  const draft = drafts[ticketId]
  if (!draft) return { ok: false, title: 'Nothing to attach to' }

  let report: BugReport | undefined
  if (target.kind === 'open') report = draft.openReport
  else if (target.kind === 'report') report = draft.reports.find((r) => r.id === target.id)
  else if (target.kind === 'note') {
    const note = draft.session?.notes.find((n) => n.id === target.noteId)
    report = note ? reportFromNote(note) : undefined
  } else report = newReport()
  if (!report) return { ok: false, title: 'That report is gone', body: 'Pick another one.' }

  const { report: next, outcome } = addEvidence(report, ev)
  const name = report.title.trim() || 'Untitled report'
  if (outcome === 'full') return { ok: false, title: `A report can have ${MAX_EVIDENCE_PER_REPORT} pieces of evidence`, body: `Remove one from "${name}" to add another.` }

  if (target.kind === 'open') updateDraft(ticketId, { openReport: next })
  else updateDraft(ticketId, { ...keepOpen(draft), openReport: next })
  if (outcome === 'duplicate') return { ok: true, title: 'Already attached', body: `"${name}" already has this evidence.` }
  return { ok: true, title: target.kind === 'note' || target.kind === 'new' ? 'Added to a new report' : `Added to: ${name}` }
}
