// Itemised "where you lost points" for the report card, derived from the same grade result,
// so the items add up to 100 − score (give or take rounding).
import type { Ticket } from '../../types'
import { POINTS } from './grade'
import type { GradeResult, ReportMatch, Submission } from './grade'

export type LostItem = {
  /** Which score part the points came out of. */
  part: string
  label: string
  /** Points lost. Negative means points given back (a cap or bonus that softened another item). */
  points: number
  detail?: string
}

const credit = (l: 'full' | 'half' | 'none') => (l === 'full' ? 1 : l === 'half' ? 0.5 : 0)

export function pointsLost(ticket: Ticket, sub: Submission, result: GradeResult): LostItem[] {
  const key = ticket.answerKey
  const items: LostItem[] = []
  const title = (id: string) => {
    const i = sub.reports.findIndex((r) => r.id === id)
    const r = sub.reports[i]
    return `Report ${i + 1} ("${r?.title || 'untitled'}")`
  }
  const bugName = (b: { category: string; area: string }) => `${b.category} · ${b.area}`

  /** Why a report only half-matched (or did not match) a bug, naming what was picked vs expected. */
  const mismatch = (m: ReportMatch, b: { category: string; area: string }) => {
    const r = sub.reports.find((x) => x.id === m.reportId)
    if (!r) return undefined
    const parts: string[] = []
    if (!m.categoryMatch) parts.push(`category "${r.category || 'none'}" (this bug is "${b.category}")`)
    if (!m.areaMatch) parts.push(`area "${r.area || 'none'}" (this bug is "${b.area}")`)
    return parts.length ? `You chose ${parts.join(' and ')}.` : undefined
  }

  if (result.exploratory) {
    const n = key.bugs.length
    for (const b of key.bugs) {
      const c = credit(result.perBug[b.flagId])
      if (c === 1) continue
      const half = result.matches.find((m) => m.flagId === b.flagId && m.level === 'half' && !m.duplicate)
      items.push({
        part: 'Bugs found',
        label: c === 0 ? `Missed bug: ${bugName(b)}` : `Partly identified: ${bugName(b)}`,
        points: (70 / n) * (1 - c),
        detail: half ? mismatch(half, b) : undefined,
      })
    }
    const total = sub.reports.length
    for (const m of result.matches) {
      if (m.level !== 'none' && !m.duplicate) continue
      items.push({
        part: 'Accuracy',
        label: m.duplicate ? `${title(m.reportId)} duplicates another report` : `${title(m.reportId)} matched no planted bug`,
        points: 30 / total,
        detail: m.duplicate ? 'One report per bug.' : 'It is counted as a false alarm, which lowers your accuracy.',
      })
    }
    if (total === 0) items.push({ part: 'Accuracy', label: 'No bug reports filed', points: 30 })
  } else {
    if (!result.verdictCorrect) items.push({ part: 'Verdict', label: 'Wrong verdict', points: POINTS.verdict, detail: 'See the Verdict section below for the right call.' })

    if (!key.hasBug) {
      if (!result.verdictCorrect) {
        items.push({ part: 'No false alarm', label: 'This ticket has no bug, so a wrong verdict also loses these points', points: POINTS.identification })
        items.push({ part: 'Judgement', label: 'This ticket has no bug, so a wrong verdict also loses these points', points: POINTS.quality })
      }
    } else if (sub.verdict !== 'fail' || sub.reports.length === 0) {
      const why = 'Only a "fail" verdict with at least one bug report can earn these.'
      items.push({ part: 'Bug identification', label: 'No bug report was submitted', points: POINTS.identification, detail: why })
      items.push({ part: 'Report quality', label: 'No bug report was submitted', points: POINTS.quality, detail: why })
    } else {
      // Bug identification: a share per planted bug, minus 10 per false positive, floored at 0.
      const share = POINTS.identification / key.bugs.length
      let idLoss = 0
      for (const b of key.bugs) {
        const c = credit(result.perBug[b.flagId])
        if (c === 1) continue
        const half = result.matches.find((m) => m.flagId === b.flagId && m.level === 'half' && !m.duplicate)
        const pts = share * (1 - c)
        idLoss += pts
        items.push({
          part: 'Bug identification',
          label: c === 0 ? `Missed bug: ${bugName(b)}` : `Partly identified: ${bugName(b)}`,
          points: pts,
          detail: half ? mismatch(half, b) : 'No report matched this bug by category or area.',
        })
      }
      for (const m of result.matches) {
        if (m.level !== 'none') continue
        const r = sub.reports.find((x) => x.id === m.reportId)
        idLoss += POINTS.falsePositive
        items.push({
          part: 'Bug identification',
          label: `False positive: ${title(m.reportId)} matched no planted bug`,
          points: POINTS.falsePositive,
          detail: r ? `Reports are matched by category and area. You chose "${r.category || 'none'}" · "${r.area || 'none'}", which fits none of this ticket's bugs.` : undefined,
        })
      }
      const actualId = POINTS.identification - (result.breakdown.identification ?? 0)
      if (idLoss - actualId > 0.05)
        items.push({ part: 'Bug identification', label: "Bug identification can't go below 0, so not all of that counts", points: -(idLoss - actualId) })

      // Report quality: each report's checks, averaged over the reports.
      const n = result.quality.length
      const avg = n > 1 ? ` (÷ ${n}: quality is the average of your reports)` : ''
      for (const q of result.quality) {
        for (const c of q.checks) {
          if (c.passed) continue
          items.push({ part: 'Report quality', label: `${title(q.reportId)}: ${c.label}${avg}`, points: 6 / n, detail: c.tip })
        }
        const base = q.checks.reduce((s, c) => s + c.points, 0)
        const bonus = Math.min(q.evidenceBonus, POINTS.quality - base)
        if (bonus > 0) items.push({ part: 'Report quality', label: `${title(q.reportId)}: evidence bonus made up for some of that${avg}`, points: -bonus / n })
      }
    }

    for (const c of result.criteria) {
      if (c.penalty) items.push({ part: 'Acceptance criteria', label: `AC${c.index + 1}: ${c.reason}`, points: c.penalty })
    }
  }

  if (sub.hintsUsed) items.push({ part: 'Hints', label: `${sub.hintsUsed} hint${sub.hintsUsed === 1 ? '' : 's'} used`, points: sub.hintsUsed * POINTS.hint, detail: `${POINTS.hint} points each.` })

  // The score can't go below 0 or above 100; show any difference so the list still adds up.
  const listed = items.reduce((s, i) => s + i.points, 0)
  const gap = listed - (100 - result.score)
  if (gap > 1) items.push({ part: 'Score', label: "Your score can't go below 0, so not all of that counts", points: -gap })

  return items
}
