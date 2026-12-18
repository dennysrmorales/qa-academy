// @vitest-environment jsdom
// Screenshots as evidence in the Lab: captured shots land in a report, the 6-per-report limit,
// and screenshots shown in view mode and on the report card. (The capture itself needs a real
// browser, so these tests hand the workspace finished screenshots the way the 📷 button does.)
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import { MODULES, TICKETS_BY_ID } from '../content'
import { grade } from '../lab/grading/grade'
import { useWorkspace } from '../lab/workspace/workspaceStore'
import { emptyProgress, useProgress } from '../store/progress'
import type { Attempt, BugReport, Screenshot } from '../types'

const TICKET = 'QA-102'
const shot = (n: number, caption = ''): Screenshot => ({ id: `shot${n}`, caption, width: 800, height: 600 })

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
  screenshots: [shot(1, 'Before'), shot(2, 'After')],
}

function submitted(): Attempt {
  const sub = { verdict: 'fail' as const, reports: [report], criteria: {}, hintsUsed: 0 }
  const r = grade(TICKETS_BY_ID[TICKET], sub)
  return { ticketId: TICKET, ...sub, score: r.score, breakdown: r.breakdown, timestamp: '2026-12-01T10:00:00.000Z' }
}

function open(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

const tools = () => screen.getByRole('complementary', { name: 'QA tools' })
const attach = (...shots: Screenshot[]) => act(() => shots.forEach((s) => useWorkspace.getState().attachShot(s)))

beforeEach(() => {
  useProgress.setState({ ...emptyProgress(), quizAttempts: Object.fromEntries(MODULES.map((m) => [m.id, [100]])) })
})

afterEach(cleanup)

describe('Screenshots in the Lab', () => {
  it('each practice app has a Capture button in its address bar', async () => {
    open(`/lab/${TICKET}`)
    const staging = await screen.findByRole('main', { name: 'Staging app' }, { timeout: 5000 })
    expect(within(staging).getByRole('button', { name: /📷 Capture/ })).toBeTruthy()
  }, 20000)

  it('a capture with no report open starts a new report; captions and the screenshot are saved with it', async () => {
    open(`/lab/${TICKET}`)
    await screen.findByRole('button', { name: '+ New bug report' }, { timeout: 5000 })
    fireEvent.click(within(tools()).getByLabelText(/Fail: bug found|Reopen/))

    attach(shot(1))
    const form = await within(tools()).findByRole('group', { name: /Screenshots/ })
    expect(within(form).getByRole('img', { name: 'screenshot 1' })).toBeTruthy()
    expect(within(form).getByText(/1\/6/)).toBeTruthy()
    fireEvent.change(within(form).getByLabelText('Caption for screenshot 1'), { target: { value: 'Before' } })

    // A second capture goes into the same open report.
    attach(shot(2))
    await waitFor(() => expect(within(form).getByRole('img', { name: 'screenshot 2' })).toBeTruthy())
    // Move it first, then remove the original.
    fireEvent.click(within(form).getByRole('button', { name: 'Move screenshot 2 earlier' }))
    fireEvent.click(within(form).getByRole('button', { name: 'Remove screenshot 2' }))

    fireEvent.change(screen.getByLabelText('Title'), { target: { value: report.title } })
    fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'Calculation' } })
    fireEvent.change(screen.getByLabelText('Affected area'), { target: { value: 'Cart total' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save report' }))

    await within(tools()).findByText('📷 1 screenshot')
    const saved = useProgress.getState().drafts[TICKET].reports[0]
    expect(saved.screenshots).toEqual([shot(2)])

    // Submitting keeps the screenshots in the attempt, and they earn the evidence bonus.
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Submit for grading' }))
    await waitFor(() => expect(useProgress.getState().ticketAttempts[TICKET]?.length).toBe(1))
    const attempt = useProgress.getState().ticketAttempts[TICKET][0]
    expect(attempt.reports[0].screenshots).toEqual([shot(2)])
    expect(grade(TICKETS_BY_ID[TICKET], attempt).quality[0].evidenceBonus).toBe(5)
  }, 20000)

  it('a report holds at most 6 screenshots', async () => {
    open(`/lab/${TICKET}`)
    const newReport = await screen.findByRole('button', { name: '+ New bug report' }, { timeout: 5000 })
    fireEvent.click(within(tools()).getByLabelText(/Fail: bug found|Reopen/))
    fireEvent.click(newReport)
    await screen.findByText('Bug report')
    attach(...Array.from({ length: 7 }, (_, i) => shot(i + 1)))
    const form = await within(tools()).findByRole('group', { name: /Screenshots/ })
    await waitFor(() => expect(within(form).getAllByRole('img')).toHaveLength(6))
    expect(within(form).getByText(/That's the limit of 6/)).toBeTruthy()
    expect(within(form).getByRole('button', { name: /Upload image/ }).hasAttribute('disabled')).toBe(true)
    expect(await screen.findByText('A report can have 6 screenshots')).toBeTruthy()
  }, 20000)

  it('a finished ticket shows its screenshots read-only, and one opens full size', async () => {
    useProgress.setState({ ticketAttempts: { [TICKET]: [submitted()] } })
    open(`/lab/${TICKET}`)
    await screen.findByText(/Viewing your submitted attempt 1/, undefined, { timeout: 5000 })
    expect(within(tools()).getByRole('img', { name: 'screenshot 1: Before' })).toBeTruthy()
    expect(within(tools()).queryByLabelText('Caption for screenshot 1')).toBeNull()
    expect(screen.queryByRole('button', { name: /📷 Capture/ })).toBeNull()

    fireEvent.click(within(tools()).getByRole('button', { name: 'Enlarge screenshot 2: After' }))
    const dialog = screen.getByRole('dialog', { name: 'screenshot 2: After' })
    expect(within(dialog).getByText(/2 of 2/)).toBeTruthy()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Previous screenshot' }))
    expect(screen.getByRole('dialog', { name: 'screenshot 1: Before' })).toBeTruthy()
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
  }, 20000)

  it('the report card shows the screenshots', async () => {
    useProgress.setState({ ticketAttempts: { [TICKET]: [submitted()] } })
    open(`/lab/${TICKET}/report/1`)
    expect(await screen.findByRole('img', { name: 'screenshot 1: Before' }, { timeout: 5000 })).toBeTruthy()
    expect(screen.getByRole('img', { name: 'screenshot 2: After' })).toBeTruthy()
  }, 20000)
})
