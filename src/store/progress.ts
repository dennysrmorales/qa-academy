// Saved progress (Zustand + localStorage). Shape kept close to plan section 10 so a backend can take over later.
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Attempt, Progress, Settings, TicketDraft } from '../types'
import { dateOnly } from '../lab/clock'
import { computeXp, earnedBadges } from './derive'
import { TICKETS_BY_ID } from '../content'
import { grade } from '../lab/grading/grade'
import { isSessionTicket, newSession } from '../lab/session/session'

export const STORAGE_KEY = 'qa-academy-progress'
export const EXPORT_VERSION = 1

export const emptyProgress = (): Progress => ({
  lessonsDone: [],
  quizAttempts: {},
  ticketAttempts: {},
  sqlChallengesDone: [],
  widgetsDone: [],
  drafts: {},
  xp: 0,
  badges: [],
  lastVisited: '/',
  streakDays: 0,
  lastActiveDate: '',
  settings: { hintsHidden: false, confirmHints: true },
})

type Actions = {
  completeLesson(id: string): void
  recordQuiz(moduleId: string, score: number): void
  completeSqlChallenge(id: string): void
  completeWidget(id: string): void
  /** Start a blank attempt, or with `revise` (a 1-based attempt number) one pre-filled from that attempt. Resumes an existing draft. */
  startTicket(ticketId: string, revise?: number): TicketDraft
  updateDraft(ticketId: string, patch: Partial<TicketDraft>): void
  discardDraft(ticketId: string): void
  submitAttempt(attempt: Attempt): { newBadges: string[] }
  visit(path: string): void
  updateSettings(patch: Partial<Settings>): void
  exportJson(): string
  importJson(json: string): string | null
  resetAll(): void
  /** Bring saved scores up to date with the current answer keys. Runs after loading saved progress. */
  regradeAttempts(): void
  /** Replace all progress with a copy from elsewhere (the server), filling in any missing fields. */
  replaceProgress(p: Partial<Progress>): void
}

/** Fill in anything missing from a saved or imported progress object. */
function complete(p: Partial<Progress>): Progress {
  return { ...emptyProgress(), ...p, settings: { ...emptyProgress().settings, ...(p.settings ?? {}) } }
}

export type Store = Progress & Actions

/** Recompute XP and badges after any change. Badges are never taken away. */
function settle(p: Progress): Progress {
  const badges = [...new Set([...p.badges, ...earnedBadges(p)])]
  const withBadges = { ...p, badges }
  return { ...withBadges, xp: computeXp(withBadges) }
}

/**
 * Re-grade saved attempts against the current answer keys (grading is deterministic, so the stored
 * answers are enough). Only raises scores: when an answer key is corrected to accept more, earlier
 * attempts get the credit, but nobody loses points they already earned. Returns `p` itself if nothing changed.
 */
export function regradeAttempts(p: Progress): Progress {
  let changed = false
  const ticketAttempts: Progress['ticketAttempts'] = {}
  for (const [id, list] of Object.entries(p.ticketAttempts)) {
    const ticket = TICKETS_BY_ID[id]
    ticketAttempts[id] = list.map((a) => {
      if (!ticket) return a
      const g = grade(ticket, a)
      if (g.score <= a.score) return a
      changed = true
      return { ...a, score: g.score, breakdown: g.breakdown }
    })
  }
  return changed ? { ...p, ticketAttempts } : p
}

function streak(p: Progress, now = new Date()): Pick<Progress, 'streakDays' | 'lastActiveDate'> {
  const today = dateOnly(now)
  if (p.lastActiveDate === today) return { streakDays: p.streakDays || 1, lastActiveDate: today }
  const y = new Date(now)
  y.setDate(y.getDate() - 1)
  return { streakDays: p.lastActiveDate === dateOnly(y) ? p.streakDays + 1 : 1, lastActiveDate: today }
}

function pickProgress(s: Store): Progress {
  const {
    lessonsDone,
    quizAttempts,
    ticketAttempts,
    sqlChallengesDone,
    widgetsDone,
    drafts,
    xp,
    badges,
    lastVisited,
    streakDays,
    lastActiveDate,
    settings,
  } = s
  return { lessonsDone, quizAttempts, ticketAttempts, sqlChallengesDone, widgetsDone, drafts, xp, badges, lastVisited, streakDays, lastActiveDate, settings }
}

