// DevTools-style list of every mock API call.
import { useState } from 'react'
import { APP_NAMES } from '../../apps/flags'
import { useNetworkLog } from '../LabContext'
import type { NetworkEntry } from '../api/server'
import { JsonView, StatusBadge } from '../tools/JsonView'
import { Button } from '../../components/ui'
import { useWorkspace } from './workspaceStore'

export function networkSummary(e: NetworkEntry) {
  const path = e.url.replace(/^https?:\/\/[^/]+/, '')
  return `${e.method} ${path} → ${e.status}`
}

export function NetworkPanel() {
  const entries = useNetworkLog((s) => s.entries)
  const clear = useNetworkLog((s) => s.clear)
  const attach = useWorkspace((s) => s.attach)
  const [selected, setSelected] = useState<number | null>(null)
  const [tab, setTab] = useState<'response' | 'request' | 'headers'>('response')
  const sel = entries.find((e) => e.id === selected) ?? null
  const list = [...entries].reverse()

  return (
    <div className="flex h-full flex-col text-xs">
      <div className="flex items-center gap-2 border-b border-slate-200 px-3 py-2">
        <span className="font-medium text-slate-700">{entries.length} requests</span>
        <span className="text-slate-400">newest first</span>
        <button type="button" onClick={clear} className="ml-auto rounded px-2 py-0.5 text-slate-600 hover:bg-slate-100">
          Clear
        </button>
      </div>
      <div className="max-h-[45%] min-h-24 overflow-auto">
        <table className="w-full font-mono">
          <thead className="sticky top-0 bg-slate-50 text-left text-[11px] text-slate-500">
            <tr>
              <th className="px-2 py-1 font-medium">Method</th>
              <th className="px-2 py-1 font-medium">Path</th>
              <th className="px-2 py-1 font-medium">Status</th>
              <th className="px-2 py-1 text-right font-medium">Time</th>
            </tr>
          </thead>
          <tbody>
            {list.map((e) => {
              const path = e.url.replace(/^https?:\/\/[^/]+/, '')
              return (
                <tr
                  key={e.id}
                  onClick={() => setSelected(e.id)}
                  className={`cursor-pointer border-t border-slate-100 ${selected === e.id ? 'bg-brand-50' : 'hover:bg-slate-50'} ${e.status >= 400 ? 'text-rose-700' : 'text-slate-700'}`}
                >
                  <td className="px-2 py-1 font-semibold">
                    <button type="button" className="text-left" aria-label={`Inspect ${networkSummary(e)}`} onClick={() => setSelected(e.id)}>
                      {e.method}
                    </button>
                  </td>
                  <td className="max-w-40 truncate px-2 py-1" title={e.url}>
                    {e.source === 'console' && <span className="mr-1 rounded bg-violet-100 px-1 text-violet-700">console</span>}
                    {path}
                  </td>
                  <td className="px-2 py-1">{e.status}</td>
                  <td className="px-2 py-1 text-right text-slate-500">{e.durationMs} ms</td>
                </tr>
              )
            })}
            {list.length === 0 && (
              <tr>
                <td colSpan={4} className="p-4 text-center font-sans text-slate-400">
                  Use the app: every API request it makes appears here.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {sel && (
        <div className="flex min-h-0 flex-1 flex-col border-t border-slate-200">
          <div className="flex flex-wrap items-center gap-2 px-3 py-2">
            <StatusBadge status={sel.status} />
            <span className="truncate font-mono text-slate-700" title={sel.url}>
              {sel.method} {sel.url}
            </span>
          </div>
          <div className="flex items-center gap-1 px-3">
            {(['response', 'request', 'headers'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`rounded px-2 py-0.5 capitalize ${tab === t ? 'bg-slate-200 font-medium text-slate-900' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                {t}
              </button>
            ))}
            <Button
              size="sm"
              variant="secondary"
              className="ml-auto"
              onClick={() =>
                attach({
                  kind: 'network',
                  summary: `${APP_NAMES[sel.appId]}: ${networkSummary(sel)}`,
                  payload: { method: sel.method, url: sel.url, status: sel.status, request: sel.requestBody, response: sel.responseBody },
                })
              }
            >
              📎 Attach to bug report
            </Button>
          </div>
          <div className="min-h-0 flex-1 overflow-auto p-3">
            {tab === 'response' && <JsonView value={sel.responseBody} maxHeight="max-h-none" />}
            {tab === 'request' && (sel.requestBody === null ? <p className="text-slate-500">No request body.</p> : <JsonView value={sel.requestBody} maxHeight="max-h-none" />)}
            {tab === 'headers' && <JsonView value={{ request: sel.requestHeaders, timing: `${sel.durationMs} ms`, time: sel.time }} maxHeight="max-h-none" />}
          </div>
        </div>
      )}
    </div>
  )
}
