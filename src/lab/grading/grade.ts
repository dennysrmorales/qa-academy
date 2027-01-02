// Deterministic grading (plan section 8). Runs in the browser; no AI involved.
import type { AnswerBug, BugReport, CriterionMark, Ticket, Verdict } from '../../types'
import { evidenceList } from '../workspace/evidence'

export type MatchLevel = 'full' | 'half' | 'none'

export type ReportMatch = {
  reportId: string
  flagId: string | null
  level: MatchLevel
  categoryMatch: boolean
  areaMatch: boolean
  /**
   * Another report covers the same bug. Each bug counts once, through the report that matches it best
   * (the earliest of those); every other report matching that bug is a duplicate.
   */
  duplicate: boolean
  /** For a duplicate: the id of the report that counts for the bug. */
  duplicateOf?: string
}

const credit = (l: MatchLevel) => (l === 'full' ? 1 : l === 'half' ? 0.5 : 0)

function areaMatches(bug: AnswerBug, area: string) {
  return area === bug.area || (bug.altAreas ?? []).includes(area)
}

function categoryMatches(bug: AnswerBug, category: string) {
  return category === bug.category || (bug.altCategories ?? []).includes(category as AnswerBug['category'])
}

/** "Validation", or "Security/Permissions or Validation" when a second category is accepted. */
export function acceptedCategories(bug: Pick<AnswerBug, 'category' | 'altCategories'>) {
  return [bug.category, ...(bug.altCategories ?? [])].join(' or ')
}

/** Pair each report with the planted bug it best matches. */
export function matchReports(ticket: Ticket, reports: BugReport[]) {
  const bugs = ticket.answerKey.bugs
  const bestCredit: Record<string, MatchLevel> = Object.fromEntries(bugs.map((b) => [b.flagId, 'none' as MatchLevel]))
  const matches: ReportMatch[] = []
  for (const r of reports) {
    const candidates = bugs
      .map((b) => {
        const c = categoryMatches(b, r.category)
        const a = areaMatches(b, r.area)
        const level: MatchLevel = c && a ? 'full' : c || a ? 'half' : 'none'
        return { b, c, a, level }
      })
      .filter((x) => x.level !== 'none')
      // Best level first; among equals, prefer a bug that has not been credited yet at that level.
      .sort((x, y) => {
        const d = credit(y.level) - credit(x.level)
        if (d) return d
        return credit(bestCredit[x.b.flagId]) - credit(bestCredit[y.b.flagId])
      })
    const pick = candidates[0]
    if (!pick) {
      matches.push({ reportId: r.id, flagId: null, level: 'none', categoryMatch: false, areaMatch: false, duplicate: false })
      continue
    }
    if (credit(pick.level) > credit(bestCredit[pick.b.flagId])) bestCredit[pick.b.flagId] = pick.level
    matches.push({ reportId: r.id, flagId: pick.b.flagId, level: pick.level, categoryMatch: pick.c, areaMatch: pick.a, duplicate: false })
  }
  // One report per bug: the best match counts (the earliest, on a tie). The rest are duplicates, also
  // when a later report matched better than an earlier one (a half match followed by a full one).
  for (const b of bugs) {
    const same = matches.filter((m) => m.flagId === b.flagId)
    const primary = same.find((m) => m.level === bestCredit[b.flagId])
    for (const m of same) {
      if (m === primary) continue
      m.duplicate = true
      if (primary) m.duplicateOf = primary.reportId
    }
  }
  return { matches, perBug: bestCredit }
}

// ---------- Report quality ----------

export type QualityCheck = { id: string; label: string; passed: boolean; points: number; tip: string }
export type QualityResult = { reportId: string; checks: QualityCheck[]; evidenceBonus: number; total: number }

const GENERIC_TITLES = /^(bug|broken|it'?s broken|not working|doesn'?t work|error|issue|problem|fix this)[.!]*$/i

export function reportQuality(report: BugReport, bug: AnswerBug | null): QualityResult {
  const words = report.title.trim().split(/\s+/).filter(Boolean)
  const titleOk = words.length >= 5 && !GENERIC_TITLES.test(report.title.trim())
  const steps = report.steps.map((s) => s.trim()).filter(Boolean)
  const exp = report.expected.trim()
  const act = report.actual.trim()
  const severityOk = !!bug && !!report.severity && bug.acceptableSeverities.includes(report.severity)
  const haystack = `${report.title} ${report.actual}`.toLowerCase()
  const keywordOk = !!bug && bug.keywords.some((k) => haystack.includes(k.toLowerCase()))
  const checks: QualityCheck[] = [
    {
      id: 'title',
      label: 'Specific title (5+ words)',
      passed: titleOk,
      points: titleOk ? 6 : 0,
      tip: 'Say what is wrong and where, e.g. "SAVE10 coupon takes 20% off instead of 10% in the cart".',
    },
    {
      id: 'steps',
      label: 'Numbered steps (at least 2)',
      passed: steps.length >= 2,
      points: steps.length >= 2 ? 6 : 0,
      tip: 'Write each action as its own step so a developer can repeat exactly what you did.',
    },
    {
      id: 'expected-actual',
      label: 'Expected and actual both filled in, and different',
      passed: !!exp && !!act && exp.toLowerCase() !== act.toLowerCase(),
      points: !!exp && !!act && exp.toLowerCase() !== act.toLowerCase() ? 6 : 0,
      tip: 'Expected = what should happen (from the spec or common sense). Actual = what you saw. They must differ, or it is not a bug.',
    },
    {
      id: 'severity',
      label: 'Sensible severity',
      passed: severityOk,
      points: severityOk ? 6 : 0,
      tip: bug
        ? `For this bug, ${bug.acceptableSeverities.join(' or ')} fits. Severity is about impact on the user, not how hard the fix is.`
        : 'This report did not match a planted bug, so its severity could not be checked.',
    },
    {
      id: 'keyword',
      label: 'Title or actual result names the symptom',
      passed: keywordOk,
      points: keywordOk ? 6 : 0,
      tip: bug
        ? `Name the symptom in plain words. Words a reviewer looks for here include: ${bug.keywords.slice(0, 4).join(', ')}.`
        : 'Name the exact symptom in the title or actual result.',
    },
  ]
  const base = checks.reduce((s, c) => s + c.points, 0)
  // Any evidence counts once: a request, a SQL result or screenshots. More of it doesn't add more.
  const evidenceBonus = evidenceList(report).length || report.screenshots?.length ? 5 : 0
  return { reportId: report.id, checks, evidenceBonus, total: Math.min(30, base + evidenceBonus) }
}

