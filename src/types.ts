// Shared data model for QA Academy (plan section 10).
// Content (modules, lessons, tickets, glossary) is written as typed data against these types.

export const CATEGORIES = [
  'Validation',
  'Calculation',
  'UI/Layout',
  'UI/State',
  'Data not saved',
  'Data display',
  'Search/Filter',
  'Data/Dates',
  'Data',
  'Wrong status code',
  'Security/Permissions',
  'Performance',
  'Accessibility',
  'Other',
] as const
export type Category = (typeof CATEGORIES)[number]

export const SEVERITIES = ['Critical', 'Major', 'Minor', 'Trivial'] as const
export type Severity = (typeof SEVERITIES)[number]

export const PRIORITIES = ['P1', 'P2', 'P3', 'P4'] as const
export type Priority = (typeof PRIORITIES)[number]

// ---------- Learn ----------

export type Section = { heading: string; body: string } // body is markdown

export type QuestionType = 'single' | 'multi' | 'order' | 'scenario'

export type Question = {
  id: string
  type: QuestionType
  prompt: string
  options: string[]
  /** single/scenario: index; multi: indices; order: option indices in the correct order */
  answer: number | number[]
  explanation: string
}

export type Quiz = { id: string; passMark: number; questions: Question[] }

export type WidgetConfig =
  | { kind: 'order'; id: string; title: string; instructions: string; items: string[]; explanation: string }
  | {
      kind: 'match'
      id: string
      title: string
      instructions: string
      pairs: { left: string; right: string }[]
      explanation: string
    }
  | {
      kind: 'sort'
      id: string
      title: string
      instructions: string
      buckets: string[]
      cards: { text: string; bucket: number; why: string }[]
    }
  | {
      kind: 'pick'
      id: string
      title: string
      instructions: string
      context?: string
      options: { text: string; correct: boolean; why: string }[]
    }
  | { kind: 'testCaseWriter'; id: string; title: string; instructions: string }
  | { kind: 'bugRater'; id: string; title: string; instructions: string }
  | { kind: 'requestStepper'; id: string; title: string; instructions: string }
  | { kind: 'apiConsole'; id: string; title: string; instructions: string }
  | { kind: 'sqlPlayground'; id: string; title: string; instructions: string }
  | { kind: 'a11yFinder'; id: string; title: string; instructions: string }

export type Lesson = {
  id: string // e.g. '1.2'
  title: string
  minutes: number
  sections: Section[]
  whyItMatters: string
  example: string
  widget?: WidgetConfig
  checks: Question[]
  keyTerms: string[] // glossary term ids
}

export type Module = {
  id: string // 'm1'
  order: number // 1..10
  title: string
  summary: string
  unlocksText: string
  lessons: Lesson[]
  quiz: Quiz
  unlocksTickets: string[]
}

export type GlossaryTerm = { id: string; term: string; definition: string; lessonId: string }

export type SqlChallenge = {
  id: string
  title: string
  prompt: string
  hint: string
  /** The reference query; the learner's result must equal this query's result. */
  solution: string
  /** Whether row order matters when comparing results. */
  ordered: boolean
}

// ---------- Lab ----------

export type AppId = 'shoplite' | 'signup' | 'taskboard' | 'banklite'

export type Layer = 'ui' | 'api' | 'data'

export type BugFlag = {
  id: string
  appId: AppId
  description: string
  category: Category
  area: string
  layer: Layer
}

export type TicketType = 'verify' | 'feature' | 'customer' | 'regression' | 'exploratory' | 'api' | 'db'
export type Tier = 'junior' | 'mid' | 'senior'
export type Verdict = 'pass' | 'fail' | 'cannot_reproduce' | 'works_as_designed'

export type AnswerBug = {
  flagId: string
  category: Category
  area: string
  /** Other area names that are also accepted as a full area match. */
  altAreas?: string[]
  /** Other categories that are also accepted, for bugs that fairly fit two. */
  altCategories?: Category[]
  acceptableSeverities: Severity[]
  keywords: string[]
  explanation: string
  howToFind: string
}

export type AnswerKey = {
  hasBug: boolean
  verdict: Verdict
  bugs: AnswerBug[]
  /** Feature tickets: the correct mark for each acceptance criterion, in order. */
  criteria?: ('pass' | 'fail')[]
  explanation: string
  howToFind: string
  lessonLink: string // lesson id, e.g. '4.3'
}

