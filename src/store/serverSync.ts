// Keeps the progress store in step with the local QA Academy server (server/, SQLite).
//
// - On start: load progress from the server. If the server is empty and this browser has
//   progress, move it to the server (one time). If this browser has changes the server never
//   got (made while it was down) on top of the server's latest copy, send them.
// - After every change: save to the server shortly after (debounced), with the version the
//   copy came from, so an old tab can't overwrite newer progress (the server answers 409).
// - If the server can't be reached, keep working in the browser (localStorage, as before) and
//   retry; nothing is lost.
import { create } from 'zustand'
import type { Progress } from '../types'
import { toast } from '../components/Toasts'
import { getProgress, useProgress } from './progress'

export type SyncStatus = 'off' | 'connecting' | 'synced' | 'saving' | 'offline'

type SyncState = { status: SyncStatus; version: number | null; lastSyncedAt: string | null; note: string | null }

export const useSyncStatus = create<SyncState>(() => ({ status: 'off', version: null, lastSyncedAt: null, note: null }))

export const SYNC_META_KEY = 'qa-academy-sync'
/** What this browser knows about the server: the version its copy came from, and whether it has unsaved changes. */
type Meta = { version: number | null; dirty: boolean }

export type SyncOptions = {
  fetch?: typeof fetch
  base?: string
  debounceMs?: number
  retryMs?: number
  storage?: Pick<Storage, 'getItem' | 'setItem'>
}

export function hasProgress(p: Progress) {
  return (
    p.xp > 0 ||
    p.lessonsDone.length > 0 ||
    p.sqlChallengesDone.length > 0 ||
    p.widgetsDone.length > 0 ||
    Object.keys(p.quizAttempts).length > 0 ||
    Object.keys(p.ticketAttempts).length > 0 ||
    Object.keys(p.drafts).length > 0
  )
}

/** Deep equality that ignores key order (the server rebuilds objects in its own order). */
export function sameData(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  if (Array.isArray(a)) return a.length === (b as unknown[]).length && a.every((x, i) => sameData(x, (b as unknown[])[i]))
  const ka = Object.keys(a).filter((k) => (a as Record<string, unknown>)[k] !== undefined)
  const kb = Object.keys(b).filter((k) => (b as Record<string, unknown>)[k] !== undefined)
  return ka.length === kb.length && ka.every((k) => sameData((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]))
}

