// Pure functions that derive unlocks, XP, levels, badges and stats from saved progress.
import type { Attempt, Module, Progress, Ticket, TicketType } from '../types'
import { BADGE_XP, LEVELS } from '../content/badges'
import { MODULES, SQL_CHALLENGES, TICKETS, TICKETS_BY_ID } from '../content'
import { matchReports } from '../lab/grading/grade'

export const bestOf = (xs: number[] | undefined) => (xs && xs.length ? Math.max(...xs) : null)

export function bestQuiz(p: Progress, moduleId: string) {
  return bestOf(p.quizAttempts[moduleId])
}

export function modulePassed(p: Progress, m: Module) {
  const best = bestQuiz(p, m.id)
  return best !== null && best >= m.quiz.passMark
}

export function modulePassedByOrder(p: Progress, order: number) {
  const m = MODULES.find((x) => x.order === order)
  return m ? modulePassed(p, m) : false
}

/** Modules unlock in order. Any lesson can still be previewed. */
export function moduleUnlocked(p: Progress, m: Module) {
  return m.order === 1 || modulePassedByOrder(p, m.order - 1)
}

export function bestTicket(p: Progress, ticketId: string) {
  return bestOf(p.ticketAttempts[ticketId]?.map((a) => a.score))
}

/** Best scores of the Mid tickets attempted so far, highest first. */
export function midScores(p: Progress) {
  return TICKETS.filter((t) => t.tier === 'mid')
    .map((t) => bestTicket(p, t.id))
    .filter((s): s is number => s !== null)
    .sort((a, b) => b - a)
}

export const SENIOR_REQUIREMENT = { count: 6, average: 70 }

export function seniorUnlocked(p: Progress) {
  const top = midScores(p).slice(0, SENIOR_REQUIREMENT.count)
  if (top.length < SENIOR_REQUIREMENT.count) return false
  return top.reduce((s, x) => s + x, 0) / top.length >= SENIOR_REQUIREMENT.average
}

export type TicketLock = { unlocked: boolean; reasons: string[] }

export function ticketLock(p: Progress, t: Ticket): TicketLock {
  const reasons: string[] = []
  const need = (order: number) => {
    if (!modulePassedByOrder(p, order)) {
      const m = MODULES.find((x) => x.order === order)
      reasons.push(`Pass Module ${order}${m ? `: ${m.title}` : ''}`)
    }
  }
  if (t.tier !== 'junior') need(4)
  if (t.requiredModule !== 4 || t.tier === 'junior') need(t.requiredModule)
  if (t.tier === 'senior' && !seniorUnlocked(p)) {
    const top = midScores(p).slice(0, SENIOR_REQUIREMENT.count)
    reasons.push(
      `Average 70+ on 6 Mid tickets (you have ${top.length} done${top.length ? `, averaging ${Math.round(top.reduce((s, x) => s + x, 0) / top.length)}` : ''})`,
    )
  }
  return { unlocked: reasons.length === 0, reasons: [...new Set(reasons)] }
}

// ---------- XP and levels ----------

export function computeXp(p: Progress): number {
  let xp = p.lessonsDone.length * 10
  for (const m of MODULES) {
    // First pass adds score/2; later improvements add the difference, so the total is best/2.
    if (modulePassed(p, m)) xp += Math.floor(bestQuiz(p, m.id)! / 2)
  }
  for (const t of TICKETS) {
    const b = bestTicket(p, t.id)
    if (b !== null) xp += Math.floor(b / 2)
  }
  xp += p.badges.length * BADGE_XP
  return xp
}

export function levelFor(xp: number) {
  let idx = 0
  LEVELS.forEach((l, i) => {
    if (xp >= l.xp) idx = i
  })
  const next = LEVELS[idx + 1]
  return {
    name: LEVELS[idx].name,
    index: idx,
    next: next ?? null,
    progress: next ? (xp - LEVELS[idx].xp) / (next.xp - LEVELS[idx].xp) : 1,
  }
}

// ---------- Badges ----------

function allAttemptsChronological(p: Progress): Attempt[] {
  return Object.values(p.ticketAttempts)
    .flat()
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp))
}

function foundFlags(p: Progress): Set<string> {
  const found = new Set<string>()
  for (const a of Object.values(p.ticketAttempts).flat()) {
    const t = TICKETS_BY_ID[a.ticketId]
    if (!t) continue
    // Exploratory attempts have no verdict (null); their reports always count. Other tickets only on "fail".
    if (t.type !== 'exploratory' && a.verdict !== 'fail') continue
    for (const m of matchReports(t, a.reports).matches) if (m.level === 'full' && !m.duplicate && m.flagId) found.add(m.flagId)
  }
  return found
}

