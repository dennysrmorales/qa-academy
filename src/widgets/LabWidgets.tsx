// Lesson widgets that need a live practice database: the API console (6.4) and SQL playground (7.4).
import { useEffect, useState } from 'react'
import { SQL_CHALLENGES } from '../content'
import { SESSION_TOKENS } from '../lab/db/seed'
import { readOnlyQuery } from '../lab/db/sql'
import type { QueryResult } from '../lab/db/sql'
import { LabProvider, useCreateRuntime, useRuntime } from '../lab/LabContext'
import { ApiConsole } from '../lab/tools/ApiConsole'
import { ResultTable } from '../lab/tools/SqlConsole'
import { Button } from '../components/ui'
import { useProgress } from '../store/progress'

const ALL_TABLES = ['users', 'products', 'coupons', 'cart_items', 'orders', 'order_items', 'tasks', 'accounts', 'transactions']

export function ApiConsoleWidget({ onDone }: { onDone(): void }) {
  const { runtime, error } = useCreateRuntime({ key: 'lesson-api', log: false })
  if (error) return <p className="text-rose-700">Could not start the practice server: {error}</p>
  if (!runtime) return <p className="text-sm text-slate-500">Starting the practice server…</p>
  const bank = `Authorization: Bearer ${SESSION_TOKENS.bank}`
  return (
    <LabProvider runtime={runtime}>
      <div>
        <ApiConsole
          onSend={onDone}
          appIds={['shoplite', 'banklite', 'taskboard', 'signup']}
          presets={[
            { label: 'Search products', appId: 'shoplite', method: 'GET', path: '/api/products?q=mug' },
            { label: 'One product', appId: 'shoplite', method: 'GET', path: '/api/products/1' },
            { label: 'My accounts (Ben)', appId: 'banklite', method: 'GET', path: '/api/accounts', headers: bank },
            {
              label: 'Valid transfer',
              appId: 'banklite',
              method: 'POST',
              path: '/api/transfers',
              headers: bank,
              body: '{ "fromAccountId": 1, "toAccountNumber": "4402-2001", "amount": 25, "memo": "Lunch" }',
            },
            {
              label: 'Transfer without amount',
              appId: 'banklite',
              method: 'POST',
              path: '/api/transfers',
              headers: bank,
              body: '{ "fromAccountId": 1, "toAccountNumber": "4402-2001" }',
            },
            { label: 'No token', appId: 'banklite', method: 'GET', path: '/api/accounts' },
          ]}
        />
      </div>
      <p className="mt-2 text-xs text-slate-500">This practice server has no planted bugs. In the Lab, the same console talks to apps that do.</p>
    </LabProvider>
  )
}

function sameResult(a: QueryResult, b: QueryResult, ordered: boolean) {
  if (a.rows.length !== b.rows.length || a.columns.length !== b.columns.length) return false
  const key = (r: (string | number | null)[]) => JSON.stringify(r)
  const ra = a.rows.map(key)
  const rb = b.rows.map(key)
  if (!ordered) {
    ra.sort()
    rb.sort()
  }
  return ra.every((x, i) => x === rb[i])
}

