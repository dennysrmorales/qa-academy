// One question (single, multi, scenario or drag-to-order), with checking and explanation.
import { useMemo, useState } from 'react'
import type { Question } from '../types'
import { Button } from './ui'

export function isCorrect(q: Question, response: number[]): boolean {
  if (q.type === 'single' || q.type === 'scenario') return response.length === 1 && response[0] === q.answer
  const ans = q.answer as number[]
  if (q.type === 'multi') return response.length === ans.length && [...response].sort().join() === [...ans].sort().join()
  return response.join() === ans.join()
}

/** Deterministic shuffle so the order question never starts already solved. */
function initialOrder(q: Question): number[] {
  if (q.type !== 'order' || !Array.isArray(q.answer)) return []
  const idx = q.options.map((_, i) => i)
  const ans = q.answer
  const rotated = [...idx.slice(1), idx[0]]
  return rotated.join() === ans.join() ? [...idx].reverse() : idx.join() === ans.join() ? rotated : idx
}

export function OrderList({ items, order, onChange, disabled }: { items: string[]; order: number[]; onChange(o: number[]): void; disabled?: boolean }) {
  const [dragging, setDragging] = useState<number | null>(null)
  const move = (from: number, to: number) => {
    if (to < 0 || to >= order.length) return
    const next = [...order]
    const [x] = next.splice(from, 1)
    next.splice(to, 0, x)
    onChange(next)
  }
  return (
    <ol className="space-y-2">
      {order.map((optIdx, pos) => (
        <li
          key={optIdx}
          draggable={!disabled}
          onDragStart={() => setDragging(pos)}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            if (dragging !== null) move(dragging, pos)
            setDragging(null)
          }}
          className={`flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-2.5 ${disabled ? '' : 'cursor-grab'} ${dragging === pos ? 'opacity-50' : ''}`}
        >
          <span className="grid h-6 w-6 place-items-center rounded bg-slate-100 text-xs font-semibold text-slate-600">{pos + 1}</span>
          <span className="flex-1 text-sm text-slate-800">{items[optIdx]}</span>
          {!disabled && (
            <span className="flex gap-1">
              <button type="button" className="rounded px-2 py-0.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30" disabled={pos === 0} onClick={() => move(pos, pos - 1)} aria-label={`Move "${items[optIdx]}" up`}>
                ↑
              </button>
              <button
                type="button"
                className="rounded px-2 py-0.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                disabled={pos === order.length - 1}
                onClick={() => move(pos, pos + 1)}
                aria-label={`Move "${items[optIdx]}" down`}
              >
                ↓
              </button>
            </span>
          )}
        </li>
      ))}
    </ol>
  )
}

type Props = {
  q: Question
  index?: number
  /** Quiz mode: report the answer, but let the parent decide when to reveal. */
  onAnswered?: (correct: boolean, response: number[]) => void
  revealed?: boolean
  compact?: boolean
}

export function QuestionView({ q, index, onAnswered, compact }: Props) {
  const startOrder = useMemo(() => initialOrder(q), [q])
  const [selected, setSelected] = useState<number[]>(q.type === 'order' ? startOrder : [])
  const [checked, setChecked] = useState(false)
  const correct = checked && isCorrect(q, selected)
  const name = `q-${q.id}`

  const toggle = (i: number) => {
    if (checked) return
    if (q.type === 'multi') setSelected((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]))
    else setSelected([i])
  }

  const submit = () => {
    setChecked(true)
    onAnswered?.(isCorrect(q, selected), selected)
  }

  return (
    <fieldset className={compact ? '' : 'rounded-xl border border-slate-200 bg-white p-5'}>
      <legend className="sr-only">Question {index !== undefined ? index + 1 : ''}</legend>
      <p className="mb-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">
        {index !== undefined ? `Question ${index + 1} · ` : ''}
        {q.type === 'multi' ? 'Choose all that apply' : q.type === 'order' ? 'Put in order' : q.type === 'scenario' ? 'Scenario' : 'Choose one'}
      </p>
      <p className="mb-3 font-medium text-slate-900">{q.prompt}</p>

      {q.type === 'order' ? (
        <OrderList items={q.options} order={selected} onChange={setSelected} disabled={checked} />
      ) : (
        <div className="space-y-2">
          {q.options.map((opt, i) => {
            const isSel = selected.includes(i)
            const isAns = Array.isArray(q.answer) ? q.answer.includes(i) : q.answer === i
            let style = isSel ? 'border-brand-500 bg-brand-50' : 'border-slate-200 hover:border-slate-300'
            if (checked && isAns) style = 'border-emerald-500 bg-emerald-50'
            else if (checked && isSel && !isAns) style = 'border-rose-400 bg-rose-50'
            return (
              <label key={i} className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm ${style}`}>
                <input
                  type={q.type === 'multi' ? 'checkbox' : 'radio'}
                  name={name}
                  checked={isSel}
                  disabled={checked}
                  onChange={() => toggle(i)}
                  className="mt-0.5 accent-brand-600"
                />
                <span className="text-slate-800">{opt}</span>
                {checked && isAns && <span className="ml-auto text-xs font-medium text-emerald-700">Correct answer</span>}
              </label>
            )
          })}
        </div>
      )}

      {!checked ? (
        <Button className="mt-4" onClick={submit} disabled={q.type !== 'order' && selected.length === 0}>
          Check answer
        </Button>
      ) : (
        <div className={`mt-4 rounded-lg p-3 text-sm ${correct ? 'bg-emerald-50 text-emerald-900' : 'bg-rose-50 text-rose-900'}`} role="status">
          <p className="font-semibold">{correct ? '✓ Correct' : '✗ Not quite'}</p>
          {!correct && q.type === 'order' && <p className="mt-1">Correct order: {(q.answer as number[]).map((i) => q.options[i]).join(' → ')}</p>}
          <p className="mt-1">{q.explanation}</p>
        </div>
      )}
    </fieldset>
  )
}
