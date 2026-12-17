// Left panel: the ticket as it would appear in an issue tracker, plus hints.
import { useState } from 'react'
import type { Ticket, TicketDraft } from '../../types'
import { APP_NAMES } from '../../apps/flags'
import { TYPE_LABELS } from '../../store/derive'
import { useProgress } from '../../store/progress'
import { Button, Markdown, Pill } from '../../components/ui'

const PRIORITY_COLOR = { P1: 'red', P2: 'amber', P3: 'slate', P4: 'slate' } as const

export function TicketPanel({ ticket, draft, readOnly = false }: { ticket: Ticket; draft: TicketDraft; readOnly?: boolean }) {
  return (
    <div className="space-y-4 p-4 text-sm">
      <div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-xs font-semibold text-slate-500">{ticket.id}</span>
          {readOnly ? <Pill color="green">Done</Pill> : <Pill color="blue">In Progress</Pill>}
          <Pill color={PRIORITY_COLOR[ticket.priority]}>{ticket.priority}</Pill>
          <Pill className="capitalize">{ticket.tier}</Pill>
        </div>
        <h1 className="mt-2 text-lg leading-snug font-semibold text-slate-900">{ticket.title}</h1>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
        <dt className="text-slate-500">Type</dt>
        <dd className="text-slate-800">{TYPE_LABELS[ticket.type]}</dd>
        <dt className="text-slate-500">App</dt>
        <dd className="text-slate-800">{ticket.appIds.map((a) => APP_NAMES[a]).join(' + ')}</dd>
        <dt className="text-slate-500">Build</dt>
        <dd className="font-mono text-slate-800">{ticket.build}</dd>
        <dt className="text-slate-500">Environment</dt>
        <dd className="text-slate-800">{ticket.environment}</dd>
        <dt className="text-slate-500">Reporter</dt>
        <dd className="text-slate-800">{ticket.reporter}</dd>
        <dt className="text-slate-500">Assignee</dt>
        <dd className="flex items-center gap-1.5 text-slate-800">
          <span className="grid h-4 w-4 place-items-center rounded-full bg-brand-600 text-[9px] font-bold text-white" aria-hidden>
            Y
          </span>
          You
        </dd>
      </dl>

      <section>
        <h2 className="mb-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">Description</h2>
        <Markdown text={ticket.description} className="compact" />
      </section>

      {ticket.releaseNote && (
        <section>
          <h2 className="mb-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">Release notes</h2>
          <pre className="rounded-lg bg-slate-50 p-3 font-sans text-[13px] whitespace-pre-wrap text-slate-700 ring-1 ring-slate-200">{ticket.releaseNote}</pre>
        </section>
      )}

      {ticket.stepsToReproduce && (
        <section>
          <h2 className="mb-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">{ticket.type === 'feature' || ticket.type === 'customer' ? 'Suggested steps' : 'Steps to reproduce'}</h2>
          <ol className="list-decimal space-y-1 pl-5 text-slate-700">
            {ticket.stepsToReproduce.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </section>
      )}
      {ticket.expected && (
        <section>
          <h2 className="mb-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">Expected</h2>
          <p className="text-slate-700">{ticket.expected}</p>
        </section>
      )}
      {ticket.acceptanceCriteria && (
        <section>
          <h2 className="mb-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">Acceptance criteria</h2>
          <ol className="list-decimal space-y-1 pl-5 text-slate-700">
            {ticket.acceptanceCriteria.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ol>
          <p className="mt-1 text-xs text-slate-500">Mark each one in the Checklist tab.</p>
        </section>
      )}

      <WhatToSubmit ticket={ticket} />
      <Hints ticket={ticket} draft={draft} readOnly={readOnly} />
    </div>
  )
}

function WhatToSubmit({ ticket }: { ticket: Ticket }) {
  const text =
    ticket.type === 'exploratory'
      ? 'File one bug report per problem you find, then submit. Scoring: bugs found (70%) and how many of your reports are real, non-duplicate bugs (30%).'
      : ticket.type === 'verify'
        ? 'Choose Verified if the fix works, or Reopen and file a bug report if it does not.'
        : 'Choose a verdict: Pass, Fail (with one or more bug reports), Cannot reproduce, or Works as designed.'
  return (
    <section className="rounded-lg bg-brand-50 p-3 text-xs text-brand-900">
      <p className="font-semibold">What to submit</p>
      <p className="mt-0.5">{text}</p>
    </section>
  )
}

function Hints({ ticket, draft, readOnly }: { ticket: Ticket; draft: TicketDraft; readOnly: boolean }) {
  const settings = useProgress((s) => s.settings)
  const updateDraft = useProgress((s) => s.updateDraft)
  const [confirming, setConfirming] = useState(false)
  if (settings.hintsHidden) return null
  if (ticket.hints.length === 0) {
    return <p className="text-xs text-slate-500">{ticket.tier === 'senior' ? 'No hints on Senior tickets. This one is like the real job.' : 'No hints for this ticket.'}</p>
  }
  const used = draft.hintsUsed
  const reveal = () => {
    updateDraft(ticket.id, { hintsUsed: Math.min(ticket.hints.length, used + 1) })
    setConfirming(false)
  }
  return (
    <section>
      <h2 className="mb-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">
        Hints ({used}/{ticket.hints.length} used · −5 points each)
      </h2>
      <ol className="space-y-1.5">
        {ticket.hints.slice(0, used).map((h, i) => (
          <li key={i} className="rounded-lg bg-amber-50 p-2 text-[13px] text-amber-900">
            💡 {h}
          </li>
        ))}
      </ol>
      {!readOnly &&
        used < ticket.hints.length &&
        (confirming ? (
          <div className="mt-2 flex items-center gap-2 text-xs">
            <span>Use a hint? It costs 5 points.</span>
            <Button size="sm" variant="secondary" onClick={reveal}>
              Yes, show it
            </Button>
            <button type="button" className="underline" onClick={() => setConfirming(false)}>
              No
            </button>
          </div>
        ) : (
          <Button size="sm" variant="secondary" className="mt-2" onClick={() => (settings.confirmHints ? setConfirming(true) : reveal())}>
            💡 Show hint {used + 1}
          </Button>
        ))}
    </section>
  )
}
