import { describe, expect, it } from 'vitest'
import type { AnswerBug, BugReport, Ticket } from '../../types'
import { TICKETS, TICKETS_BY_ID } from '../../content'
import { grade } from './grade'
import type { Submission } from './grade'
import { pointsLost } from './pointsLost'

let n = 0
function goodReport(b: AnswerBug, evidence = true): BugReport {
  return {
    id: `p${++n}`,
    title: `${b.keywords[0]} problem: the ${b.area.toLowerCase()} behaves incorrectly here`,
    steps: ['Open the app', 'Do the action'],
    expected: 'It should follow the rule in the spec',
    actual: `It shows the ${b.keywords[0]} problem`,
    severity: b.acceptableSeverities[0],
    priority: 'P2',
    category: b.category,
    area: b.area,
    evidence: evidence ? { kind: 'network', summary: 'GET /api/x', payload: {} } : undefined,
  }
}
const junkReport = (): BugReport => ({
  id: `p${++n}`,
  title: 'x',
  steps: [],
  expected: '',
  actual: '',
  severity: 'Trivial',
  priority: 'P4',
  category: 'Other',
  area: 'Nowhere',
})
const criteria = (t: Ticket) => Object.fromEntries((t.answerKey.criteria ?? []).map((c, i) => [String(i), c]))
const perfect = (t: Ticket): Submission => ({ verdict: t.answerKey.verdict, reports: t.answerKey.bugs.map((b) => goodReport(b)), criteria: criteria(t), hintsUsed: 0 })

/** A spread of right and wrong answers for a ticket. */
function variants(t: Ticket): Submission[] {
  const p = perfect(t)
  const b = t.answerKey.bugs[0]
  const out: Submission[] = [
    p,
    { ...p, hintsUsed: 2 },
    { ...p, verdict: t.answerKey.verdict === 'pass' ? 'fail' : 'pass', reports: [] },
    { ...p, verdict: 'cannot_reproduce' },
    { ...p, reports: [...p.reports, junkReport()] },
    { ...p, reports: [junkReport(), junkReport(), junkReport(), junkReport()] },
    { ...p, criteria: {} },
    { ...p, verdict: 'fail', reports: [junkReport()] },
  ]
  if (b) {
    out.push({ ...p, reports: [{ ...goodReport(b, false), category: 'Other', severity: 'Trivial' }] })
    out.push({ ...p, reports: [...p.reports, goodReport(b)] })
    out.push({ ...p, reports: [{ ...goodReport(b), title: 'bug', steps: ['one'] }, goodReport(b, false)] })
  }
  return out
}

describe('points lost', () => {
  it('adds up to 100 − score for every ticket and a spread of answers', () => {
    for (const t of TICKETS) {
      for (const sub of variants(t)) {
        const g = grade(t, sub)
        const total = pointsLost(t, sub, g).reduce((s, i) => s + i.points, 0)
        expect(Math.abs(total - (100 - g.score)), `${t.id} ${JSON.stringify(sub.verdict)} ${sub.reports.length} reports`).toBeLessThanOrEqual(1.5)
      }
    }
  })

  it('a perfect answer loses nothing', () => {
    for (const t of TICKETS) expect(pointsLost(t, perfect(t), grade(t, perfect(t)))).toEqual([])
  })

  it('QA-106 with the wrong category names what was picked and what was expected', () => {
    const t = TICKETS_BY_ID['QA-106']
    const b = t.answerKey.bugs[0]
    const sub = { ...perfect(t), reports: [{ ...goodReport(b), category: 'Calculation' as const, severity: 'Trivial' as const }] }
    const g = grade(t, sub)
    const items = pointsLost(t, sub, g)
    const id = items.find((i) => i.part === 'Bug identification')!
    expect(id.points).toBe(15)
    expect(id.detail).toContain('category "Calculation" (this bug is "Validation")')
    expect(items.some((i) => i.part === 'Report quality' && i.label.includes('Sensible severity'))).toBe(true)
  })

  it('QA-106 accepts Critical: free items via negative quantities', () => {
    const t = TICKETS_BY_ID['QA-106']
    const b = t.answerKey.bugs[0]
    const sub = { ...perfect(t), reports: [{ ...goodReport(b), severity: 'Critical' as const }] }
    expect(grade(t, sub).score).toBe(100)
  })
})

describe('re-grading saved attempts', () => {
  const t = TICKETS_BY_ID['QA-106']
  const b = t.answerKey.bugs[0]
  const answers = { ...perfect(t), reports: [{ ...goodReport(b), severity: 'Critical' as const }] }

  it('raises a score saved under an older answer key', async () => {
    const { regradeAttempts } = await import('../../store/progress')
    const old = { ticketId: t.id, ...answers, score: 99, breakdown: {}, timestamp: '2026-12-01T00:00:00.000Z' }
    const p = regradeAttempts({ ...emptyProgressFor(), ticketAttempts: { [t.id]: [old] } })
    expect(p.ticketAttempts[t.id][0].score).toBe(100)
  })

  it('never lowers a saved score', async () => {
    const { regradeAttempts } = await import('../../store/progress')
    const high = { ticketId: t.id, ...answers, reports: [], verdict: 'pass' as const, score: 90, breakdown: {}, timestamp: '2026-12-01T00:00:00.000Z' }
    const before = { ...emptyProgressFor(), ticketAttempts: { [t.id]: [high] } }
    expect(regradeAttempts(before)).toBe(before)
  })
})

function emptyProgressFor() {
  return { lessonsDone: [], quizAttempts: {}, ticketAttempts: {}, sqlChallengesDone: [], widgetsDone: [], drafts: {}, xp: 0, badges: [], lastVisited: '/', streakDays: 0, lastActiveDate: '', settings: { hintsHidden: false, confirmHints: true } }
}
