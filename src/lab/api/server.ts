// The in-memory "server". Every practice-app action goes UI -> this mock API -> the sql.js database,
// and every call is logged so the Network panel can show it.
import type { AppId } from '../../types'
import type { Clock } from '../clock'
import type { Db } from '../db/sql'
import { one } from '../db/sql'

export type FlagSet = { has(id: string): boolean }

export type ApiRequest = {
  method: string
  path: string // may include ?query
  body?: unknown
  headers?: Record<string, string>
}

export type ApiResponse = {
  status: number
  body: unknown
  headers?: Record<string, string>
  /** Extra server time for this response (a planted slow endpoint). Only applied when latency is simulated, so tests stay fast. */
  delayMs?: number
}

export type HandlerCtx = {
  db: Db
  flags: FlagSet
  clock: Clock
  body: Record<string, unknown>
  rawBody: unknown
  params: Record<string, string>
  query: Record<string, string>
  headers: Record<string, string>
  /** user id of the signed-in user (from cookie or Bearer token), or null */
  userId: number | null
  token: string | null
  appId: AppId
  /** Set a cookie on the "browser" for this app. Use null to clear it. */
  setSession(token: string | null): void
}

export type Handler = (ctx: HandlerCtx) => ApiResponse
export type Route = { method: string; pattern: string; handler: Handler; auth?: boolean }

export type NetworkEntry = {
  id: number
  appId: AppId
  method: string
  url: string
  status: number
  durationMs: number
  requestHeaders: Record<string, string>
  requestBody: unknown
  responseBody: unknown
  time: string
  source: 'app' | 'console'
}

export const APP_HOSTS: Record<AppId, string> = {
  shoplite: 'https://staging.shoplite.test',
  signup: 'https://staging.signup.test',
  taskboard: 'https://staging.taskboard.test',
  banklite: 'https://staging.banklite.test',
}

export const json = (status: number, body: unknown): ApiResponse => ({ status, body })
export const ok = (body: unknown) => json(200, body)
export const created = (body: unknown) => json(201, body)
export const badRequest = (error: string, extra: Record<string, unknown> = {}) => json(400, { error, ...extra })
export const unauthorized = () => json(401, { error: 'Not signed in' })
export const notFound = (what = 'Not found') => json(404, { error: what })

function matchPattern(pattern: string, path: string): Record<string, string> | null {
  const p = pattern.split('/').filter(Boolean)
  const a = path.split('/').filter(Boolean)
  if (p.length !== a.length) return null
  const params: Record<string, string> = {}
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith(':')) params[p[i].slice(1)] = decodeURIComponent(a[i])
    else if (p[i] !== a[i]) return null
  }
  return params
}

export type CookieJar = Record<AppId, string | null>

export type ServerDeps = {
  db: Db
  flags: FlagSet
  clock: Clock
  routes: Record<AppId, Route[]>
  cookies: CookieJar
  onLog?: (e: NetworkEntry) => void
  /** Simulated network delay. Tests pass 0. */
  latency?: () => number
}

export type ApiClient = (appId: AppId, req: ApiRequest, source?: 'app' | 'console') => Promise<ApiResponse>

let nextId = 1

export function createServer(deps: ServerDeps): ApiClient {
  return async (appId, req, source = 'app') => {
    const started = performance.now()
    const [pathOnly, qs = ''] = req.path.split('?')
    const query = Object.fromEntries(new URLSearchParams(qs))
    const headers: Record<string, string> = { ...(req.headers ?? {}) }
    const cookie = deps.cookies[appId]
    if (cookie && source === 'app') headers['Cookie'] = `sid=${cookie}`
    if (req.body !== undefined && !headers['Content-Type']) headers['Content-Type'] = 'application/json'

    let response: ApiResponse
    try {
      response = dispatch(deps, appId, req.method.toUpperCase(), pathOnly, query, headers, req.body)
    } catch (err) {
      console.error('[mock api] handler crashed', err)
      response = json(500, { error: 'Internal Server Error' })
    }
    // Responses are serialised like a real network hop, so the UI never shares objects with the server.
    const extra = response.delayMs ?? 0
    response = { status: response.status, headers: response.headers, body: JSON.parse(JSON.stringify(response.body ?? null)) }

    const delay = deps.latency ? deps.latency() + extra : 0
    if (delay > 0) await new Promise((r) => setTimeout(r, delay))
    deps.onLog?.({
      id: nextId++,
      appId,
      method: req.method.toUpperCase(),
      url: APP_HOSTS[appId] + req.path,
      status: response.status,
      durationMs: Math.round(performance.now() - started),
      requestHeaders: headers,
      requestBody: req.body ?? null,
      responseBody: response.body,
      time: new Date().toISOString(),
      source,
    })
    return response
  }
}

function dispatch(
  deps: ServerDeps,
  appId: AppId,
  method: string,
  path: string,
  query: Record<string, string>,
  headers: Record<string, string>,
  rawBody: unknown,
): ApiResponse {
  const routes = deps.routes[appId] ?? []
  let pathMatched = false
  for (const route of routes) {
    const params = matchPattern(route.pattern, path)
    if (!params) continue
    pathMatched = true
    if (route.method !== method) continue

    const token = readToken(headers)
    const session = token ? one(deps.db, 'SELECT user_id FROM sessions WHERE token = ?', [token]) : undefined
    const userId = session ? Number(session.user_id) : null
    if (route.auth !== false && userId === null) return unauthorized()

    const body = rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody) ? (rawBody as Record<string, unknown>) : {}
    return route.handler({
      db: deps.db,
      flags: deps.flags,
      clock: deps.clock,
      body,
      rawBody,
      params,
      query,
      headers,
      userId,
      token,
      appId,
      setSession: (t) => {
        deps.cookies[appId] = t
      },
    })
  }
  return pathMatched ? json(405, { error: 'Method not allowed' }) : notFound(`No route for ${method} ${path}`)
}

function readToken(headers: Record<string, string>): string | null {
  const auth = Object.entries(headers).find(([k]) => k.toLowerCase() === 'authorization')?.[1]
  if (auth && /^bearer\s+/i.test(auth)) return auth.replace(/^bearer\s+/i, '').trim()
  const cookie = Object.entries(headers).find(([k]) => k.toLowerCase() === 'cookie')?.[1]
  const m = cookie?.match(/sid=([^;]+)/)
  return m ? m[1] : null
}

/** Parse a money amount the way a real API would: a number (dollars) with up to 2 decimals. */
export function parseAmountCents(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return Math.round(v * 100)
  if (typeof v === 'string' && /^-?\d+(\.\d{1,2})?$/.test(v.trim())) return Math.round(Number(v) * 100)
  return null
}
