// A Postman-style console against the mock API. Used in Module 6 and in the Lab tools panel.
import { useState } from 'react'
import type { AppId } from '../../types'
import { APP_NAMES } from '../../apps/flags'
import { APP_HOSTS } from '../api/server'
import type { ApiResponse } from '../api/server'
import { useRuntime } from '../LabContext'
import { Button } from '../../components/ui'
import { JsonView, StatusBadge } from './JsonView'

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']

export type ConsolePreset = { label: string; appId: AppId; method: string; path: string; body?: string; headers?: string }

export function ApiConsole({
  appIds,
  presets = [],
  compact = false,
  onSend,
}: {
  appIds: AppId[]
  presets?: ConsolePreset[]
  compact?: boolean
  onSend?: () => void
}) {
  const rt = useRuntime()
  const [appId, setAppId] = useState<AppId>(presets[0]?.appId ?? appIds[0])
  const [method, setMethod] = useState(presets[0]?.method ?? 'GET')
  const [path, setPath] = useState(presets[0]?.path ?? '/api/')
  const [body, setBody] = useState(presets[0]?.body ?? '')
  const [headers, setHeaders] = useState(presets[0]?.headers ?? '')
  const [useSession, setUseSession] = useState(true)
  const [res, setRes] = useState<ApiResponse | null>(null)
  const [ms, setMs] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const applyPreset = (p: ConsolePreset) => {
    setAppId(p.appId)
    setMethod(p.method)
    setPath(p.path)
    setBody(p.body ?? '')
    setHeaders(p.headers ?? '')
    setRes(null)
    setError(null)
  }

  const send = async () => {
    setError(null)
    let parsedBody: unknown = undefined
    if (body.trim() && method !== 'GET') {
      try {
        parsedBody = JSON.parse(body)
      } catch {
        setError('The body is not valid JSON. Check quotes and commas.')
        return
      }
    }
    const hdrs: Record<string, string> = {}
    for (const line of headers.split('\n')) {
      const i = line.indexOf(':')
      if (i > 0) hdrs[line.slice(0, i).trim()] = line.slice(i + 1).trim()
    }
    const cookie = rt.cookies[appId]
    if (useSession && cookie && !Object.keys(hdrs).some((k) => k.toLowerCase() === 'authorization')) hdrs['Cookie'] = `sid=${cookie}`
    setBusy(true)
    const t0 = performance.now()
    const r = await rt.call(appId, { method, path: path.startsWith('/') ? path : `/${path}`, body: parsedBody, headers: hdrs }, 'console')
    setMs(Math.round(performance.now() - t0))
    setRes(r)
    setBusy(false)
    onSend?.()
  }

  const hasSession = !!rt.cookies[appId]
  return (
    <div className="space-y-3 text-sm">
      {presets.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          <span className="self-center text-xs text-slate-500">Examples:</span>
          {presets.map((p) => (
            <button key={p.label} type="button" onClick={() => applyPreset(p)} className="rounded-full border border-slate-300 bg-white px-2.5 py-0.5 text-xs hover:bg-slate-50">
              {p.label}
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <label className="sr-only" htmlFor="api-app">
          App
        </label>
        <select id="api-app" value={appId} onChange={(e) => setAppId(e.target.value as AppId)} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5">
          {appIds.map((a) => (
            <option key={a} value={a}>
              {APP_NAMES[a]}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="api-method">
          Method
        </label>
        <select id="api-method" value={method} onChange={(e) => setMethod(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-mono font-semibold">
          {METHODS.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
        <div className="flex min-w-48 flex-1 items-center rounded-lg border border-slate-300 bg-white">
          <span className="pl-2 font-mono text-xs whitespace-nowrap text-slate-400">{compact ? '' : APP_HOSTS[appId].replace('https://', '')}</span>
          <label className="sr-only" htmlFor="api-path">
            Path
          </label>
          <input
            id="api-path"
            value={path}
            onChange={(e) => setPath(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && send()}
            className="w-full rounded-lg px-1.5 py-1.5 font-mono"
            spellCheck={false}
          />
        </div>
        <Button onClick={send} disabled={busy}>
          {busy ? 'Sending…' : 'Send'}
        </Button>
      </div>
      <div className={`grid gap-2 ${compact ? '' : 'md:grid-cols-2'}`}>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-slate-600">Headers (one per line, e.g. Authorization: Bearer …)</span>
          <textarea value={headers} onChange={(e) => setHeaders(e.target.value)} rows={3} spellCheck={false} className="w-full rounded-lg border border-slate-300 p-2 font-mono text-xs" />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-slate-600">Body (JSON, ignored for GET)</span>
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} spellCheck={false} className="w-full rounded-lg border border-slate-300 p-2 font-mono text-xs" />
        </label>
      </div>
      <label className="flex items-center gap-2 text-xs text-slate-600">
        <input type="checkbox" className="accent-brand-600" checked={useSession} onChange={(e) => setUseSession(e.target.checked)} />
        Send my {APP_NAMES[appId]} browser session cookie {hasSession ? '(signed in)' : '(not signed in in the app)'} when no Authorization header is set
      </label>
      {error && (
        <p role="alert" className="text-rose-700">
          {error}
        </p>
      )}
      {res && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3" aria-live="polite">
          <div className="mb-2 flex items-center gap-3 text-xs text-slate-600">
            <StatusBadge status={res.status} />
            <span>{ms} ms</span>
          </div>
          <JsonView value={res.body} />
        </div>
      )}
    </div>
  )
}
