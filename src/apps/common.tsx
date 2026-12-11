// Small helpers shared by the practice apps (each app still has its own look).
import { useCallback, useEffect, useState } from 'react'
import type { AppId } from '../types'
import { useApi } from '../lab/LabContext'
import type { ApiResponse } from '../lab/api/server'

export function useLoad<T>(appId: AppId, path: string | null) {
  const api = useApi(appId)
  const [state, setState] = useState<{ data: T | null; status: number | null; loading: boolean }>({ data: null, status: null, loading: !!path })
  const load = useCallback(async () => {
    if (!path) return
    setState((s) => ({ ...s, loading: true }))
    const r = await api('GET', path)
    setState({ data: r.status < 300 ? (r.body as T) : null, status: r.status, loading: false })
    return r
  }, [api, path])
  useEffect(() => {
    void load()
  }, [load])
  return { ...state, reload: load, setData: (d: T) => setState((s) => ({ ...s, data: d })) }
}

export const errorOf = (r: ApiResponse) => (r.body as { error?: string } | null)?.error ?? `Request failed (${r.status})`
export const fieldErrorsOf = (r: ApiResponse) => ((r.body as { errors?: Record<string, string> } | null)?.errors ?? {}) as Record<string, string>

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 p-8 text-sm text-slate-500" role="status">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-slate-600" aria-hidden />
      {label}…
    </div>
  )
}

export function NotFound() {
  return (
    <div className="p-10 text-center">
      <p className="text-4xl font-bold text-slate-300">404</p>
      <p className="mt-2 text-slate-600">This page doesn't exist.</p>
    </div>
  )
}
