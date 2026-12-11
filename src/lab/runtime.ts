// A Lab runtime = one fresh database + mock API + the bug flags switched on for one ticket.
import type { AppId } from '../types'
import { API_ROUTES } from '../apps/routes'
import type { Clock } from './clock'
import { realClock } from './clock'
import type { ApiClient, ApiRequest, ApiResponse, CookieJar, NetworkEntry, ServerDeps } from './api/server'
import { createServer } from './api/server'
import { createDatabase, SESSION_TOKENS } from './db/seed'
import type { Db } from './db/sql'

export type LabRuntime = {
  readonly db: Db
  flags: Set<string>
  clock: Clock
  snapshot: string
  cookies: CookieJar
  call: ApiClient
  /** Convenience for tests and the API console. */
  request(appId: AppId, method: string, path: string, body?: unknown, headers?: Record<string, string>): Promise<ApiResponse>
  /** Restore the ticket's starting data snapshot (and sign-in state). */
  reset(): Promise<void>
  /** Bumps every time reset() runs, so the UI can remount. */
  generation: number
}

export type RuntimeOptions = {
  snapshot?: string
  flags?: string[]
  clock?: Clock
  latency?: () => number
  onLog?: (e: NetworkEntry) => void
}

const initialCookies = (): CookieJar => ({
  shoplite: SESSION_TOKENS.shop,
  taskboard: SESSION_TOKENS.taskboard,
  signup: null,
  banklite: null,
})

export async function createRuntime(opts: RuntimeOptions = {}): Promise<LabRuntime> {
  const clock = opts.clock ?? realClock
  const snapshot = opts.snapshot ?? 'default'
  const flags = new Set(opts.flags ?? [])
  const deps: ServerDeps = {
    db: await createDatabase(clock, snapshot),
    flags,
    clock,
    routes: API_ROUTES,
    cookies: initialCookies(),
    onLog: opts.onLog,
    latency: opts.latency,
  }
  const call = createServer(deps)
  const rt: LabRuntime = {
    get db() {
      return deps.db
    },
    flags,
    clock,
    snapshot,
    get cookies() {
      return deps.cookies
    },
    set cookies(c: CookieJar) {
      deps.cookies = c
    },
    call,
    request: (appId, method, path, body, headers) => call(appId, { method, path, body, headers } as ApiRequest),
    reset: async () => {
      const old = deps.db
      deps.db = await createDatabase(clock, snapshot)
      old.close()
      deps.cookies = initialCookies()
      rt.generation++
    },
    generation: 0,
  }
  return rt
}

/** Realistic-looking latency for the browser: mostly fast, occasionally slower. */
export const browserLatency = () => 60 + Math.round(Math.random() * 140)
