// React access to a Lab runtime (database + mock API + flags) and its network log.
import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { create } from 'zustand'
import type { AppId } from '../types'
import type { ApiResponse, NetworkEntry } from './api/server'
import type { LabRuntime, RuntimeOptions } from './runtime'
import { browserLatency, createRuntime } from './runtime'

// ---------- Network log ----------

type NetworkState = { entries: NetworkEntry[]; add(e: NetworkEntry): void; clear(): void }
export const useNetworkLog = create<NetworkState>((set) => ({
  entries: [],
  add: (e) => set((s) => ({ entries: [...s.entries, e].slice(-300) })),
  clear: () => set({ entries: [] }),
}))

// ---------- Runtime context ----------

const LabCtx = createContext<LabRuntime | null>(null)

export function LabProvider({ runtime, children }: { runtime: LabRuntime; children: ReactNode }) {
  return <LabCtx.Provider value={runtime}>{children}</LabCtx.Provider>
}

export function useRuntime(): LabRuntime {
  const rt = useContext(LabCtx)
  if (!rt) throw new Error('useRuntime must be used inside <LabProvider>')
  return rt
}

/** Create a runtime for a page (ticket workspace or lesson widget). Logs into the shared network log. */
export function useCreateRuntime(opts: RuntimeOptions & { key: string; log?: boolean }) {
  const [rt, setRt] = useState<LabRuntime | null>(null)
  const [error, setError] = useState<string | null>(null)
  const { key, log = true, snapshot, flags, clock } = opts
  useEffect(() => {
    let cancelled = false
    let created: LabRuntime | null = null
    setRt(null)
    if (log) useNetworkLog.getState().clear()
    createRuntime({ snapshot, flags, clock, latency: browserLatency, onLog: log ? (e) => useNetworkLog.getState().add(e) : undefined })
      .then((r) => {
        created = r
        if (!cancelled) setRt(r)
        else r.db.close()
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
    return () => {
      cancelled = true
      created?.db.close()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return { runtime: rt, error }
}

/** API calls from a practice app: always as that app, sending its cookie. */
export function useApi(appId: AppId) {
  const rt = useRuntime()
  return useCallback(
    (method: string, path: string, body?: unknown): Promise<ApiResponse> => rt.call(appId, { method, path, body }, 'app'),
    [rt, appId],
  )
}