// ---------- Grading ----------

export type Submission = {
  verdict: Verdict | null
  reports: BugReport[]
  criteria?: Record<string, CriterionMark>
  hintsUsed: number
}

export type CriterionResult = { index: number; text: string; mark: CriterionMark; expected: 'pass' | 'fail'; penalty: number; reason: string }

export type GradeResult = {
  score: number
  breakdown: Record<string, number>
  verdictCorrect: boolean
  matches: ReportMatch[]
  perBug: Record<string, MatchLevel>
  quality: QualityResult[]
  criteria: CriterionResult[]
  exploratory: { recall: number; precision: number } | null
}

export const POINTS = { verdict: 40, identification: 30, quality: 30, hint: 5, falsePositive: 10, criterion: 5 }

export function grade(ticket: Ticket, sub: Submission): GradeResult {
  const key = ticket.answerKey
  const { matches, perBug } = matchReports(ticket, sub.reports)
  const bugById = Object.fromEntries(key.bugs.map((b) => [b.flagId, b]))
  const quality = sub.reports.map((r) => {
    const m = matches.find((x) => x.reportId === r.id)
    return reportQuality(r, m?.flagId ? bugById[m.flagId] : null)
  })
  const hintPenalty = sub.hintsUsed * POINTS.hint

  if (ticket.type === 'exploratory') {
    const n = key.bugs.length
    const recall = n ? key.bugs.reduce((s, b) => s + credit(perBug[b.flagId]), 0) / n : 1
    const useful = matches.filter((m) => m.level !== 'none' && !m.duplicate).length
    const precision = sub.reports.length ? useful / sub.reports.length : 0
    const recallPoints = Math.round(recall * 70)
    const precisionPoints = Math.round(precision * 30)
    const score = clamp(recallPoints + precisionPoints - hintPenalty)
    return {
      score,
      breakdown: { recall, precision, recallPoints, precisionPoints, hints: -hintPenalty },
      verdictCorrect: true,
      matches,
      perBug,
      quality,
      criteria: [],
      exploratory: { recall, precision },
    }
  }

  const verdictCorrect = sub.verdict === key.verdict
  const verdictPts = verdictCorrect ? POINTS.verdict : 0
  let identification = 0
  let qualityPts = 0
  if (!key.hasBug) {
    identification = verdictCorrect ? POINTS.identification : 0
    qualityPts = verdictCorrect ? POINTS.quality : 0
  } else if (sub.verdict === 'fail' && sub.reports.length > 0) {
    const share = POINTS.identification / key.bugs.length
    const found = key.bugs.reduce((s, b) => s + credit(perBug[b.flagId]) * share, 0)
    const falsePositives = matches.filter((m) => m.level === 'none').length
    identification = Math.max(0, found - falsePositives * POINTS.falsePositive)
    qualityPts = quality.reduce((s, q) => s + q.total, 0) / quality.length
  }

  const criteria: CriterionResult[] = []
  let criteriaPenalty = 0
  if (ticket.type === 'feature' && ticket.acceptanceCriteria) {
    ticket.acceptanceCriteria.forEach((text, i) => {
      const mark = sub.criteria?.[String(i)] ?? 'untested'
      const expected = key.criteria?.[i] ?? 'pass'
      let penalty = 0
      let reason = 'Correct'
      if (mark === 'untested') {
        penalty = POINTS.criterion
        reason = 'Not tested: every acceptance criterion needs a result'
      } else if (mark !== expected) {
        penalty = POINTS.criterion
        reason = `Marked ${mark}, but it should be ${expected}`
      }
      criteriaPenalty += penalty
      criteria.push({ index: i, text, mark, expected, penalty, reason })
    })
  }

  const raw = verdictPts + identification + qualityPts - criteriaPenalty - hintPenalty
  const breakdown: Record<string, number> = {
    verdict: verdictPts,
    identification: round1(identification),
    quality: round1(qualityPts),
    hints: -hintPenalty,
  }
  if (ticket.type === 'feature') breakdown.criteria = -criteriaPenalty
  return { score: clamp(raw), breakdown, verdictCorrect, matches, perBug, quality, criteria, exploratory: null }
}

const round1 = (x: number) => Math.round(x * 10) / 10
const clamp = (x: number) => Math.max(0, Math.min(100, Math.round(x)))
