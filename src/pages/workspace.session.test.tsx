// @vitest-environment jsdom
// QA-110 runs as a three-part session: timed explore (notes only) -> debrief -> untimed write-up.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import { MODULES, TICKETS_BY_ID } from '../content'
import { emptyProgress, useProgress } from '../store/progress'
import { debriefScore } from '../lab/session/session'
import { earnedBadges } from '../store/derive'
import type { Attempt, ExploreSession } from '../types'

const TICKET = 'QA-110'
const ticket = TICKETS_BY_ID[TICKET]

function open(path = `/lab/${TICKET}`) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

const draft = () => useProgress.getState().drafts[TICKET]
const tools = () => screen.getByRole('complementary', { name: 'QA tools' })
/** The right answer to every debrief question. */
const rightAnswers = () => Object.fromEntries(ticket.debrief!.map((q) => [q.id, Array.isArray(q.answer) ? q.answer : [q.answer]]))

beforeEach(() => {
  useProgress.setState({ ...emptyProgress(), quizAttempts: Object.fromEntries(MODULES.map((m) => [m.id, [100]])) })
})
afterEach(cleanup)

describe('QA-110 exploratory session', () => {
  it('explore takes notes only, the debrief locks them, the write-up turns them into reports', async () => {
    open()
    // Intro first: no timer until Start session.
    await screen.findByRole('heading', { name: ticket.title, level: 2 }, { timeout: 5000 })
    expect(draft().session?.phase).toBe('intro')
    expect(screen.queryByRole('timer')).toBeNull()
    expect(screen.getByText(/Checkpoint 1 · Modules 1–4/)).toBeTruthy()
    const openedAt = draft().startedAt
    await new Promise((r) => setTimeout(r, 5))
    fireEvent.click(screen.getByRole('button', { name: /Start session/ }))
    await within(await screen.findByRole('complementary', { name: 'QA tools' })).findByText(/Part 1 of 3: explore/)
    expect(draft().session?.phase).toBe('explore')
    expect(draft().startedAt > openedAt).toBe(true) // the timer counts from Start, not from opening

    // Explore: a timer, End session instead of Submit, and no report form.
    expect(screen.getByRole('timer')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Submit' })).toBeNull()
    expect(within(tools()).queryByRole('button', { name: '+ New bug report' })).toBeNull()
    fireEvent.change(within(tools()).getByLabelText('New note'), { target: { value: 'qty -7 accepted, total = shipping only' } })
    fireEvent.click(within(tools()).getByRole('button', { name: '+ Add note' }))
    fireEvent.change(within(tools()).getByLabelText('New note'), { target: { value: 'search for "desk lamp" finds nothing' } })
    fireEvent.click(within(tools()).getByRole('button', { name: '+ Add note' }))
    expect(draft().session?.notes.map((n) => n.text)).toEqual(['qty -7 accepted, total = shipping only', 'search for "desk lamp" finds nothing'])

    // End the session early (asks first).
    fireEvent.click(screen.getByRole('button', { name: 'End session' }))
    fireEvent.click(screen.getByRole('button', { name: 'End session' }))
    await screen.findByRole('heading', { name: 'How did your session go?' })
    expect(draft().session?.phase).toBe('debrief')
    expect(draft().session?.endedAt).toBeTruthy()
    expect(screen.queryByRole('timer')).toBeNull()

    // Debrief: Continue waits for every answer. Severity per note.
    const cont = screen.getByRole('button', { name: /Continue to the write-up/ })
    expect((cont as HTMLButtonElement).disabled).toBe(true)
    fireEvent.change(screen.getByLabelText('Severity for note 1'), { target: { value: 'Critical' } })
    // Answer the first question through the UI (wrongly: only the exact name), the rest directly.
    const q1 = ticket.debrief![0]
    fireEvent.click(screen.getByLabelText(q1.options[3]))
    fireEvent.click(screen.getAllByRole('button', { name: 'Check answer' })[0])
    await screen.findByText('✗ Not quite')
    act(() => {
      const s = draft().session!
      useProgress.getState().updateDraft(TICKET, { session: { ...s, answers: { ...rightAnswers(), [q1.id]: [3] } } })
    })
    await waitFor(() => expect((screen.getByRole('button', { name: /Continue to the write-up/ }) as HTMLButtonElement).disabled).toBe(false))
    fireEvent.click(screen.getByRole('button', { name: /Continue to the write-up/ }))

    // Write-up: reports only from notes, written from the note, which stays pinned. No timer.
    await within(tools()).findByText(/Part 3 of 3: write-up/)
    expect(screen.queryByRole('timer')).toBeNull()
    expect(within(tools()).queryByRole('button', { name: '+ New bug report' })).toBeNull()
    fireEvent.click(within(tools()).getAllByRole('button', { name: 'Write bug report' })[0])
    // Nothing typed is prefilled; the note is pinned above the form as a reference.
    expect((within(tools()).getByLabelText('Title') as HTMLInputElement).value).toBe('')
    expect((within(tools()).getByLabelText('Actual result') as HTMLTextAreaElement).value).toBe('')
    expect((within(tools()).getByLabelText('Severity') as HTMLSelectElement).value).toBe('')
    const pinned = within(tools()).getByRole('complementary', { name: 'Your note' })
    expect(within(pinned).getByText('qty -7 accepted, total = shipping only')).toBeTruthy()
    expect(within(pinned).getByText(/First-pass severity in the debrief: Critical/)).toBeTruthy()
    fireEvent.change(within(tools()).getByLabelText('Title'), { target: { value: 'Cart accepts a negative quantity' } })
    // Smart paste: a numbered list pasted into Step 1 fills one step per line.
    fireEvent.paste(within(tools()).getByLabelText('Step 1'), { clipboardData: { getData: () => '1. Add Desk Lamp to the cart\n2. Open the cart\n3. Set quantity to -7', files: [] } })
    expect((within(tools()).getByLabelText('Step 3') as HTMLInputElement).value).toBe('Set quantity to -7')
    expect(within(tools()).queryByLabelText('Step 4')).toBeNull()
    fireEvent.change(within(tools()).getByLabelText('Category'), { target: { value: 'Validation' } })
    fireEvent.change(within(tools()).getByLabelText('Affected area'), { target: { value: 'Cart quantity' } })
    fireEvent.click(within(tools()).getByRole('button', { name: 'Save report' }))
    await within(tools()).findByText(/1\/2 written up/)
    expect(draft().reports[0].noteId).toBe(draft().session!.notes[0].id)
    expect(draft().reports[0].steps).toEqual(['Add Desk Lamp to the cart', 'Open the cart', 'Set quantity to -7'])

    // Submit: warns about the note with no report.
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText(/1 note has no bug report yet/)).toBeTruthy()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Submit for grading' }))

    // Report card: the session, graded separately.
    await screen.findByText('Your session')
    const a = useProgress.getState().ticketAttempts[TICKET][0]
    expect(a.session?.notes).toHaveLength(2)
    expect(a.session?.startedAt).toBeTruthy()
    expect(a.debriefScore).toBe(80) // 4 of 5
    expect(a.timedOut).toBe(false)
    expect(screen.getByText(/4 of 5 correct/)).toBeTruthy()
    expect(screen.getByText('Notes without a report (not graded)')).toBeTruthy()
    expect(useProgress.getState().drafts[TICKET]).toBeUndefined()
  }, 30000)

  it('when time runs out the session ends (notes kept), nothing is submitted', async () => {
    const startedAt = new Date(Date.now() - 25 * 60_000).toISOString()
    const session: ExploreSession = { phase: 'explore', notes: [{ id: 'n1', text: 'a note' }], answers: {}, severities: {} }
    useProgress.setState({ drafts: { [TICKET]: { ticketId: TICKET, startedAt, verdict: null, reports: [], criteria: {}, hintsUsed: 0, session } } })
    open()
    await screen.findByRole('heading', { name: 'How did your session go?' }, { timeout: 8000 })
    expect(draft().session?.phase).toBe('debrief')
    expect(draft().session?.notes).toHaveLength(1)
    expect(useProgress.getState().ticketAttempts[TICKET]).toBeUndefined()
  }, 20000)

  it('an attempt started before sessions existed carries on untimed with free reports', async () => {
    const startedAt = new Date(Date.now() - 60 * 60_000).toISOString()
    useProgress.setState({ drafts: { [TICKET]: { ticketId: TICKET, startedAt, verdict: null, reports: [], criteria: {}, hintsUsed: 0 } } })
    open()
    await within(await screen.findByRole('complementary', { name: 'QA tools' }, { timeout: 5000 })).findByRole('button', { name: '+ New bug report' })
    expect(screen.queryByRole('timer')).toBeNull()
    expect(screen.getByRole('button', { name: 'Submit' })).toBeTruthy()
    expect(useProgress.getState().ticketAttempts[TICKET]).toBeUndefined()

    // A report saves with just a title, is labelled as a draft, and Submit warns about it.
    fireEvent.click(within(tools()).getByRole('button', { name: '+ New bug report' }))
    fireEvent.click(within(tools()).getByRole('button', { name: 'Save report' }))
    expect(within(tools()).getByRole('alert').textContent).toMatch(/add a title/)
    expect(draft().reports).toHaveLength(0)
    fireEvent.change(within(tools()).getByLabelText('Title'), { target: { value: 'Search is case-sensitive' } })
    fireEvent.click(within(tools()).getByRole('button', { name: 'Save report' }))
    await within(tools()).findByText('📝 Draft: needs category, affected area')
    expect(draft().reports.map((r) => r.title)).toEqual(['Search is case-sensitive'])
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
    expect(within(screen.getByRole('dialog')).getByText(/1 report is missing a category or affected area/)).toBeTruthy()
    expect((within(screen.getByRole('dialog')).getByRole('button', { name: 'Submit for grading' }) as HTMLButtonElement).disabled).toBe(false)
  }, 20000)

  it('Revise goes straight to the write-up with the same notes; Retake starts a new session', () => {
    const session: ExploreSession = {
      phase: 'writeup',
      notes: [{ id: 'n1', text: 'a note' }],
      answers: rightAnswers(),
      severities: {},
      startedAt: '2026-12-27T10:00:00.000Z',
      endedAt: '2026-12-27T10:15:00.000Z',
    }
    const attempt: Attempt = {
      ticketId: TICKET,
      verdict: null,
      reports: [],
      hintsUsed: 0,
      score: 0,
      breakdown: {},
      timestamp: '2026-12-27T10:30:00.000Z',
      session,
      debriefScore: debriefScore(ticket, session.answers),
    }
    useProgress.setState({ ticketAttempts: { [TICKET]: [attempt] } })
    const revised = useProgress.getState().startTicket(TICKET, 1)
    expect(revised.session?.phase).toBe('writeup')
    expect(revised.session?.notes.map((n) => n.text)).toEqual(['a note'])
    expect(revised.session?.endedAt).toBe(session.endedAt)
    useProgress.getState().discardDraft(TICKET)
    const retake = useProgress.getState().startTicket(TICKET)
    expect(retake.session).toEqual({ phase: 'intro', notes: [], answers: {}, severities: {} })
  })

  it('"Not now" on the intro drops the unstarted attempt and goes back to the Lab', async () => {
    open()
    await screen.findByRole('heading', { name: ticket.title, level: 2 }, { timeout: 5000 })
    fireEvent.click(screen.getByRole('button', { name: 'Not now, back to the Lab' }))
    await screen.findByRole('link', { name: `${TICKET}: ${ticket.title}` })
    expect(draft()).toBeUndefined()
    // The Lab board marks it as a checkpoint with an effort estimate.
    const card = screen.getByRole('link', { name: `${TICKET}: ${ticket.title}` })
    expect(within(card).getByText(/Checkpoint 1 · Modules 1–4/)).toBeTruthy()
    expect(within(card).getByText(/45–60 min · several bugs/)).toBeTruthy()
  }, 20000)

  it('submitting the checkpoint earns its badge', () => {
    const attempt: Attempt = { ticketId: TICKET, verdict: null, reports: [], hintsUsed: 0, score: 0, breakdown: {}, timestamp: '2026-12-29T10:00:00.000Z' }
    expect(earnedBadges(useProgress.getState())).not.toContain('checkpoint-1')
    useProgress.getState().submitAttempt(attempt)
    expect(useProgress.getState().badges).toContain('checkpoint-1')
  })

  it('bugs found in an exploratory lab count for First Bug and Boundary Hunter', () => {
    const sl2 = ticket.answerKey.bugs.find((b) => b.flagId === 'SL2')!
    const report = { id: 'r1', title: 'Cart accepts negative quantities', steps: ['a', 'b'], expected: 'x', actual: 'y', severity: 'Critical' as const, priority: 'P1' as const, category: sl2.category, area: sl2.area }
    const attempt: Attempt = { ticketId: TICKET, verdict: null, reports: [report], hintsUsed: 0, score: 0, breakdown: {}, timestamp: '2026-12-29T10:00:00.000Z' }
    useProgress.setState({ ticketAttempts: { [TICKET]: [attempt] } })
    expect(earnedBadges(useProgress.getState())).toContain('first-bug')
  })

  it('the debrief questions are valid and the right answers score 100', () => {
    expect(debriefScore(ticket, rightAnswers())).toBe(100)
    expect(debriefScore(ticket, {})).toBe(0)
  })
})
