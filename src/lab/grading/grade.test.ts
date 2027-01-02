import { describe, expect, it } from 'vitest'
import type { AnswerBug, BugReport, Ticket, TicketType } from '../../types'
import { TICKETS, TICKETS_BY_ID } from '../../content'
import { checkContent } from '../../content/check'
import { grade, matchReports, reportQuality } from './grade'

let n = 0
/** A report that matches a planted bug perfectly and ticks every quality box. */
function perfectReport(b: AnswerBug, evidence = true): BugReport {
  return {
    id: `r${++n}`,
    title: `${b.keywords[0]} problem: the ${b.area.toLowerCase()} behaves incorrectly here`,
    steps: ['Open the app', 'Do the action', 'Look at the result'],
    expected: 'It should follow the rule in the spec',
    actual: `It shows the ${b.keywords[0]} problem described above`,
    severity: b.acceptableSeverities[0],
    priority: 'P2',
    category: b.category,
    area: b.area,
    evidence: evidence ? { kind: 'network', summary: 'GET /api/x', payload: {} } : undefined,
  }
}

function nonsenseReport(): BugReport {
  return {
    id: `r${++n}`,
    title: 'The footer colour is a slightly different shade of grey',
    steps: ['Open the app', 'Scroll down'],
    expected: 'Grey #777',
    actual: 'Grey #787878',
    severity: 'Trivial',
    priority: 'P4',
    category: 'Accessibility',
    area: 'Nowhere special',
  }
}

const criteriaFrom = (t: Ticket) => Object.fromEntries((t.answerKey.criteria ?? []).map((c, i) => [String(i), c]))

function perfectSubmission(t: Ticket) {
  return {
    verdict: t.answerKey.verdict,
    reports: t.answerKey.bugs.map((b) => perfectReport(b)),
    criteria: criteriaFrom(t),
    hintsUsed: 0,
  }
}

// Tickets with a bug: prefer one with a single planted bug, since the share maths below assumes one.
const firstOfType = (type: TicketType, hasBug: boolean) =>
  TICKETS.find((t) => t.type === type && t.answerKey.hasBug === hasBug && (!hasBug || t.answerKey.bugs.length === 1)) ??
  TICKETS.find((t) => t.type === type && t.answerKey.hasBug === hasBug)

describe('content', () => {
  it('passes the content check', () => {
    expect(checkContent()).toEqual([])
  })
})

describe('every ticket', () => {
  it.each(TICKETS.map((t) => [t.id, t] as const))('%s: a perfect answer scores 100', (_id, t) => {
    expect(grade(t, perfectSubmission(t)).score).toBe(100)
  })
})

describe('worked example QA-102 (Appendix A)', () => {
  const t = TICKETS_BY_ID['QA-102']
  const report: BugReport = {
    id: 'a',
    title: 'SAVE10 coupon still gives 20% discount instead of 10%',
    steps: ['Log in as anna@shoplite.test', "Add 'Ceramic Mug' to the cart", 'Open the cart', 'Enter SAVE10 and press Apply', 'Check the discount line'],
    expected: 'Discount $2.00',
    actual: 'Discount $4.00, total $16.00',
    severity: 'Major',
    priority: 'P2',
    category: 'Calculation',
    area: 'Cart total',
    evidence: { kind: 'network', summary: 'GET /api/cart', payload: {} },
  }
  it('scores 40 + 30 + 30 = 100', () => {
    const g = grade(t, { verdict: 'fail', reports: [report], hintsUsed: 0 })
    expect(g.breakdown).toMatchObject({ verdict: 40, identification: 30, quality: 30, hints: -0 })
    expect(g.score).toBe(100)
  })
  it('marking it Verified scores 0 for verdict and identification', () => {
    const g = grade(t, { verdict: 'pass', reports: [], hintsUsed: 0 })
    expect(g.breakdown.verdict).toBe(0)
    expect(g.breakdown.identification).toBe(0)
    expect(g.score).toBe(0)
  })
  it('each hint costs 5 points', () => {
    expect(grade(t, { verdict: 'fail', reports: [report], hintsUsed: 2 }).score).toBe(90)
  })
})

