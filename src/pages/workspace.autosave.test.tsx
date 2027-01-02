// @vitest-environment jsdom
// The open bug report is autosaved, and 📎 Attach lets you pick which report gets the evidence.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import { MODULES, TICKETS_BY_ID } from '../content'
import { emptyProgress, useProgress } from '../store/progress'
import { attachChoices, attachEvidence, openReportChanged } from '../lab/workspace/reportActions'
import { evidenceList, MAX_EVIDENCE_PER_REPORT } from '../lab/workspace/evidence'
import type { BugReport, Evidence, TicketDraft } from '../types'

const TICKET = 'QA-102'

function open() {
  return render(
    <MemoryRouter initialEntries={[`/lab/${TICKET}`]}>
      <App />
    </MemoryRouter>,
  )
}
const draft = () => useProgress.getState().drafts[TICKET]
const tools = () => screen.getByRole('complementary', { name: 'QA tools' })
const tab = (name: string) => fireEvent.click(within(tools()).getByRole('tab', { name }))
const report = (id: string, title: string, extra: Partial<BugReport> = {}): BugReport => ({
  id,
  title,
  steps: ['Apply SAVE10'],
  expected: '10% off',
  actual: '20% off',
  severity: 'Major',
  priority: 'P2',
  category: 'Calculation',
  area: 'Coupon',
  ...extra,
})
const sql = (q: string): Evidence => ({ kind: 'sql', summary: `SQL: ${q}`, payload: { sql: q } })

/** Opens the ticket with a "fail" verdict, so bug reports can be written. */
async function start(reports: BugReport[] = []) {
  open()
  await screen.findByRole('main', { name: 'Staging app' }, { timeout: 8000 })
  useProgress.getState().updateDraft(TICKET, { verdict: 'fail', reports })
}

async function runQuery(q: string) {
  tab('Database')
  fireEvent.change(await within(tools()).findByLabelText('SQL query'), { target: { value: q } })
  fireEvent.click(within(tools()).getByRole('button', { name: 'Run query' }))
  return within(tools()).findByRole('button', { name: /Attach this result to a bug report/ })
}

beforeEach(() => {
  useProgress.setState({ ...emptyProgress(), quizAttempts: Object.fromEntries(MODULES.map((m) => [m.id, [100]])) })
})
afterEach(cleanup)

describe('autosave', () => {
  it('keeps a half-written report through a tab switch and a reload', async () => {
    await start()
    fireEvent.click(await within(tools()).findByRole('button', { name: '+ New bug report' }))
    fireEvent.change(within(tools()).getByLabelText('Title'), { target: { value: 'Coupon still applied twice' } })
    expect(draft().openReport?.title).toBe('Coupon still applied twice')
    expect(within(tools()).getByText(/Autosaved/)).toBeTruthy()

    tab('Network')
    tab('Database')
    tab('Verdict & reports')
    expect((within(tools()).getByLabelText('Title') as HTMLInputElement).value).toBe('Coupon still applied twice')

    // A reload: the page goes away and comes back.
    cleanup()
    open()
    await screen.findByRole('main', { name: 'Staging app' }, { timeout: 8000 })
    expect((within(tools()).getByLabelText('Title') as HTMLInputElement).value).toBe('Coupon still applied twice')
  }, 30000)

  it('Discard changes asks first, then drops only the working copy', async () => {
    await start([report('r1', 'Saved version')])
    fireEvent.click(await within(tools()).findByRole('button', { name: 'Edit' }))
    // Nothing changed yet: the button just closes.
    expect(within(tools()).getByRole('button', { name: 'Close' })).toBeTruthy()
    fireEvent.change(within(tools()).getByLabelText('Title'), { target: { value: 'Edited title' } })
    fireEvent.click(within(tools()).getByRole('button', { name: 'Discard changes' }))
    expect(within(tools()).getByText('Throw away the changes to this report?')).toBeTruthy()
    fireEvent.click(within(tools()).getByRole('button', { name: 'Keep editing' }))
    expect(draft().openReport?.title).toBe('Edited title')
    fireEvent.click(within(tools()).getByRole('button', { name: 'Discard changes' }))
    fireEvent.click(within(within(tools()).getByRole('alert')).getByRole('button', { name: 'Discard changes' }))
    expect(draft().openReport).toBeUndefined()
    expect(draft().reports.map((r) => r.title)).toEqual(['Saved version'])
  }, 30000)

  it('Submit includes an open report that has not been saved, and says so', async () => {
    await start()
    fireEvent.click(await within(tools()).findByRole('button', { name: '+ New bug report' }))
    fireEvent.change(within(tools()).getByLabelText('Title'), { target: { value: 'Never pressed Save' } })
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText(/"Never pressed Save" isn't saved yet/)).toBeTruthy()
    fireEvent.click(within(dialog).getByRole('button', { name: /Submit/ }))
    await waitFor(() => expect(useProgress.getState().ticketAttempts[TICKET]?.[0].reports.map((r) => r.title)).toEqual(['Never pressed Save']))
  }, 30000)
})

describe('📎 Attach picker', () => {
  it('lists the open report, the saved reports and a new one, and attaches to the one picked', async () => {
    await start([report('r1', 'Coupon applied twice'), report('r2', 'Total shows wrong discount')])
    fireEvent.click(await within(tools()).findByRole('button', { name: '+ New bug report' }))
    fireEvent.change(within(tools()).getByLabelText('Title'), { target: { value: 'Half-written one' } })

    fireEvent.click(await runQuery('SELECT * FROM cart_discounts'))
    const menu = within(tools()).getByRole('menu', { name: 'Attach to which report?' })
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((b) => b.textContent),
    ).toEqual(['✏️Half-written oneopen now', '📄Coupon applied twice', '📄Total shows wrong discount', '＋New report'])
    fireEvent.click(within(menu).getByRole('menuitem', { name: /Total shows wrong discount/ }))

    // The picked report opens with the evidence; the half-written one was kept, not lost.
    expect((await within(tools()).findAllByText('SQL: SELECT * FROM cart_discounts')).length).toBeGreaterThan(0)
    expect((within(tools()).getByLabelText('Title') as HTMLInputElement).value).toBe('Total shows wrong discount')
    expect(draft().openReport?.id).toBe('r2')
    expect(draft().reports.map((r) => r.title)).toContain('Half-written one')
  }, 30000)

  it('adds a second piece of evidence instead of replacing the first', async () => {
    await start()
    fireEvent.click(await within(tools()).findByRole('button', { name: '+ New bug report' }))
    fireEvent.change(within(tools()).getByLabelText('Title'), { target: { value: 'Two kinds of proof' } })
    for (const q of ['SELECT * FROM cart_items', 'SELECT * FROM cart_discounts']) {
      fireEvent.click(await runQuery(q))
      fireEvent.click(within(tools()).getByRole('menuitem', { name: /Two kinds of proof/ }))
      await within(tools()).findAllByText(`SQL: ${q}`)
    }
    expect(evidenceList(draft().openReport!).map((e) => e.summary)).toEqual(['SQL: SELECT * FROM cart_items', 'SQL: SELECT * FROM cart_discounts'])
    fireEvent.click(within(tools()).getByRole('button', { name: 'Remove evidence 1' }))
    expect(evidenceList(draft().openReport!).map((e) => e.summary)).toEqual(['SQL: SELECT * FROM cart_discounts'])
  }, 30000)
})