export const useProgress = create<Store>()(
  persist(
    (set, get) => {
      const update = (fn: (p: Progress) => Progress) => set((s) => settle({ ...fn(pickProgress(s)), ...streak(pickProgress(s)) }))
      return {
        ...emptyProgress(),
        completeLesson: (id) => update((p) => (p.lessonsDone.includes(id) ? p : { ...p, lessonsDone: [...p.lessonsDone, id] })),
        recordQuiz: (moduleId, score) =>
          update((p) => ({ ...p, quizAttempts: { ...p.quizAttempts, [moduleId]: [...(p.quizAttempts[moduleId] ?? []), score] } })),
        completeSqlChallenge: (id) =>
          update((p) => (p.sqlChallengesDone.includes(id) ? p : { ...p, sqlChallengesDone: [...p.sqlChallengesDone, id] })),
        completeWidget: (id) => update((p) => (p.widgetsDone.includes(id) ? p : { ...p, widgetsDone: [...p.widgetsDone, id] })),
        startTicket: (ticketId, revise) => {
          const existing = get().drafts[ticketId]
          if (existing) return existing
          const startedAt = new Date().toISOString()
          const from = revise ? get().ticketAttempts[ticketId]?.[revise - 1] : undefined
          const ticket = TICKETS_BY_ID[ticketId]
          // Session tickets: a retake starts a new timed session; a revision of a session attempt goes
          // straight back to the write-up with the same notes (the session itself can't be redone).
          const session = ticket && isSessionTicket(ticket)
            ? from?.session
              ? { ...from.session, phase: 'writeup' as const, notes: from.session.notes.map((n) => ({ ...n })) }
              : from
                ? undefined
                : newSession()
            : undefined
          const base: TicketDraft = from
            ? {
                ticketId,
                startedAt,
                verdict: from.verdict,
                reports: from.reports.map((r) => ({ ...r, steps: [...r.steps] })),
                criteria: { ...(from.criteria ?? {}) },
                // Hints already paid for stay paid for.
                hintsUsed: from.hintsUsed,
                revisedFrom: revise,
              }
            : { ticketId, startedAt, verdict: null, reports: [], criteria: {}, hintsUsed: 0 }
          const draft: TicketDraft = session ? { ...base, session } : base
          update((p) => ({ ...p, drafts: { ...p.drafts, [ticketId]: draft } }))
          return draft
        },
        updateDraft: (ticketId, patch) =>
          set((s) => {
            const d = s.drafts[ticketId]
            if (!d) return s
            return { drafts: { ...s.drafts, [ticketId]: { ...d, ...patch } } }
          }),
        discardDraft: (ticketId) =>
          set((s) => {
            const drafts = { ...s.drafts }
            delete drafts[ticketId]
            return { drafts }
          }),
        submitAttempt: (attempt) => {
          const before = new Set(get().badges)
          update((p) => {
            const drafts = { ...p.drafts }
            delete drafts[attempt.ticketId]
            return { ...p, drafts, ticketAttempts: { ...p.ticketAttempts, [attempt.ticketId]: [...(p.ticketAttempts[attempt.ticketId] ?? []), attempt] } }
          })
          return { newBadges: get().badges.filter((b) => !before.has(b)) }
        },
        visit: (path) => set((s) => ({ lastVisited: path, ...streak(pickProgress(s)) })),
        updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
        exportJson: () => JSON.stringify({ app: 'qa-academy', version: EXPORT_VERSION, exportedAt: new Date().toISOString(), progress: pickProgress(get()) }, null, 2),
        importJson: (json) => {
          let data: unknown
          try {
            data = JSON.parse(json)
          } catch {
            return 'That file is not valid JSON.'
          }
          const obj = data as { app?: string; progress?: Partial<Progress> }
          if (!obj || obj.app !== 'qa-academy' || !obj.progress || typeof obj.progress !== 'object') {
            return 'That file is not a QA Academy progress export.'
          }
          const p = obj.progress
          if (!Array.isArray(p.lessonsDone) || typeof p.quizAttempts !== 'object' || typeof p.ticketAttempts !== 'object') {
            return 'The progress file is missing required fields.'
          }
          set(settle(regradeAttempts(complete(p))))
          return null
        },
        resetAll: () => set({ ...emptyProgress() }),
        replaceProgress: (p) => set(settle(regradeAttempts(complete(p)))),
        regradeAttempts: () => {
          const p = pickProgress(get())
          const r = regradeAttempts(p)
          if (r !== p) set(settle(r))
        },
      }
    },
    {
      name: STORAGE_KEY,
      version: 1,
      partialize: (s) => pickProgress(s as Store),
      onRehydrateStorage: () => (state) => state?.regradeAttempts(),
    },
  ),
)

export const getProgress = () => pickProgress(useProgress.getState())