// For every standard ticket type: perfect, wrong verdict, false positive, duplicate, and a no-bug ticket.
const STANDARD_TYPES: TicketType[] = ['verify', 'feature', 'customer', 'regression', 'api', 'db']

describe.each(STANDARD_TYPES)('%s tickets', (type) => {
  const withBug = firstOfType(type, true)!
  const noBug = firstOfType(type, false)

  it('perfect answer = 100', () => {
    expect(grade(withBug, perfectSubmission(withBug)).score).toBe(100)
  })

  it('wrong verdict loses the verdict points and, with no reports, everything else', () => {
    const g = grade(withBug, { ...perfectSubmission(withBug), verdict: 'pass', reports: [] })
    expect(g.verdictCorrect).toBe(false)
    expect(g.breakdown.verdict).toBe(0)
    expect(g.breakdown.identification).toBe(0)
    expect(g.breakdown.quality).toBe(0)
  })

  it('a false positive costs 10 identification points', () => {
    const sub = perfectSubmission(withBug)
    const g = grade(withBug, { ...sub, reports: [...sub.reports, nonsenseReport()] })
    expect(g.breakdown.identification).toBe(20)
    expect(g.matches.at(-1)!.level).toBe('none')
  })

  it('a duplicate report is marked as duplicate and not counted as a false positive', () => {
    const sub = perfectSubmission(withBug)
    const dup = perfectReport(withBug.answerKey.bugs[0])
    const g = grade(withBug, { ...sub, reports: [...sub.reports, dup] })
    expect(g.matches.at(-1)!.duplicate).toBe(true)
    expect(g.breakdown.identification).toBe(30)
  })

  it('category-only match earns half the identification share', () => {
    const b = withBug.answerKey.bugs[0]
    const r = { ...perfectReport(b), area: 'Somewhere else' }
    const g = grade(withBug, { ...perfectSubmission(withBug), reports: [r] })
    expect(g.breakdown.identification).toBe(15)
  })

  if (noBug) {
    it(`no-bug ticket ${noBug.id}: correct verdict earns full marks`, () => {
      const g = grade(noBug, { verdict: noBug.answerKey.verdict, reports: [], criteria: criteriaFrom(noBug), hintsUsed: 0 })
      expect(g.score).toBe(100)
    })
    it(`no-bug ticket ${noBug.id}: raising a false alarm scores only what the checklist allows`, () => {
      const g = grade(noBug, { verdict: 'fail', reports: [nonsenseReport()], criteria: criteriaFrom(noBug), hintsUsed: 0 })
      expect(g.breakdown.verdict).toBe(0)
      expect(g.breakdown.identification).toBe(0)
      expect(g.breakdown.quality).toBe(0)
      expect(g.score).toBe(0)
    })
  }
})

describe('feature ticket checklist', () => {
  const t = TICKETS_BY_ID['QA-106']
  it('each unmarked criterion costs 5', () => {
    const sub = perfectSubmission(t)
    const criteria = { ...sub.criteria }
    delete criteria['0']
    delete criteria['1']
    expect(grade(t, { ...sub, criteria }).score).toBe(90)
  })
  it('each wrongly marked criterion costs 5', () => {
    const sub = perfectSubmission(t)
    expect(grade(t, { ...sub, criteria: { ...sub.criteria, '2': 'pass' } }).score).toBe(95)
  })
})