export function earnedBadges(p: Progress): string[] {
  const earned: string[] = []
  const attempts = allAttemptsChronological(p)
  const found = foundFlags(p)

  if (found.size > 0) earned.push('first-bug')

  let streak = 0
  let best = 0
  for (const a of attempts) {
    const t = TICKETS_BY_ID[a.ticketId]
    if (!t || t.answerKey.hasBug) continue
    streak = a.verdict === t.answerKey.verdict ? streak + 1 : 0
    best = Math.max(best, streak)
  }
  if (best >= 5) earned.push('no-false-alarms')

  for (const a of attempts) {
    const t = TICKETS_BY_ID[a.ticketId]
    if (t?.type === 'exploratory' && (a.breakdown.recall ?? 0) >= 1) {
      earned.push('eagle-eye')
      break
    }
  }

  // Checkpoint badges: submit any attempt at the checkpoint ticket.
  for (const t of TICKETS) if (t.checkpoint && (p.ticketAttempts[t.id]?.length ?? 0) > 0) earned.push(`checkpoint-${t.checkpoint.number}`)

  const apiTickets = TICKETS.filter((t) => t.type === 'api')
  if (apiTickets.length && apiTickets.every((t) => (bestTicket(p, t.id) ?? 0) >= 90)) earned.push('api-ninja')

  const dbTickets = TICKETS.filter((t) => t.type === 'db')
  if (SQL_CHALLENGES.every((c) => p.sqlChallengesDone.includes(c.id)) && dbTickets.every((t) => (p.ticketAttempts[t.id]?.length ?? 0) > 0))
    earned.push('sql-sleuth')

  if (found.has('BL1') && found.has('SL2')) earned.push('boundary-hunter')

  const reopened = new Set(
    attempts
      .filter((a) => {
        const t = TICKETS_BY_ID[a.ticketId]
        return t?.type === 'verify' && t.answerKey.hasBug && a.verdict === 'fail'
      })
      .map((a) => a.ticketId),
  )
  if (reopened.size >= 3) earned.push('reopened')

  if ((bestQuiz(p, 'm9') ?? 0) >= 90) earned.push('automation-reader')

  const allPassed = MODULES.every((m) => modulePassed(p, m))
  const avg = TICKETS.reduce((s, t) => s + (bestTicket(p, t.id) ?? 0), 0) / TICKETS.length
  if (allPassed && avg >= 70) earned.push('graduate')

  return earned
}

// ---------- Dashboard stats ----------

export const TYPE_LABELS: Record<TicketType, string> = {
  verify: 'Verify a fix',
  feature: 'Test a new feature',
  customer: 'Customer report',
  regression: 'Regression',
  exploratory: 'Exploratory',
  api: 'API check',
  db: 'DB check',
}

export function averageByType(p: Progress) {
  const groups: Record<string, number[]> = {}
  for (const t of TICKETS) {
    const b = bestTicket(p, t.id)
    if (b === null) continue
    const key = t.type === 'api' || t.type === 'db' ? 'API / DB check' : TYPE_LABELS[t.type]
    ;(groups[key] ??= []).push(b)
  }
  return Object.entries(groups).map(([type, xs]) => ({ type, average: Math.round(xs.reduce((s, x) => s + x, 0) / xs.length), count: xs.length }))
}

export function overallProgress(p: Progress) {
  const lessonsTotal = MODULES.reduce((s, m) => s + m.lessons.length, 0)
  const lessons = p.lessonsDone.length / lessonsTotal
  const quizzes = MODULES.filter((m) => modulePassed(p, m)).length / MODULES.length
  const tickets = TICKETS.filter((t) => (p.ticketAttempts[t.id]?.length ?? 0) > 0).length / TICKETS.length
  return { lessons, quizzes, tickets, overall: (lessons + quizzes + tickets) / 3 }
}

export function ticketStatus(p: Progress, ticketId: string): 'todo' | 'in_progress' | 'done' {
  if ((p.ticketAttempts[ticketId]?.length ?? 0) > 0 && !p.drafts[ticketId]) return 'done'
  if (p.drafts[ticketId]) return 'in_progress'
  return 'todo'
}
