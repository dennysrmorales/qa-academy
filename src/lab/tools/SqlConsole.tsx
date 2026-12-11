// Read-only SQL console: the Lab's DB viewer and the Module 7 playground both use it.
import { useState } from 'react'
import { readOnlyQuery } from '../db/sql'
import type { QueryResult } from '../db/sql'
import { useRuntime } from '../LabContext'
import { Button } from '../../components/ui'

export function ResultTable({ result, maxHeight = 'max-h-72' }: { result: QueryResult; maxHeight?: string }) {
  if (result.columns.length === 0) return <p className="text-xs text-slate-500">No rows.</p>
  return (
    <div className={`${maxHeight} overflow-auto rounded-md border border-slate-200 bg-white`}>
      <table className="w-full text-left font-mono text-xs">
        <thead className="sticky top-0 bg-slate-100">
          <tr>
            {result.columns.map((c) => (
              <th key={c} className="border-b border-slate-200 px-2 py-1.5 font-semibold whitespace-nowrap text-slate-700">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {result.rows.map((r, i) => (
            <tr key={i} className="odd:bg-white even:bg-slate-50">
              {r.map((v, j) => (
                <td key={j} className="max-w-64 truncate border-b border-slate-100 px-2 py-1 whitespace-nowrap text-slate-800" title={String(v ?? 'NULL')}>
                  {v === null ? <span className="text-slate-400">NULL</span> : String(v).startsWith('data:image') ? '[image data]' : String(v)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="px-2 py-1 text-[11px] text-slate-500">
        {result.rows.length} row{result.rows.length === 1 ? '' : 's'}
      </p>
    </div>
  )
}

export function SqlConsole({
  tables,
  initialQuery,
  onResult,
  actions,
}: {
  tables: string[]
  initialQuery?: string
  onResult?: (sql: string, r: QueryResult) => void
  actions?: (sql: string, r: QueryResult) => React.ReactNode
}) {
  const rt = useRuntime()
  const [sql, setSql] = useState(initialQuery ?? `SELECT * FROM ${tables[0]} LIMIT 20`)
  const [result, setResult] = useState<{ sql: string; r: QueryResult } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const runQuery = (text = sql) => {
    try {
      const r = readOnlyQuery(rt.db, text)
      setResult({ sql: text, r })
      setError(null)
      onResult?.(text, r)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      setResult(null)
    }
  }

  return (
    <div className="space-y-2 text-sm">
      <div className="flex flex-wrap gap-1.5">
        <span className="self-center text-xs text-slate-500">Tables:</span>
        {tables.map((t) => (
          <button
            key={t}
            type="button"
            className="rounded-full border border-slate-300 bg-white px-2 py-0.5 font-mono text-xs hover:bg-slate-50"
            onClick={() => {
              const q = `SELECT * FROM ${t} LIMIT 20`
              setSql(q)
              runQuery(q)
            }}
          >
            {t}
          </button>
        ))}
      </div>
      <label className="block">
        <span className="sr-only">SQL query</span>
        <textarea
          value={sql}
          onChange={(e) => setSql(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault()
              runQuery()
            }
          }}
          rows={3}
          spellCheck={false}
          className="w-full rounded-lg border border-slate-300 p-2 font-mono text-xs"
        />
      </label>
      <div className="flex items-center gap-2">
        <Button size="sm" onClick={() => runQuery()}>
          Run query
        </Button>
        <span className="text-xs text-slate-500">Ctrl/⌘ + Enter · read-only</span>
      </div>
      {error && (
        <p role="alert" className="rounded-md bg-rose-50 p-2 font-mono text-xs text-rose-800">
          {error}
        </p>
      )}
      {result && (
        <div className="space-y-2">
          <ResultTable result={result.r} />
          {actions?.(result.sql, result.r)}
        </div>
      )}
    </div>
  )
}
