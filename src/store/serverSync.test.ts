// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Progress } from '../types'
import { emptyProgress, getProgress, useProgress } from './progress'
import { createServerSync, sameData, SYNC_META_KEY, useSyncStatus } from './serverSync'

/** An in-memory stand-in for the FastAPI server, with the same version rules. */
function fakeServer(initial: { progress: Progress | null; version: number } = { progress: null, version: 0 }) {
  const state = { ...initial, up: true, puts: 0 }
  const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  const fetch = async (url: RequestInfo | URL, init?: RequestInit) => {
    if (!state.up) throw new TypeError('Failed to fetch')
    if (String(url).endsWith('/progress') && (!init || !init.method || init.method === 'GET')) return json(200, { progress: state.progress, version: state.version })
    if (String(url).endsWith('/progress') && init?.method === 'PUT') {
      const body = JSON.parse(String(init.body)) as { progress: Progress; baseVersion: number }
      if (body.baseVersion !== state.version) return json(409, { detail: 'stale', version: state.version })
      state.puts++
      state.version++
      state.progress = JSON.parse(JSON.stringify(body.progress))
      return json(200, { version: state.version })
    }
    return json(404, {})
  }
  return { state, fetch: fetch as typeof globalThis.fetch }
}

const withLesson = (id: string): Progress => ({ ...emptyProgress(), lessonsDone: [id] })
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms))

let sync: ReturnType<typeof createServerSync> | null = null
const start = async (server: ReturnType<typeof fakeServer>) => {
  sync = createServerSync({ fetch: server.fetch, debounceMs: 5, retryMs: 20 })
  await sync.start()
}

beforeEach(() => {
  localStorage.clear()
  useProgress.setState(emptyProgress())
})
afterEach(() => {
  sync?.stop()
  sync = null
})

describe('server sync', () => {
  it('moves this browser’s progress to an empty server, once', async () => {
    useProgress.getState().completeLesson('1.1')
    const server = fakeServer()
    await start(server)
    expect(server.state.version).toBe(1)
    expect(server.state.progress?.lessonsDone).toEqual(['1.1'])
    expect(useSyncStatus.getState().status).toBe('synced')
    expect(JSON.parse(localStorage.getItem(SYNC_META_KEY)!)).toEqual({ version: 1, dirty: false })
  })

  it('an empty browser and an empty server send nothing', async () => {
    const server = fakeServer()
    await start(server)
    expect(server.state.puts).toBe(0)
    expect(useSyncStatus.getState().status).toBe('synced')
  })

  it('loads the server’s copy over this browser’s', async () => {
    const server = fakeServer({ progress: withLesson('2.1'), version: 4 })
    await start(server)
    expect(useProgress.getState().lessonsDone).toEqual(['2.1'])
    expect(useSyncStatus.getState().version).toBe(4)
  })

  it('saves changes shortly after they happen', async () => {
    const server = fakeServer({ progress: emptyProgress(), version: 1 })
    await start(server)
    useProgress.getState().completeLesson('3.1')
    await tick()
    expect(server.state.progress?.lessonsDone).toEqual(['3.1'])
    expect(server.state.version).toBe(2)
  })

  it('keeps working when the server is down, and sends the changes when it is back', async () => {
    // This browser synced version 1 in an earlier session.
    localStorage.setItem(SYNC_META_KEY, JSON.stringify({ version: 1, dirty: false }))
    const server = fakeServer({ progress: emptyProgress(), version: 1 })
    server.state.up = false
    await start(server)
    expect(useSyncStatus.getState().status).toBe('offline')
    useProgress.getState().completeLesson('4.1')
    await tick()
    expect(useProgress.getState().lessonsDone).toEqual(['4.1']) // still saved in the browser
    expect(server.state.progress?.lessonsDone).toEqual([])
    server.state.up = true
    await tick(80) // retry kicks in
    expect(server.state.progress?.lessonsDone).toEqual(['4.1'])
    expect(useSyncStatus.getState().status).toBe('synced')
  })

  it('after a restart, sends changes the server never got', async () => {
    // Last session ended with unsaved changes on top of server version 1.
    useProgress.setState({ ...emptyProgress(), lessonsDone: ['5.1'] })
    localStorage.setItem(SYNC_META_KEY, JSON.stringify({ version: 1, dirty: true }))
    const server = fakeServer({ progress: emptyProgress(), version: 1 })
    await start(server)
    expect(server.state.progress?.lessonsDone).toEqual(['5.1'])
  })

  it('an old tab can’t overwrite newer progress: it loads the newer copy instead', async () => {
    const server = fakeServer({ progress: withLesson('1.1'), version: 1 })
    await start(server)
    // Another tab saves version 2 meanwhile.
    server.state.progress = { ...emptyProgress(), lessonsDone: ['1.1', '1.2'] }
    server.state.version = 2
    useProgress.getState().completeLesson('9.9')
    await tick()
    expect(server.state.progress?.lessonsDone).toEqual(['1.1', '1.2'])
    expect(useProgress.getState().lessonsDone).toEqual(['1.1', '1.2'])
    expect(useSyncStatus.getState().note).toMatch(/another tab/)
  })

  it('what the server sends back equals what was saved', async () => {
    useProgress.getState().completeLesson('1.1')
    const server = fakeServer()
    await start(server)
    expect(sameData(server.state.progress, getProgress())).toBe(true)
  })
})

describe('sameData', () => {
  it('ignores key order and undefined keys, but not values', () => {
    expect(sameData({ a: 1, b: [1, { c: 2 }] }, { b: [1, { c: 2 }], a: 1 })).toBe(true)
    expect(sameData({ a: 1, x: undefined }, { a: 1 })).toBe(true)
    expect(sameData({ a: 1 }, { a: 2 })).toBe(false)
    expect(sameData([1, 2], [2, 1])).toBe(false)
  })
})