describe('exploratory sessions', () => {
  const t = TICKETS_BY_ID['QA-110'] // 4 planted bugs
  it('perfect = recall 1, precision 1 = 100', () => {
    const g = grade(t, perfectSubmission(t))
    expect(g.exploratory).toEqual({ recall: 1, precision: 1 })
    expect(g.score).toBe(100)
  })
  it('half the bugs, no noise = 35 + 30 = 65', () => {
    const reports = t.answerKey.bugs.slice(0, 2).map((b) => perfectReport(b))
    expect(grade(t, { verdict: 'fail', reports, hintsUsed: 0 }).score).toBe(65)
  })
  it('duplicates count once and lower precision', () => {
    const b = t.answerKey.bugs[0]
    const g = grade(t, { verdict: 'fail', reports: [perfectReport(b), perfectReport(b)], hintsUsed: 0 })
    expect(g.matches[1].duplicate).toBe(true)
    expect(g.exploratory!.recall).toBe(0.25)
    expect(g.exploratory!.precision).toBe(0.5)
    expect(g.score).toBe(Math.round(0.25 * 70 + 0.5 * 30))
  })
  it('a half match followed by a full match of the same bug: the earlier one is the duplicate', () => {
    // The learner's real case: search (full), negative quantity with the wrong area (half), then
    // negative quantity again with the right area (full). One bug, two reports.
    const sl2 = t.answerKey.bugs.find((b) => b.flagId === 'SL2')!
    const sl4 = t.answerKey.bugs.find((b) => b.flagId === 'SL4')!
    const reports = [{ ...perfectReport(sl4), id: 'search' }, { ...perfectReport(sl2), id: 'cart-total', area: 'Cart total' }, { ...perfectReport(sl2), id: 'checkout' }]
    const g = grade(t, { verdict: 'fail', reports, hintsUsed: 0 })
    expect(g.matches.map((m) => [m.reportId, m.flagId, m.level, m.duplicate])).toEqual([
      ['search', 'SL4', 'full', false],
      ['cart-total', 'SL2', 'half', true],
      ['checkout', 'SL2', 'full', false],
    ])
    expect(g.matches[1].duplicateOf).toBe('checkout')
    expect(g.exploratory!.recall).toBe(0.5)
    expect(g.exploratory!.precision).toBeCloseTo(2 / 3)
    expect(g.score).toBe(35 + 20)
  })
  it('a false positive lowers precision', () => {
    const reports = [...t.answerKey.bugs.map((b) => perfectReport(b)), nonsenseReport()]
    const g = grade(t, { verdict: 'fail', reports, hintsUsed: 0 })
    expect(g.exploratory!.precision).toBe(0.8)
    expect(g.score).toBe(70 + 24)
  })
  it('no reports = 0', () => {
    expect(grade(t, { verdict: 'fail', reports: [], hintsUsed: 0 }).score).toBe(0)
  })
})

describe('report quality checklist', () => {
  const b = TICKETS_BY_ID['QA-102'].answerKey.bugs[0]
  it('a vague report earns little', () => {
    const q = reportQuality(
      { id: 'x', title: 'bug', steps: ['click'], expected: '', actual: 'broken', severity: 'Trivial', priority: '', category: 'Other', area: '' },
      b,
    )
    expect(q.total).toBe(0)
  })
  it('evidence adds 5 but the total is capped at 30', () => {
    expect(reportQuality(perfectReport(b, true), b).total).toBe(30)
    const noSeverity = { ...perfectReport(b, true), severity: 'Trivial' as const }
    expect(reportQuality(noSeverity, b).total).toBe(29)
  })
  it('screenshots count as evidence, once', () => {
    const noSeverity = { ...perfectReport(b, false), severity: 'Trivial' as const }
    expect(reportQuality(noSeverity, b).evidenceBonus).toBe(0)
    const one = { ...noSeverity, screenshots: [{ id: 'a', caption: '' }] }
    expect(reportQuality(one, b).evidenceBonus).toBe(5)
    expect(reportQuality(one, b).total).toBe(29)
    // Six screenshots plus a request still earn the bonus only once.
    const lots = { ...one, evidence: { kind: 'network' as const, summary: 'GET /api/x', payload: {} }, screenshots: Array.from({ length: 6 }, (_, i) => ({ id: `s${i}`, caption: '' })) }
    expect(reportQuality(lots, b).evidenceBonus).toBe(5)
    // An empty list is no evidence.
    expect(reportQuality({ ...noSeverity, screenshots: [] }, b).evidenceBonus).toBe(0)
  })
})

describe('matching', () => {
  it('prefers an uncredited bug when a report half-matches two bugs', () => {
    const t = TICKETS_BY_ID['QA-110']
    const sl5 = t.answerKey.bugs.find((b) => b.flagId === 'SL5')!
    const { matches } = matchReports(t, [perfectReport(sl5)])
    expect(matches[0].flagId).toBe('SL5')
    expect(matches[0].level).toBe('full')
  })
})
