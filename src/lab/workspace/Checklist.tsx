import type { CriterionMark, Ticket, TicketDraft } from '../../types'
import { useProgress } from '../../store/progress'

const MARKS: { value: CriterionMark; label: string; on: string }[] = [
  { value: 'pass', label: 'Pass', on: 'bg-emerald-600 text-white border-emerald-600' },
  { value: 'fail', label: 'Fail', on: 'bg-rose-600 text-white border-rose-600' },
  { value: 'untested', label: 'Not tested', on: 'bg-slate-600 text-white border-slate-600' },
]

export function Checklist({ ticket, draft, readOnly = false }: { ticket: Ticket; draft: TicketDraft; readOnly?: boolean }) {
  const updateDraft = useProgress((s) => s.updateDraft)
  const criteria = ticket.acceptanceCriteria ?? []
  const marked = criteria.filter((_, i) => (draft.criteria[String(i)] ?? 'untested') !== 'untested').length
  return (
    <div className="space-y-3 p-3 text-sm">
      <p className="text-xs text-slate-600">
        {readOnly ? 'How you marked each acceptance criterion.' : 'Test each acceptance criterion and mark it.'} {marked}/{criteria.length} marked. Each unmarked or wrongly
        marked criterion costs 5 points.
      </p>
      <ol className="space-y-2">
        {criteria.map((c, i) => {
          const mark = draft.criteria[String(i)] ?? 'untested'
          return (
            <li key={i} className="rounded-lg border border-slate-200 bg-white p-2.5">
              <p className="text-slate-800">
                <span className="font-semibold">AC{i + 1}.</span> {c}
              </p>
              <div className="mt-2 flex gap-1" role="radiogroup" aria-label={`Result for criterion ${i + 1}`}>
                {MARKS.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    role="radio"
                    aria-checked={mark === m.value}
                    disabled={readOnly}
                    onClick={() => updateDraft(ticket.id, { criteria: { ...draft.criteria, [String(i)]: m.value } })}
                    className={`rounded-md border px-2.5 py-0.5 text-xs ${mark === m.value ? m.on : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'} disabled:cursor-default ${readOnly && mark !== m.value ? 'opacity-50' : ''}`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
