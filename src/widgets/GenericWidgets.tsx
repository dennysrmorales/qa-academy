// Data-driven widgets: drag-to-order, match, sort into buckets, pick the right options.
import { useMemo, useState } from 'react'
import type { WidgetConfig } from '../types'
import { OrderList } from '../components/QuestionView'
import { Button } from '../components/ui'

type Done = { onDone(): void }

function Result({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <div role="status" className={`mt-4 rounded-lg p-3 text-sm ${ok ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-900'}`}>
      {children}
    </div>
  )
}

/** Stable pseudo-shuffle so widgets don't start solved, without randomness between renders. */
function scramble<T>(xs: T[]): number[] {
  const idx = xs.map((_, i) => i)
  let seed = xs.length * 9301 + 49297
  for (let i = idx.length - 1; i > 0; i--) {
    seed = (seed * 9301 + 49297) % 233280
    const j = Math.floor((seed / 233280) * (i + 1))
    ;[idx[i], idx[j]] = [idx[j], idx[i]]
  }
  return idx
}

export function OrderWidget({ w, onDone }: { w: Extract<WidgetConfig, { kind: 'order' }> } & Done) {
  const start = useMemo(() => {
    const s = scramble(w.items)
    return s.join() === w.items.map((_, i) => i).join() ? [...s].reverse() : s
  }, [w.items])
  const [order, setOrder] = useState(start)
  const [checked, setChecked] = useState(false)
  const ok = order.every((v, i) => v === i)
  return (
    <div>
      <OrderList items={w.items} order={order} onChange={(o) => { setOrder(o); setChecked(false) }} />
      <Button
        className="mt-4"
        onClick={() => {
          setChecked(true)
          if (order.every((v, i) => v === i)) onDone()
        }}
      >
        Check order
      </Button>
      {checked && <Result ok={ok}>{ok ? `✓ ${w.explanation}` : 'Not yet: some stages are in the wrong place. Think about what has to exist before each step can happen.'}</Result>}
    </div>
  )
}