function Playground() {
  const rt = useRuntime()
  const done = useProgress((s) => s.sqlChallengesDone)
  const completeSqlChallenge = useProgress((s) => s.completeSqlChallenge)
  const [current, setCurrent] = useState(() => Math.max(0, SQL_CHALLENGES.findIndex((c) => !done.includes(c.id))))
  const ch = SQL_CHALLENGES[current]
  const [sql, setSql] = useState('SELECT * FROM products LIMIT 5')
  const [result, setResult] = useState<QueryResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [verdict, setVerdict] = useState<'right' | 'wrong' | null>(null)
  const [showHint, setShowHint] = useState(false)

  const runIt = () => {
    try {
      const r = readOnlyQuery(rt.db, sql)
      setResult(r)
      setError(null)
      const expected = readOnlyQuery(rt.db, ch.solution)
      const right = sameResult(r, expected, ch.ordered)
      setVerdict(right ? 'right' : 'wrong')
      if (right) completeSqlChallenge(ch.id)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      setResult(null)
      setVerdict(null)
    }
  }

  const go = (i: number) => {
    setCurrent(i)
    setVerdict(null)
    setShowHint(false)
    setResult(null)
    setError(null)
  }

  return (
    <div className="space-y-3 text-sm">
      <ol className="flex flex-wrap gap-1.5" aria-label="Challenges">
        {SQL_CHALLENGES.map((c, i) => (
          <li key={c.id}>
            <button
              type="button"
              onClick={() => go(i)}
              aria-current={i === current}
              className={`h-8 min-w-8 rounded-full border px-2 text-xs font-semibold ${i === current ? 'border-brand-600 bg-brand-600 text-white' : done.includes(c.id) ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-slate-300 bg-white text-slate-600'}`}
            >
              {done.includes(c.id) ? '✓' : i + 1}
            </button>
          </li>
        ))}
        <li className="self-center pl-2 text-xs text-slate-500">{done.length}/8 solved</li>
      </ol>
      <div className="rounded-lg border border-slate-200 bg-white p-3">
        <p className="font-semibold text-slate-900">
          {current + 1}. {ch.title}
        </p>
        <p className="mt-1 text-slate-700">{ch.prompt}</p>
        {showHint ? (
          <p className="mt-2 rounded bg-amber-50 p-2 font-mono text-xs text-amber-900">Hint: {ch.hint}</p>
        ) : (
          <button type="button" className="mt-2 text-xs text-brand-700 underline" onClick={() => setShowHint(true)}>
            Show a hint
          </button>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        <span className="self-center text-xs text-slate-500">Tables:</span>
        {ALL_TABLES.map((t) => (
          <button key={t} type="button" onClick={() => setSql(`SELECT * FROM ${t} LIMIT 10`)} className="rounded-full border border-slate-300 bg-white px-2 py-0.5 font-mono text-xs hover:bg-slate-50">
            {t}
          </button>
        ))}
      </div>
      <label className="block">
        <span className="sr-only">Your SQL query</span>
        <textarea
          rows={4}
          value={sql}
          spellCheck={false}
          onChange={(e) => setSql(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault()
              runIt()
            }
          }}
          className="w-full rounded-lg border border-slate-300 p-2 font-mono text-xs"
        />
      </label>
      <div className="flex items-center gap-2">
        <Button size="sm" onClick={runIt}>
          Run and check
        </Button>
        <span className="text-xs text-slate-500">Ctrl/⌘ + Enter</span>
      </div>
      {error && <p className="rounded bg-rose-50 p-2 font-mono text-xs text-rose-800">{error}</p>}
      {verdict && (
        <div role="status" className={`flex items-center justify-between gap-2 rounded-lg p-2 ${verdict === 'right' ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-900'}`}>
          <span>{verdict === 'right' ? '✓ Correct! That matches the expected result.' : 'The query ran, but the result does not match what was asked yet. Check columns, filters and sort order.'}</span>
          {verdict === 'right' && current < SQL_CHALLENGES.length - 1 && (
            <Button size="sm" variant="success" onClick={() => go(current + 1)}>
              Next challenge →
            </Button>
          )}
        </div>
      )}
      {result && <ResultTable result={result} />}
    </div>
  )
}

export function SqlPlaygroundWidget({ onDone }: { onDone(): void }) {
  const { runtime, error } = useCreateRuntime({ key: 'lesson-sql', snapshot: 'playground', log: false })
  const doneCount = useProgress((s) => s.sqlChallengesDone.length)
  useEffect(() => {
    if (doneCount >= SQL_CHALLENGES.length) onDone()
  }, [doneCount, onDone])
  if (error) return <p className="text-rose-700">Could not load the database: {error}</p>
  if (!runtime) return <p className="text-sm text-slate-500">Loading the database…</p>
  return (
    <LabProvider runtime={runtime}>
      <Playground />
    </LabProvider>
  )
}
