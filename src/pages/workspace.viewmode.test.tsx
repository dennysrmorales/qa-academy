// @vitest-environment jsdom
// Opening a finished ticket must not start a new attempt: it opens read-only, and only
// Revise / Retake start one (Discard throws it away again).
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import { MODULES, TICKETS_BY_ID } from '../content'
import { grade } from '../lab/grading/grade'
import { ticketStatus } from '../store/derive'
import { emptyProgress, useProgress } from '../store/progress'
import type { Attempt, BugReport } from '../types'

const TICKET = 'QA-102'

const report: BugReport = {
  id: 'r1',
  title: 'SAVE10 coupon is applied twice',
  steps: ['Add Ceramic Mug ($20.00) to the cart', 'Apply coupon SAVE10'],
  expected: 'One 10% discount of $2.00',
  actual: 'Two discount lines, $4.00 off',
  severity: 'Major',
  priority: 'P2',
  category: 'Calculation',
  area: 'Cart total',
}

function submitted(): Attempt {
  const sub = { verdict: 'fail' as const, reports: [report], criteria: {}, hintsUsed: 1 }
  const r = grade(TICKETS_BY_ID[TICKET], sub)
  return { ticketId: TICKET, ...sub, score: r.score, breakdown: r.breakdown, timestamp: '2026-12-01T10:00:00.000Z' }
}

function openTicket() {
  render(
    <MemoryRouter initialEntries={[`/lab/${TICKET}`]}>
      <App />
    </MemoryRouter>,
  )
}

const status = () => ticketStatus(useProgress.getState(), TICKET)

beforeEach(() => {
  useProgress.setState({
    ...emptyProgress(),
    quizAttempts: Object.fromEntries(MODULES.map((m) => [m.id, [100]])),
    ticketAttempts: { [TICKET]: [submitted()] },
  })
})

afterEach(cleanup)

describe('Opening a finished ticket', () => {
  it('opens read-only and stays Done', async () => {
    openTicket()
    await screen.findByText(/Viewing your submitted attempt 1/, undefined, { timeout: 5000 })
    expect(useProgress.getState().drafts[TICKET]).toBeUndefined()
    expect(status()).toBe('done')

    // Submitted answers are shown, but nothing is editable.
    const tools = screen.getByRole('complementary', { name: 'QA tools' })
    expect(within(tools).getByText('Reopen (still broken)')).toBeTruthy()
    expect(within(tools).getByText(/SAVE10 coupon is applied twice/)).toBeTruthy()
    expect(within(tools).queryByRole('radio')).toBeNull()
    expect(within(tools).queryByRole('button', { name: '+ New bug report' })).toBeNull()
    expect(within(tools).queryByRole('tab', { name: 'Network' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Submit' })).toBeNull()
    expect(screen.queryByRole('button', { name: /Show hint/ })).toBeNull()
    expect(screen.getByText(/The app is locked/)).toBeTruthy()
  }, 20000)

  it('Revise starts a new attempt pre-filled from the last one; Discard puts it back to Done', async () => {
    openTicket()
    fireEvent.click(await screen.findByRole('button', { name: /Revise/ }, { timeout: 5000 }))
    await waitFor(() => expect(useProgress.getState().drafts[TICKET]).toBeDefined())
    const draft = useProgress.getState().drafts[TICKET]
    expect(draft.verdict).toBe('fail')
    expect(draft.reports.map((r) => r.title)).toEqual([report.title])
    expect(draft.hintsUsed).toBe(1)
    expect(draft.revisedFrom).toBe(1)
    expect(status()).toBe('in_progress')

    // Now editable, with a way back out.
    const tools = await screen.findByRole('complementary', { name: 'QA tools' })
    expect(within(tools).getAllByRole('radio').length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('button', { name: /Discard attempt/ }))
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Discard' }))
    })
    await screen.findByText(/Viewing your submitted attempt 1/)
    expect(useProgress.getState().drafts[TICKET]).toBeUndefined()
    expect(status()).toBe('done')
    expect(useProgress.getState().ticketAttempts[TICKET]).toHaveLength(1)
  }, 20000)

  it('Retake starts a blank attempt and keeps the earlier one', async () => {
    openTicket()
    fireEvent.click(await screen.findByRole('button', { name: /Retake/ }, { timeout: 5000 }))
    await waitFor(() => expect(useProgress.getState().drafts[TICKET]).toBeDefined())
    const draft = useProgress.getState().drafts[TICKET]
    expect(draft.verdict).toBeNull()
    expect(draft.reports).toEqual([])
    expect(draft.hintsUsed).toBe(0)
    expect(draft.revisedFrom).toBeUndefined()
    expect(status()).toBe('in_progress')
    expect(useProgress.getState().ticketAttempts[TICKET]).toHaveLength(1)
  }, 20000)

  it('a ticket never submitted still starts an attempt straight away', async () => {
    useProgress.setState({ ticketAttempts: {} })
    openTicket()
    await screen.findByRole('button', { name: 'Submit' }, { timeout: 5000 })
    expect(useProgress.getState().drafts[TICKET]).toBeDefined()
    expect(screen.queryByText(/Viewing your submitted attempt/)).toBeNull()
  }, 20000)
})

describe('Attempt history on the report card', () => {
  it('lists every attempt and opens an older one', async () => {
    const second = { ...submitted(), score: 100, revisedFrom: 1, timestamp: '2026-12-02T10:00:00.000Z' }
    useProgress.setState({ ticketAttempts: { [TICKET]: [{ ...submitted(), score: 60 }, second] } })
    render(
      <MemoryRouter initialEntries={[`/lab/${TICKET}/report/2`]}>
        <App />
      </MemoryRouter>,
    )
    await screen.findByText('All attempts', undefined, { timeout: 5000 })
    expect(screen.getByText(`${TICKET} · attempt 2 of 2`)).toBeTruthy()
    fireEvent.click(screen.getByRole('link', { name: /Attempt 1/ }))
    await screen.findByText(`${TICKET} · attempt 1 of 2`)
  }, 20000)

  it('is hidden when there is only one attempt', async () => {
    render(
      <MemoryRouter initialEntries={[`/lab/${TICKET}/report/1`]}>
        <App />
      </MemoryRouter>,
    )
    await screen.findByText(`${TICKET} · attempt 1 of 1`, undefined, { timeout: 5000 })
    expect(screen.queryByText('All attempts')).toBeNull()
  }, 20000)
})
