// UI for three-part exploratory sessions: session notes (explore), the debrief, and the note list
// the write-up works from.
import { useEffect, useState } from 'react'
import type { BugReport, ExploreSession, Question, SessionNote, Severity, Ticket, TicketDraft } from '../../types'
import { SEVERITIES } from '../../types'
import { Button, Pill } from '../../components/ui'
import { QuestionView } from '../../components/QuestionView'
import { toast } from '../../components/Toasts'
import { ScreenshotGallery } from '../evidence/ScreenshotGallery'
import { MAX_SHOTS_PER_REPORT } from '../evidence/screenshots'
import { useWorkspace } from '../workspace/workspaceStore'
import { debriefDone, newNote, reportFromNote } from './session'
import { patchSession, setNotes } from './actions'
import { DraftPill } from '../workspace/DraftPill'

// ---------------------------------------------------------------- explore: session notes

export function NotesTab({ ticket, session }: { ticket: Ticket; session: ExploreSession }) {
  const [text, setText] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editText, setEditText] = useState('')

  // 📷 Capture and 📎 Attach (Network / Database) add to the newest note, or start one.
  const pendingShots = useWorkspace((s) => s.pendingShots)
  const takeShots = useWorkspace((s) => s.takeShots)
  const pending = useWorkspace((s) => s.pendingEvidence)
  const takeEvidence = useWorkspace((s) => s.takeEvidence)
  useEffect(() => {
    if (!pendingShots.length) return
    const shots = takeShots()
    if (!shots.length) return
    setNotes(ticket.id, (notes) => {
      const last = notes[notes.length - 1]
      if (last && (last.screenshots?.length ?? 0) + shots.length <= MAX_SHOTS_PER_REPORT)
        return [...notes.slice(0, -1), { ...last, screenshots: [...(last.screenshots ?? []), ...shots] }]
      return [...notes, { ...newNote(), screenshots: shots }]
    })
  }, [pendingShots, takeShots, ticket.id])
  useEffect(() => {
    if (!pending) return
    const ev = takeEvidence()
    if (!ev) return
    setNotes(ticket.id, (notes) => {
      const last = notes[notes.length - 1]
      if (last && !last.evidence) return [...notes.slice(0, -1), { ...last, evidence: ev }]
      return [...notes, { ...newNote(), evidence: ev }]
    })
    toast({ icon: '📎', title: 'Evidence added to your notes' })
  }, [pending, takeEvidence, ticket.id])

  const add = () => {
    if (!text.trim()) return
    setNotes(ticket.id, (notes) => [...notes, newNote(text.trim())])
    setText('')
  }

  return (
    <div className="space-y-3 p-3 text-sm">
      <div className="rounded-lg bg-sky-50 p-2.5 text-xs text-sky-900">
        <strong>Part 1 of 3: explore.</strong> Write one short note per problem: what you saw and what you had just done. You'll turn each note into a full bug report after the
        session, with no time limit. 📷 Capture and 📎 Attach add to your newest note.
      </div>
      <div>
        <label htmlFor="note-new" className="mb-1 block text-xs font-medium text-slate-700">
          New note
        </label>
        <textarea
          id="note-new"
          rows={2}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault()
              add()
            }
          }}
          placeholder='e.g. "qty -7 accepted, total = shipping only"'
          className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
        />
        <div className="mt-1 flex items-center gap-2">
          <Button size="sm" onClick={add} disabled={!text.trim()}>
            + Add note
          </Button>
          <span className="text-xs text-slate-400">Ctrl + Enter</span>
        </div>
      </div>
      <section>
        <h3 className="mb-2 font-semibold text-slate-900">Session notes ({session.notes.length})</h3>
        {session.notes.length === 0 && <p className="text-xs text-slate-500">No notes yet.</p>}
        <ol className="space-y-2">
          {session.notes.map((n, i) => (
            <li key={n.id} className="rounded-lg border border-slate-200 bg-white p-2.5">
              {editingId === n.id ? (
                <div>
                  <label className="sr-only" htmlFor={`note-edit-${n.id}`}>
                    Edit note {i + 1}
                  </label>
                  <textarea
                    id={`note-edit-${n.id}`}
                    rows={2}
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                  />
                  <div className="mt-1 flex gap-3 text-xs">
                    <button
                      type="button"
                      className="text-brand-700 underline"
                      onClick={() => {
                        setNotes(ticket.id, (notes) => notes.map((x) => (x.id === n.id ? { ...x, text: editText } : x)))
                        setEditingId(null)
                      }}
                    >
                      Save
                    </button>
                    <button type="button" className="underline" onClick={() => setEditingId(null)}>
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <NoteBody n={n} i={i} />
                  <div className="mt-2 flex gap-3 text-xs">
                    <button
                      type="button"
                      className="text-brand-700 underline"
                      onClick={() => {
                        setEditingId(n.id)
                        setEditText(n.text)
                      }}
                    >
                      Edit
                    </button>
                    <button type="button" className="text-rose-700 underline" onClick={() => setNotes(ticket.id, (notes) => notes.filter((x) => x.id !== n.id))}>
                      Delete
                    </button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}

function NoteBody({ n, i, compact }: { n: SessionNote; i: number; compact?: boolean }) {
  return (
    <>
      <p className="whitespace-pre-wrap text-slate-900">
        <span className="text-slate-500">{i + 1}.</span> {n.text || <span className="text-slate-400 italic">(no text)</span>}
      </p>
      {n.evidence && <p className="mt-1 truncate rounded bg-violet-50 px-2 py-0.5 font-mono text-xs text-violet-900">📎 {n.evidence.summary}</p>}
      {!!n.screenshots?.length &&
        (compact ? (
          <Pill color="violet">
            📷 {n.screenshots.length} screenshot
            {n.screenshots.length === 1 ? '' : 's'}
          </Pill>
        ) : (
          <div className="mt-1">
            <ScreenshotGallery shots={n.screenshots} />
          </div>
        ))}
    </>
  )
}

// ---------------------------------------------------------------- debrief

export function DebriefView({ ticket, draft, session }: { ticket: Ticket; draft: TicketDraft; session: ExploreSession }) {
  const qs = ticket.debrief ?? []
  const answered = qs.filter((q) => session.answers[q.id]).length
  const done = debriefDone(ticket, session)
  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 overflow-auto p-4">
      <header>
        <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Part 2 of 3 · Debrief</p>
        <h2 className="text-xl font-bold text-slate-900">How did your session go?</h2>
        <p className="mt-1 text-sm text-slate-600">
          The timed part is over and your notes are locked. Answer a few questions about how you tested, and give each note a first-pass severity. Which bugs you found is revealed
          on the report card, after the write-up.
        </p>
      </header>

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <h3 className="font-semibold text-slate-900">Your notes ({session.notes.length})</h3>
        {session.notes.length === 0 ? (
          <p className="mt-1 text-sm text-slate-500">
            You didn't take any notes, so there will be nothing to write up. That's a result too: the report card will show what was there.
          </p>
        ) : (
          <ol className="mt-2 space-y-2">
            {session.notes.map((n, i) => (
              <li key={n.id} className="flex flex-wrap items-start gap-3 rounded-lg border border-slate-200 p-2.5 text-sm">
                <div className="min-w-0 flex-1">
                  <NoteBody n={n} i={i} compact />
                </div>
                <label className="flex items-center gap-1.5 text-xs text-slate-700">
                  First-pass severity
                  <select
                    aria-label={`Severity for note ${i + 1}`}
                    value={session.severities[n.id] ?? ''}
                    onChange={(e) =>
                      patchSession(ticket.id, (s) => {
                        const severities = { ...s.severities }
                        if (e.target.value) severities[n.id] = e.target.value as Severity
                        else delete severities[n.id]
                        return { ...s, severities }
                      })
                    }
                    className="rounded-md border border-slate-300 px-1.5 py-1 text-xs"
                  >
                    <option value="">Choose…</option>
                    {SEVERITIES.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
              </li>
            ))}
          </ol>
        )}
        <p className="mt-2 text-xs text-slate-500">Severity: how badly it hurts a customer or the business. You can still change it in each report.</p>
      </section>

      <section className="space-y-4">
        <h3 className="font-semibold text-slate-900">
          Process questions{' '}
          <span className="font-normal text-slate-500">
            ({answered}/{qs.length} answered)
          </span>
        </h3>
        {qs.map((q, i) =>
          session.answers[q.id] ? (
            <AnsweredQuestion key={q.id} q={q} index={i} chosen={session.answers[q.id]} />
          ) : (
            <QuestionView
              key={q.id}
              q={q}
              index={i}
              onAnswered={(_, response) =>
                patchSession(ticket.id, (s) => ({
                  ...s,
                  answers: { ...s.answers, [q.id]: response },
                }))
              }
            />
          ),
        )}
      </section>

      <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-4">
        <Button disabled={!done} onClick={() => patchSession(ticket.id, (s) => ({ ...s, phase: 'writeup' }))}>
          Continue to the write-up →
        </Button>
        {!done && <span className="text-xs text-slate-500">Answer every question to continue.</span>}
        {draft.revisedFrom && <span className="text-xs text-slate-500">Revising attempt {draft.revisedFrom}</span>}
      </div>
    </div>
  )
}

/** A debrief question already answered: what was chosen, the right answer and why. */
export function AnsweredQuestion({ q, index, chosen }: { q: Question; index: number; chosen: number[] }) {
  const answer = Array.isArray(q.answer) ? q.answer : [q.answer]
  const correct = chosen.length === answer.length && [...chosen].sort().join() === [...answer].sort().join()
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 text-sm">
      <p className="mb-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">Question {index + 1}</p>
      <p className="mb-3 font-medium text-slate-900">{q.prompt}</p>
      <ul className="space-y-1.5">
        {q.options.map((opt, i) => {
          const isAns = answer.includes(i)
          const isSel = chosen.includes(i)
          const style = isAns ? 'border-emerald-500 bg-emerald-50' : isSel ? 'border-rose-400 bg-rose-50' : 'border-slate-200'
          return (
            <li key={i} className={`flex items-start gap-2 rounded-lg border p-2 ${style}`}>
              <span aria-hidden>{isSel ? '☑' : '☐'}</span>
              <span className="flex-1 text-slate-800">
                {opt}
                {isSel && <span className="sr-only"> (your choice)</span>}
              </span>
              {isAns && <span className="text-xs font-medium text-emerald-700">Correct answer</span>}
            </li>
          )
        })}
      </ul>
      <div className={`mt-3 rounded-lg p-3 ${correct ? 'bg-emerald-50 text-emerald-900' : 'bg-rose-50 text-rose-900'}`}>
        <p className="font-semibold">{correct ? '✓ Correct' : '✗ Not quite'}</p>
        <p className="mt-1">{q.explanation}</p>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- write-up

/** The notes to write up, each with its report (or a button to start one). */
export function WriteupNotes({
  session,
  reports,
  onWrite,
  onEdit,
  onDelete,
}: {
  session: ExploreSession
  reports: BugReport[]
  onWrite(r: BugReport): void
  onEdit(r: BugReport): void
  onDelete(r: BugReport): void
}) {
  const done = session.notes.filter((n) => reports.some((r) => r.noteId === n.id)).length
  return (
    <section>
      <div className="mb-2 rounded-lg bg-sky-50 p-2.5 text-xs text-sky-900">
        <strong>Part 3 of 3: write-up (untimed).</strong> Turn each note into a full bug report. Use the app to reproduce each problem and capture evidence. Reports come from your
        notes, so there's no "new report" button. Submit when you're happy.
      </div>
      <h3 className="mb-2 font-semibold text-slate-900">
        Your notes{' '}
        <span className="font-normal text-slate-500">
          ({done}/{session.notes.length} written up)
        </span>
      </h3>
      {session.notes.length === 0 && <p className="text-xs text-slate-500">You took no notes in the session, so there is nothing to write up. You can submit.</p>}
      <ol className="space-y-2">
        {session.notes.map((n, i) => {
          const report = reports.find((r) => r.noteId === n.id)
          return (
            <li key={n.id} className={`rounded-lg border p-2.5 text-sm ${report ? 'border-emerald-200 bg-emerald-50/40' : 'border-slate-200 bg-white'}`}>
              <NoteBody n={n} i={i} compact />
              <div className="mt-2">
                {report ? (
                  <p className="flex flex-wrap items-center gap-2 text-xs text-emerald-900">
                    ✓ Report: <strong>{report.title || 'Untitled report'}</strong>
                    <DraftPill r={report} />
                    <button type="button" className="text-brand-700 underline" onClick={() => onEdit(report)}>
                      Edit report
                    </button>
                    <button type="button" className="text-rose-700 underline" onClick={() => onDelete(report)}>
                      Delete report
                    </button>
                  </p>
                ) : (
                  <Button size="sm" onClick={() => onWrite(reportFromNote(n))}>
                    Write bug report
                  </Button>
                )}
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

/** Read-only notes, for view mode and the report card. */
export function NotesList({ notes }: { notes: SessionNote[] }) {
  if (!notes.length) return <p className="text-xs text-slate-500">No notes were taken.</p>
  return (
    <ol className="space-y-2">
      {notes.map((n, i) => (
        <li key={n.id} className="rounded-lg border border-slate-200 bg-white p-2.5 text-sm">
          <NoteBody n={n} i={i} compact />
        </li>
      ))}
    </ol>
  )
}

/** The note a report is being written from, pinned above the form as a reference. */
export function PinnedNote({ note, index, severity }: { note: SessionNote; index: number; severity?: Severity }) {
  return (
    <aside aria-label="Your note" className="sticky top-0 z-10 border-b border-amber-200 bg-amber-50 px-3 py-2 text-sm shadow-sm">
      <p className="text-xs font-semibold tracking-wide text-amber-800 uppercase">Your note {index + 1}</p>
      <p className="mt-0.5 whitespace-pre-wrap text-slate-900">{note.text || <span className="text-slate-400 italic">(no text)</span>}</p>
      {severity && <p className="mt-0.5 text-xs text-amber-900">First-pass severity in the debrief: {severity}</p>}
    </aside>
  )
}

/** Before the timer starts: what the session covers, its three parts, and a Start button. */
export function IntroView({ ticket, onStart, onLeave }: { ticket: Ticket; onStart(): void; onLeave(): void }) {
  const cp = ticket.checkpoint
  const minutes = ticket.timeLimitMin ?? 20
  const parts = [
    { tag: `Part 1 · ${minutes} min`, name: 'Explore', text: "Test the app and jot one short note per problem. End early if you're done." },
    { tag: 'Part 2 · ~5 min', name: 'Debrief', text: `${ticket.debrief?.length ?? 0} questions on how you tested, and a first severity for each note.` },
    { tag: 'Part 3 · untimed', name: 'Write-up', text: 'Turn each note into a full bug report. Take as long as you need.' },
  ]
  return (
    <div className="mx-auto w-full max-w-3xl p-4 sm:p-8">
      <section aria-labelledby="intro-title" className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="space-y-2">
          {cp && (
            <Pill color="blue">
              🏁 Checkpoint {cp.number} · {cp.covers}
            </Pill>
          )}
          <h2 id="intro-title" className="text-2xl font-bold text-slate-900">
            {ticket.title}
          </h2>
          <p className="text-slate-700">
            An unscripted exploratory session. {cp ? `It brings together everything from ${cp.covers}: test design, boundary values, reading the app and writing bug reports.` : ''}
          </p>
        </div>
        <ol className="grid gap-3 sm:grid-cols-3">
          {parts.map((p) => (
            <li key={p.name} className="space-y-1 rounded-xl border border-slate-200 p-4">
              <p className="text-xs font-semibold tracking-wide text-brand-700 uppercase">{p.tag}</p>
              <p className="font-semibold text-slate-900">{p.name}</p>
              <p className="text-sm text-slate-600">{p.text}</p>
            </li>
          ))}
        </ol>
        <div className="grid gap-3 text-sm sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="mb-1 font-semibold text-slate-900">Plan for</p>
            <p className="text-slate-700">{cp ? `About ${cp.effort} in total. ` : ''}There is more than one problem to find, and you won't be told how many.</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="mb-1 font-semibold text-slate-900">Before you start</p>
            <p className="text-slate-700">Read the charter on the left. The timer only starts when you click Start session.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={onStart}>Start session · {minutes}:00</Button>
          <button type="button" className="text-sm text-brand-700 underline" onClick={onLeave}>
            Not now, back to the Lab
          </button>
        </div>
      </section>
    </div>
  )
}
