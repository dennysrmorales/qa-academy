// Changes to the session of a ticket's draft. Kept out of the component files so they stay components-only.
import type { ExploreSession, SessionNote } from '../../types'
import { useProgress } from '../../store/progress'

/** Change the session of a ticket's draft, always starting from the latest saved copy. */
export function patchSession(ticketId: string, fn: (s: ExploreSession) => ExploreSession) {
  const st = useProgress.getState()
  const d = st.drafts[ticketId]
  if (!d?.session) return
  st.updateDraft(ticketId, { session: fn(d.session) })
}

export const setNotes = (ticketId: string, fn: (notes: SessionNote[]) => SessionNote[]) => patchSession(ticketId, (s) => ({ ...s, notes: fn(s.notes) }))

/** Leave the intro screen and start the timed part: the timer counts from now. */
export function startSession(ticketId: string) {
  const st = useProgress.getState()
  const d = st.drafts[ticketId]
  if (!d?.session || d.session.phase !== 'intro') return
  st.updateDraft(ticketId, { startedAt: new Date().toISOString(), session: { ...d.session, phase: 'explore' } })
}

/** End the timed part. Notes are locked from here on. */
export function endSession(ticketId: string) {
  patchSession(ticketId, (s) => (s.phase === 'explore' ? { ...s, phase: 'debrief', endedAt: new Date().toISOString() } : s))
}