export function MatchWidget({ w, onDone }: { w: Extract<WidgetConfig, { kind: 'match' }> } & Done) {
  const rights = useMemo(() => scramble(w.pairs).map((i) => w.pairs[i].right), [w.pairs])
  const [answers, setAnswers] = useState<Record<number, string>>({})
  const [checked, setChecked] = useState(false)
  const correctCount = w.pairs.filter((p, i) => answers[i] === p.right).length
  const ok = correctCount === w.pairs.length
  return (
    <div>
      <ul className="space-y-3">
        {w.pairs.map((p, i) => {
          const mark = checked ? (answers[i] === p.right ? 'border-emerald-400' : 'border-rose-400') : 'border-slate-200'
          return (
            <li key={i} className={`grid gap-2 rounded-lg border bg-white p-3 sm:grid-cols-2 sm:items-center ${mark}`}>
              <label htmlFor={`${w.id}-${i}`} className="font-mono text-sm text-slate-800">
                {p.left}
              </label>
              <select
                id={`${w.id}-${i}`}
                value={answers[i] ?? ''}
                onChange={(e) => {
                  setAnswers((a) => ({ ...a, [i]: e.target.value }))
                  setChecked(false)
                }}
                className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
              >
                <option value="">Choose…</option>
                {rights.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </li>
          )
        })}
      </ul>
      <Button
        className="mt-4"
        disabled={Object.keys(answers).length < w.pairs.length}
        onClick={() => {
          setChecked(true)
          if (ok) onDone()
        }}
      >
        Check matches
      </Button>
      {checked && (
        <Result ok={ok}>
          {ok ? `✓ ${w.explanation}` : `${correctCount} of ${w.pairs.length} correct. The ones with a red border need another look.`}
        </Result>
      )}
    </div>
  )
}

export function SortWidget({ w, onDone }: { w: Extract<WidgetConfig, { kind: 'sort' }> } & Done) {
  const order = useMemo(() => scramble(w.cards), [w.cards])
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [checked, setChecked] = useState(false)
  const [dragCard, setDragCard] = useState<number | null>(null)
  const correctCount = w.cards.filter((c, i) => answers[i] === c.bucket).length
  const ok = correctCount === w.cards.length
  const unplaced = order.filter((i) => answers[i] === undefined)

  const place = (card: number, bucket: number) => {
    setAnswers((a) => ({ ...a, [card]: bucket }))
    setChecked(false)
  }

  const cardEl = (i: number) => {
    const c = w.cards[i]
    const placed = answers[i] !== undefined
    const right = checked && placed && answers[i] === c.bucket
    const wrong = checked && placed && answers[i] !== c.bucket
    return (
      <li
        key={i}
        draggable
        onDragStart={() => setDragCard(i)}
        className={`rounded-lg border bg-white p-2.5 text-sm shadow-sm ${right ? 'border-emerald-400' : wrong ? 'border-rose-400' : 'border-slate-200'}`}
      >
        <p className="text-slate-800">{c.text}</p>
        <label className="mt-2 flex items-center gap-2 text-xs text-slate-500">
          <span className="sr-only">Bucket for this card</span>
          <select value={answers[i] ?? ''} onChange={(e) => place(i, Number(e.target.value))} className="w-full rounded border border-slate-300 bg-white px-1.5 py-1 text-xs">
            <option value="" disabled>
              Move to…
            </option>
            {w.buckets.map((b, bi) => (
              <option key={b} value={bi}>
                {b}
              </option>
            ))}
          </select>
        </label>
        {checked && wrong && <p className="mt-1 text-xs text-rose-700">Belongs in "{w.buckets[c.bucket]}": {c.why}</p>}
        {checked && right && <p className="mt-1 text-xs text-emerald-700">✓ {c.why}</p>}
      </li>
    )
  }

  return (
    <div>
      {unplaced.length > 0 && (
        <div className="mb-4">
          <p className="mb-2 text-sm font-medium text-slate-700">To sort ({unplaced.length})</p>
          <ul className="grid gap-2 sm:grid-cols-2">{unplaced.map(cardEl)}</ul>
        </div>
      )}
      <div className={`grid gap-3 ${w.buckets.length === 4 ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3'}`}>
        {w.buckets.map((b, bi) => (
          <section
            key={b}
            aria-label={b}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              if (dragCard !== null) place(dragCard, bi)
              setDragCard(null)
            }}
            className="min-h-24 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-2"
          >
            <h4 className="mb-2 px-1 text-sm font-semibold text-slate-800">{b}</h4>
            <ul className="space-y-2">{order.filter((i) => answers[i] === bi).map(cardEl)}</ul>
          </section>
        ))}
      </div>
      <Button
        className="mt-4"
        disabled={unplaced.length > 0}
        onClick={() => {
          setChecked(true)
          if (ok) onDone()
        }}
      >
        Check
      </Button>
      {checked && <Result ok={ok}>{ok ? '✓ All sorted correctly.' : `${correctCount} of ${w.cards.length} correct. Read the notes on the red cards, move them, and check again.`}</Result>}
    </div>
  )
}

export function PickWidget({ w, onDone }: { w: Extract<WidgetConfig, { kind: 'pick' }> } & Done) {
  const [sel, setSel] = useState<number[]>([])
  const [checked, setChecked] = useState(false)
  const ok = w.options.every((o, i) => o.correct === sel.includes(i))
  return (
    <div>
      {w.context && <pre className="mb-4 rounded-lg bg-slate-900 p-4 font-mono text-[13px] leading-relaxed whitespace-pre-wrap text-slate-100">{w.context}</pre>}
      <div className="space-y-2">
        {w.options.map((o, i) => {
          const isSel = sel.includes(i)
          let style = isSel ? 'border-brand-500 bg-brand-50' : 'border-slate-200'
          if (checked && o.correct === isSel) style = isSel ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200'
          else if (checked) style = 'border-rose-400 bg-rose-50'
          return (
            <label key={i} className={`flex cursor-pointer items-start gap-3 rounded-lg border bg-white p-3 text-sm ${style}`}>
              <input
                type="checkbox"
                className="mt-0.5 accent-brand-600"
                checked={isSel}
                onChange={() => {
                  setSel((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]))
                  setChecked(false)
                }}
              />
              <span>
                <span className="text-slate-800">{o.text}</span>
                {checked && <span className={`mt-1 block text-xs ${o.correct === isSel ? 'text-slate-600' : 'text-rose-700'}`}>{o.why}</span>}
              </span>
            </label>
          )
        })}
      </div>
      <Button
        className="mt-4"
        onClick={() => {
          setChecked(true)
          if (ok) onDone()
        }}
      >
        Check
      </Button>
      {checked && <Result ok={ok}>{ok ? '✓ Spot on.' : 'Not quite. The options with a red border are wrong. Read the notes and try again.'}</Result>}
    </div>
  )
}
