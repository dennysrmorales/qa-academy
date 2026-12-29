// Three-part exploratory sessions: explore (timed, notes only) -> debrief (quiz) -> write-up (untimed).
import type { BugReport, ExploreSession, SessionNote, Ticket, TicketDraft } from '../../types'
import { isCorrect } from '../../components/QuestionView'

/** Whether a ticket runs as a three-part session. */
export const isSessionTicket = (t: Ticket) => t.type === 'exploratory' && !!t.debrief?.length

export const newSession = (): ExploreSession => ({
  phase: 'explore',
  notes: [],
  answers: {},
  severities: {},
})

/**
 * The session a draft is in, or null when the ticket runs the old one-part way. A session ticket
 * whose draft was started before sessions existed has no session: it carries on untimed, with
 * reports written freely, so nothing in progress is lost.
 */
export const draftSession = (t: Ticket, d: TicketDraft): ExploreSession | null => (isSessionTicket(t) && d.session ? d.session : null)

export const newId = (prefix: string) => `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

export const newNote = (text = ''): SessionNote => ({ id: newId('n'), text })

/** Percentage of debrief questions answered correctly (0 when there are none). */
export function debriefScore(t: Ticket, answers: Record<string, number[]>): number {
  const qs = t.debrief ?? []
  if (!qs.length) return 0
  const right = qs.filter((q) => answers[q.id] && isCorrect(q, answers[q.id])).length
  return Math.round((right / qs.length) * 100)
}

/** Every debrief question has an answer. */
export const debriefDone = (t: Ticket, s: ExploreSession) => (t.debrief ?? []).every((q) => !!s.answers[q.id])

/**
 * A blank bug report linked to a session note. Nothing typed is copied in: the note stays on screen
 * as a reference while the report is written. Its screenshots and evidence are attachments, so they
 * come along.
 */
export function reportFromNote(note: SessionNote): BugReport {
  return {
    id: newId('r'),
    title: '',
    steps: ['', ''],
    expected: '',
    actual: '',
    severity: '',
    priority: '',
    category: '',
    area: '',
    noteId: note.id,
    ...(note.evidence ? { evidence: note.evidence } : {}),
    ...(note.screenshots?.length ? { screenshots: note.screenshots.map((s) => ({ ...s })) } : {}),
  }
}

/** Minutes and seconds between two ISO times, e.g. "18:42". */
export function duration(fromIso: string, toIso: string): string {
  const ms = Math.max(0, new Date(toIso).getTime() - new Date(fromIso).getTime())
  const m = Math.floor(ms / 60_000)
  const s = Math.floor((ms % 60_000) / 1000)
  return `${m}:${String(s).padStart(2, '0')}`
}