describe('attach rules', () => {
  const base = (over: Partial<TicketDraft> = {}): TicketDraft => ({
    ticketId: 'QA-110',
    startedAt: '2027-01-01T00:00:00Z',
    verdict: null,
    reports: [],
    criteria: {},
    hintsUsed: 0,
    ...over,
  })
  const writeup = (reports: BugReport[] = [], openReport?: BugReport) =>
    base({
      reports,
      openReport,
      session: {
        phase: 'writeup',
        answers: {},
        severities: {},
        notes: [
          { id: 'n1', text: 'qty -2 accepted' },
          { id: 'n2', text: 'search is case sensitive' },
        ],
      },
    })

  it('in a session write-up, offers the notes that have no report yet (and no "New report")', () => {
    const choices = attachChoices(TICKETS_BY_ID['QA-110'], writeup([report('r1', 'Negative quantity', { noteId: 'n1' })]))
    expect(choices.map((c) => c.label)).toEqual(['Negative quantity', 'Note 2: search is case sensitive'])
  })

  it('picking a note starts its report with the evidence attached', () => {
    useProgress.setState({ drafts: { 'QA-110': writeup() } })
    const res = attachEvidence('QA-110', { kind: 'note', noteId: 'n2' }, sql('SELECT * FROM products'))
    expect(res).toEqual({ ok: true, title: 'Added to a new report' })
    const open = useProgress.getState().drafts['QA-110'].openReport!
    expect(open.noteId).toBe('n2')
    expect(evidenceList(open).map((e) => e.summary)).toEqual(['SQL: SELECT * FROM products'])
  })

  it('refuses duplicates and a full report', () => {
    const full = report('r1', 'Full', { evidence: Array.from({ length: MAX_EVIDENCE_PER_REPORT }, (_, i) => sql(`q${i}`)) })
    useProgress.setState({ drafts: { 'QA-110': writeup([full], report('r2', 'Open', { evidence: [sql('same')] })) } })
    expect(attachEvidence('QA-110', { kind: 'open' }, sql('same')).title).toBe('Already attached')
    expect(attachEvidence('QA-110', { kind: 'report', id: 'r1' }, sql('new')).ok).toBe(false)
    expect(attachChoices(TICKETS_BY_ID['QA-110'], useProgress.getState().drafts['QA-110']).find((c) => c.label === 'Full')?.full).toBe(true)
  })

  it('an old report with a single evidence object still reads as a list', () => {
    expect(evidenceList({ evidence: sql('old') }).map((e) => e.summary)).toEqual(['SQL: old'])
  })

  it('an untouched new report is not a change worth keeping', () => {
    expect(openReportChanged(base({ openReport: { ...report('x', ''), steps: ['', ''], expected: '', actual: '', severity: '', priority: '', category: '', area: '' } }))).toBe(
      false,
    )
    expect(openReportChanged(base({ openReport: report('x', 'Typed something') }))).toBe(true)
  })
})