export type Ticket = {
  id: string
  appIds: AppId[]
  type: TicketType
  tier: Tier
  title: string
  description: string
  reporter: string
  acceptanceCriteria?: string[]
  stepsToReproduce?: string[]
  expected?: string
  releaseNote?: string
  timeLimitMin?: number
  /**
   * Exploratory tickets only. When set, the ticket runs as a three-part session: a timed explore
   * phase that only takes notes, this debrief quiz about the testing process, then an untimed
   * write-up that turns the notes into bug reports. The questions must not give away planted bugs.
   */
  debrief?: Question[]
  /** A checkpoint lab: a longer session that pulls several modules together. Shown on the Lab board and the intro screen. */
  checkpoint?: {
    number: number
    /** What it covers, e.g. "Modules 1–4". */
    covers: string
    /** Honest effort estimate, e.g. "45–60 min". */
    effort: string
  }
  environment: string
  build: string
  priority: Priority
  bugFlags: string[]
  snapshot: string
  hints: string[]
  requiredModule: number
  answerKey: AnswerKey
}

export type Evidence =
  | { kind: 'network'; summary: string; payload: unknown }
  | { kind: 'sql'; summary: string; payload: unknown }

/**
 * A screenshot attached to a bug report. The image lives on the local server at
 * /api/screenshots/<id>; `id` never changes, so the link survives every save.
 */
export type Screenshot = {
  id: string
  /** e.g. "Before" / "After". Empty when not given. */
  caption: string
  width?: number
  height?: number
  bytes?: number
  capturedAt?: string
}

export type BugReport = {
  id: string
  title: string
  steps: string[]
  expected: string
  actual: string
  severity: Severity | ''
  priority: Priority | ''
  category: Category | ''
  area: string
  /**
   * Requests and SQL results attached as evidence, up to MAX_EVIDENCE_PER_REPORT. Reports saved
   * before several were allowed hold a single item: always read it with evidenceList().
   */
  evidence?: Evidence[] | Evidence
  /** Up to 6. Left out (not an empty list) when there are none. */
  screenshots?: Screenshot[]
  /** Session tickets: the session note this report was written from. */
  noteId?: string
}

/** One line jotted down during a timed exploratory session. */
export type SessionNote = {
  id: string
  text: string
  screenshots?: Screenshot[]
  evidence?: Evidence
}

/** 'intro': opened but not started; the timer starts when the learner clicks Start session. */
export type SessionPhase = 'intro' | 'explore' | 'debrief' | 'writeup'

/** A three-part exploratory session (see Ticket.debrief). */
export type ExploreSession = {
  phase: SessionPhase
  notes: SessionNote[]
  /** When the timed explore phase started. Set on submit (the draft's startedAt until then). */
  startedAt?: string
  /** When the timed explore phase ended (time ran out or the learner ended it). */
  endedAt?: string
  /** Debrief question id -> the options chosen. */
  answers: Record<string, number[]>
  /** Note id -> first-pass severity picked in the debrief. */
  severities: Record<string, Severity>
}

export type CriterionMark = 'pass' | 'fail' | 'untested'

export type GradeBreakdown = Record<string, number>

export type Attempt = {
  ticketId: string
  verdict: Verdict | null
  reports: BugReport[]
  criteria?: Record<string, CriterionMark>
  hintsUsed: number
  score: number
  breakdown: GradeBreakdown
  timestamp: string
  timedOut?: boolean
  /** Set when this attempt was a revision: the 1-based number of the attempt it started from. */
  revisedFrom?: number
  /** Session tickets: the notes and debrief. Graded separately from the reports. */
  session?: ExploreSession
  /** Session tickets: the debrief score, 0..100. */
  debriefScore?: number
}

export type TicketDraft = {
  ticketId: string
  startedAt: string
  verdict: Verdict | null
  reports: BugReport[]
  criteria: Record<string, CriterionMark>
  hintsUsed: number
  /** Set when the draft is a revision: the 1-based number of the attempt it was copied from. */
  revisedFrom?: number
  session?: ExploreSession
  /**
   * The report open in the form, autosaved on every change so switching tabs or reloading keeps it.
   * It is a working copy: Save report moves it into `reports`, Discard changes drops it.
   */
  openReport?: BugReport
}

export type Settings = {
  hintsHidden: boolean
  confirmHints: boolean
}

export type Progress = {
  lessonsDone: string[]
  quizAttempts: Record<string, number[]> // moduleId -> scores (0..100) in order
  ticketAttempts: Record<string, Attempt[]>
  sqlChallengesDone: string[]
  widgetsDone: string[]
  drafts: Record<string, TicketDraft>
  xp: number
  badges: string[]
  lastVisited: string
  streakDays: number
  lastActiveDate: string // YYYY-MM-DD
  settings: Settings
}
