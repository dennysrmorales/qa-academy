// @vitest-environment jsdom
// Every page renders without crashing: all lessons, quizzes and ticket workspaces.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import { LESSONS, MODULES, TICKETS, TICKETS_BY_ID } from '../content'
import { emptyProgress, useProgress } from '../store/progress'

beforeAll(() => {
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo
  const passed = (id: string) => [{ ticketId: id, verdict: null, reports: [], hintsUsed: 0, score: 100, breakdown: {}, timestamp: '2026-01-01T00:00:00Z' }]
  useProgress.setState({
    ...emptyProgress(),
    quizAttempts: Object.fromEntries(MODULES.map((m) => [m.id, [100]])),
    // Senior tickets unlock once 6 Mid tickets average 70+.
    ticketAttempts: Object.fromEntries(TICKETS.filter((t) => t.tier === 'mid').map((t) => [t.id, passed(t.id)])),
  })
})
afterEach(cleanup)

const at = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )

describe('pages', () => {
  it.each(['/', '/learn', '/lab', '/glossary', '/settings'])('%s renders', async (path) => {
    at(path)
    expect(await screen.findAllByRole('heading')).not.toHaveLength(0)
  })
  it.each(MODULES.map((m) => m.id))('module %s and its quiz render', async (id) => {
    at(`/learn/${id}`)
    expect(await screen.findAllByRole('heading')).not.toHaveLength(0)
    cleanup()
    at(`/learn/${id}/quiz`)
    expect(await screen.findAllByRole('heading')).not.toHaveLength(0)
  })
  it.each(LESSONS.map((l) => [l.id, l.title]))('lesson %s renders', async (id, title) => {
    at(`/lesson/${id}`)
    expect(await screen.findByRole('heading', { name: title, level: 1 })).toBeTruthy()
  })
  it.each(TICKETS.map((t) => [t.id, t.title]))('ticket %s workspace starts', async (id, title) => {
    at(`/lab/${id}`)
    // Session tickets open on an intro screen; the workspace starts with Start session. A ticket that
    // already has an attempt opens in view mode instead.
    if (TICKETS_BY_ID[id].debrief && !useProgress.getState().ticketAttempts[id]?.length) fireEvent.click(await screen.findByRole('button', { name: /Start session/ }, { timeout: 10000 }))
    expect(await screen.findByRole('main', { name: 'Staging app' }, { timeout: 5000 })).toBeTruthy()
    expect(screen.getByRole('heading', { name: title })).toBeTruthy()
  }, 25000)
})