export function createServerSync(opts: SyncOptions = {}) {
  const f = opts.fetch ?? ((...args: Parameters<typeof fetch>) => fetch(...args))
  const base = opts.base ?? '/api'
  const debounceMs = opts.debounceMs ?? 800
  const retryMs = opts.retryMs ?? 15_000
  const storage = opts.storage ?? localStorage

  let meta: Meta = readMeta()
  let connected = false
  let applying = false
  let changes = 0
  let saveTimer: ReturnType<typeof setTimeout> | undefined
  let retryTimer: ReturnType<typeof setTimeout> | undefined
  let saving: Promise<void> | null = null
  let stopped = false
  let wentOfflineOnce = false
  const cleanups: (() => void)[] = []

  function readMeta(): Meta {
    try {
      const m = JSON.parse(storage.getItem(SYNC_META_KEY) ?? 'null') as Meta | null
      return m && typeof m === 'object' ? { version: m.version ?? null, dirty: !!m.dirty } : { version: null, dirty: false }
    } catch {
      return { version: null, dirty: false }
    }
  }
  const writeMeta = () => storage.setItem(SYNC_META_KEY, JSON.stringify(meta))
  const status = (s: SyncStatus, extra: Partial<SyncState> = {}) => useSyncStatus.setState({ status: s, version: meta.version, ...extra })

  function goOffline(note: string) {
    connected = false
    status('offline', { note })
    if (!wentOfflineOnce) {
      wentOfflineOnce = true
      toast({ icon: '⚠️', title: "Can't reach the QA Academy server", body: 'Your progress is kept in this browser and will be saved to the server when it is back.' })
    }
    clearTimeout(retryTimer)
    if (!stopped) retryTimer = setTimeout(() => void connect(), retryMs)
  }

  /** Put the server's copy into the store (and localStorage), without echoing it back. */
  function apply(server: Progress, version: number) {
    applying = true
    try {
      useProgress.getState().replaceProgress(server)
    } finally {
      applying = false
    }
    meta = { version, dirty: false }
    writeMeta()
    // Loading can change things (old scores re-graded upward, totals recomputed): save that back.
    if (!sameData(getProgress(), server)) markChanged()
  }

  function markChanged() {
    changes++
    if (!meta.dirty) {
      meta.dirty = true
      writeMeta()
    }
    clearTimeout(saveTimer)
    if (!stopped) saveTimer = setTimeout(() => void save(), debounceMs)
  }

  async function connect(): Promise<void> {
    if (stopped) return
    clearTimeout(retryTimer)
    status('connecting')
    let body: { progress: Progress | null; version: number }
    try {
      const res = await f(`${base}/progress`)
      if (!res.ok) return goOffline(`The server answered ${res.status}.`)
      body = await res.json()
    } catch {
      return goOffline('The server is not running or not reachable.')
    }
    connected = true
    if (wentOfflineOnce) {
      wentOfflineOnce = false
      toast({ icon: '✅', title: 'Connected to the QA Academy server', body: 'Your progress is being saved there again.' })
    }

    if (body.progress === null) {
      // The server has never been saved to. Move this browser's progress there (one time).
      meta = { version: 0, dirty: meta.dirty }
      if (hasProgress(getProgress())) {
        await save()
        toast({ icon: '🗄️', title: 'Progress moved to the server', body: 'Your progress is now saved in the QA Academy database on this computer.' })
      } else {
        meta.dirty = false
        writeMeta()
        status('synced', { lastSyncedAt: new Date().toISOString(), note: null })
      }
      return
    }
    if (meta.dirty && meta.version === body.version) {
      // Changes made here while the server was down, on top of its latest copy: send them.
      return save()
    }
    const lostLocal = meta.dirty
    apply(body.progress, body.version)
    status('synced', {
      lastSyncedAt: new Date().toISOString(),
      note: lostLocal ? 'Loaded newer progress from the server; changes this browser made while offline were older.' : null,
    })
  }

  async function save(): Promise<void> {
    if (stopped) return
    if (saving) {
      await saving
      if (meta.dirty) return save()
      return
    }
    if (!connected || meta.version === null) return // connect() sends it once the server is back
    clearTimeout(saveTimer)
    status('saving')
    const sentAt = changes
    const progress = getProgress()
    saving = (async () => {
      let res: Response
      try {
        res = await f(`${base}/progress`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ progress, baseVersion: meta.version }),
        })
      } catch {
        return goOffline('The server stopped responding.')
      }
      if (res.status === 409) {
        // Another tab saved newer progress. Take it, so this tab can't overwrite it.
        try {
          const latest = await (await f(`${base}/progress`)).json()
          apply(latest.progress, latest.version)
          status('synced', { lastSyncedAt: new Date().toISOString(), note: 'Loaded newer progress saved from another tab.' })
          toast({ icon: '🔄', title: 'Progress updated', body: 'Newer progress was saved from another tab, so this tab loaded it.' })
        } catch {
          goOffline('The server stopped responding.')
        }
        return
      }
      if (!res.ok) return goOffline(`The server answered ${res.status}.`)
      const { version } = (await res.json()) as { version: number }
      meta = { version, dirty: changes !== sentAt }
      writeMeta()
      status('synced', { lastSyncedAt: new Date().toISOString() }) // keep any note until the next reconnect
      if (meta.dirty) markChanged()
    })()
    try {
      await saving
    } finally {
      saving = null
    }
  }

  /** Last-chance save when the page closes (the next start sorts out the version). */
  function flushOnClose() {
    if (!connected || !meta.dirty || meta.version === null) return
    try {
      void f(`${base}/progress`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ progress: getProgress(), baseVersion: meta.version }),
        keepalive: true,
      }).catch(() => {})
    } catch {
      // ignore: localStorage still has everything
    }
  }

  return {
    async start() {
      stopped = false
      const unsub = useProgress.subscribe(() => {
        if (!applying) markChanged()
      })
      cleanups.push(unsub)
      if (typeof window !== 'undefined') {
        const reconnect = () => {
          if (!connected) void connect()
        }
        window.addEventListener('online', reconnect)
        window.addEventListener('focus', reconnect)
        window.addEventListener('pagehide', flushOnClose)
        cleanups.push(() => {
          window.removeEventListener('online', reconnect)
          window.removeEventListener('focus', reconnect)
          window.removeEventListener('pagehide', flushOnClose)
        })
      }
      await connect()
    },
    /** Save now instead of waiting for the debounce (tests, and a "Save now" button). */
    save,
    stop() {
      stopped = true
      clearTimeout(saveTimer)
      clearTimeout(retryTimer)
      for (const c of cleanups.splice(0)) c()
      status('off')
    },
  }
}
