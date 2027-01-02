// Content integrity checks. Used by `npm run check:content` (which runs before every build) and by the tests.
import { ALL_FLAGS, APP_AREAS, FLAGS_BY_ID } from '../apps/flags'
import { SNAPSHOTS } from '../lab/db/seed'
import { BADGES, GLOSSARY, GLOSSARY_BY_ID, LESSONS, LESSONS_BY_ID, MODULES, SQL_CHALLENGES, TICKETS } from './index'
import type { Question } from '../types'
import { CATEGORIES } from '../types'

export function checkContent(): string[] {
  const errors: string[] = []
  const err = (m: string) => errors.push(m)

  // ---- Counts (plan section 12) ----
  const expect = (label: string, actual: number, wanted: number) => {
    if (actual !== wanted) err(`${label}: expected ${wanted}, found ${actual}`)
  }
  expect('Modules', MODULES.length, 10)
  expect('Lessons', LESSONS.length, 35)
  expect('Module quiz questions', MODULES.reduce((s, m) => s + m.quiz.questions.length, 0), 80)
  expect('Inline check questions', LESSONS.reduce((s, l) => s + l.checks.length, 0), 70)
  expect('SQL challenges', SQL_CHALLENGES.length, 8)
  expect('Bug flags', ALL_FLAGS.length, 28)
  expect('Lab tickets', TICKETS.length, 25)
  expect('Junior tickets', TICKETS.filter((t) => t.tier === 'junior').length, 11)
  expect('Mid tickets', TICKETS.filter((t) => t.tier === 'mid').length, 8)
  expect('Senior tickets', TICKETS.filter((t) => t.tier === 'senior').length, 6)
  expect('No-bug tickets', TICKETS.filter((t) => !t.answerKey.hasBug).length, 8)
  expect('Badges', BADGES.length, 12)
  if (GLOSSARY.length < 60) err(`Glossary: expected at least 60 terms, found ${GLOSSARY.length}`)
  const widgets = LESSONS.filter((l) => l.widget).length
  if (widgets < 12) err(`Interactive widgets: expected at least 12, found ${widgets}`)
  for (const app of ['shoplite', 'signup', 'taskboard', 'banklite'] as const) {
    expect(`Flags for ${app}`, ALL_FLAGS.filter((f) => f.appId === app).length, app === 'taskboard' || app === 'banklite' ? 8 : 6)
  }

  // ---- Unique ids ----
  const dupes = (label: string, ids: string[]) => {
    const seen = new Set<string>()
    for (const id of ids) {
      if (seen.has(id)) err(`Duplicate ${label} id: ${id}`)
      seen.add(id)
    }
  }
  dupes('module', MODULES.map((m) => m.id))
  dupes('lesson', LESSONS.map((l) => l.id))
  dupes('ticket', TICKETS.map((t) => t.id))
  dupes('flag', ALL_FLAGS.map((f) => f.id))
  dupes('glossary', GLOSSARY.map((g) => g.id))
  dupes('question', [...MODULES.flatMap((m) => m.quiz.questions.map((q) => q.id)), ...LESSONS.flatMap((l) => l.checks.map((q) => q.id))])
  dupes('widget', LESSONS.flatMap((l) => (l.widget ? [l.widget.id] : [])))

  // ---- Questions ----
  const checkQuestion = (q: Question, where: string) => {
    const n = q.options.length
    const inRange = (i: number) => Number.isInteger(i) && i >= 0 && i < n
    if (q.type === 'single' || q.type === 'scenario') {
      if (typeof q.answer !== 'number' || !inRange(q.answer)) err(`${where} ${q.id}: answer must be one option index`)
    } else if (q.type === 'multi') {
      if (!Array.isArray(q.answer) || q.answer.length === 0 || !q.answer.every(inRange)) err(`${where} ${q.id}: multi answer must list option indices`)
    } else if (q.type === 'order') {
      const a = q.answer
      if (!Array.isArray(a) || a.length !== n || new Set(a).size !== n || !a.every(inRange)) err(`${where} ${q.id}: order answer must use every option once`)
    }
    if (!q.explanation) err(`${where} ${q.id}: missing explanation`)
  }
  for (const m of MODULES) {
    if (m.quiz.questions.length !== 8) err(`${m.id} quiz must have 8 questions`)
    m.quiz.questions.forEach((q) => checkQuestion(q, `${m.id} quiz`))
    for (const l of m.lessons) {
      if (l.checks.length !== 2) err(`Lesson ${l.id} must have 2 check questions`)
      if (l.sections.length < 2 || l.sections.length > 5) err(`Lesson ${l.id} should have 2–5 sections`)
      l.checks.forEach((q) => checkQuestion(q, `lesson ${l.id}`))
      for (const k of l.keyTerms) if (!GLOSSARY_BY_ID[k]) err(`Lesson ${l.id} key term '${k}' is not in the glossary`)
    }
  }
  for (const g of GLOSSARY) if (!LESSONS_BY_ID[g.lessonId]) err(`Glossary '${g.id}' links to missing lesson ${g.lessonId}`)

  // ---- Tickets, flags and modules ----
  const usedFlags = new Set<string>()
  const moduleOrders = new Set(MODULES.map((m) => m.order))
  for (const t of TICKETS) {
    const where = `Ticket ${t.id}`
    if (!moduleOrders.has(t.requiredModule)) err(`${where} needs missing module ${t.requiredModule}`)
    if (!SNAPSHOTS[t.snapshot]) err(`${where} uses missing snapshot '${t.snapshot}'`)
    if (!LESSONS_BY_ID[t.answerKey.lessonLink]) err(`${where} links to missing lesson ${t.answerKey.lessonLink}`)
    if (t.hints.length > 3) err(`${where} has more than 3 hints`)
    if (t.tier === 'senior' && t.hints.length > 0) err(`${where}: Senior tickets have no hints`)
    const areas = t.appIds.flatMap((a) => APP_AREAS[a])
    for (const f of t.bugFlags) {
      usedFlags.add(f)
      const flag = FLAGS_BY_ID[f]
      if (!flag) {
        err(`${where} references missing flag ${f}`)
        continue
      }
      if (!t.appIds.includes(flag.appId)) err(`${where} uses ${f}, which belongs to ${flag.appId}`)
    }
    const keyFlags = t.answerKey.bugs.map((b) => b.flagId).sort()
    if (keyFlags.join() !== [...t.bugFlags].sort().join()) err(`${where}: answer key bugs (${keyFlags}) differ from bugFlags (${t.bugFlags})`)
    if (t.answerKey.hasBug !== t.bugFlags.length > 0) err(`${where}: hasBug does not match bugFlags`)
    if (t.answerKey.hasBug && t.answerKey.verdict !== 'fail') err(`${where}: tickets with bugs must have verdict 'fail'`)
    if (!t.answerKey.hasBug && t.answerKey.verdict === 'fail') err(`${where}: no-bug tickets cannot have verdict 'fail'`)
    for (const b of t.answerKey.bugs) {
      const flag = FLAGS_BY_ID[b.flagId]
      if (!flag) continue
      if (b.category !== flag.category) err(`${where} ${b.flagId}: category '${b.category}' differs from the flag's '${flag.category}'`)
      if (b.area !== flag.area) err(`${where} ${b.flagId}: area '${b.area}' differs from the flag's '${flag.area}'`)
      if (!(CATEGORIES as readonly string[]).includes(b.category)) err(`${where} ${b.flagId}: unknown category`)
      for (const c of b.altCategories ?? []) {
        if (!(CATEGORIES as readonly string[]).includes(c)) err(`${where} ${b.flagId}: unknown alternative category '${c}'`)
        if (c === b.category) err(`${where} ${b.flagId}: alternative category '${c}' repeats the main one`)
      }
      for (const a of [b.area, ...(b.altAreas ?? [])]) if (!areas.includes(a)) err(`${where} ${b.flagId}: area '${a}' is not in the app's area list`)
      if (!b.acceptableSeverities.length || !b.keywords.length) err(`${where} ${b.flagId}: needs severities and keywords`)
    }
    if (t.type === 'feature') {
      if (!t.acceptanceCriteria?.length) err(`${where}: feature tickets need acceptance criteria`)
      if (t.answerKey.criteria?.length !== t.acceptanceCriteria?.length) err(`${where}: answer key needs one mark per acceptance criterion`)
    }
    if (t.type === 'regression' && !t.releaseNote) err(`${where}: regression tickets need a release note`)
    if (t.type === 'exploratory' && !t.timeLimitMin) err(`${where}: exploratory tickets need a time limit`)
    if (t.debrief) {
      if (t.type !== 'exploratory') err(`${where}: only exploratory tickets can have a debrief`)
      if (t.debrief.some((q) => q.type === 'order')) err(`${where}: debrief questions can't be drag-to-order`)
      t.debrief.forEach((q) => checkQuestion(q, `${where} debrief`))
    }
    if (t.type === 'verify' && !t.stepsToReproduce?.length) err(`${where}: verify tickets need steps to reproduce`)
    if (t.tier === 'junior' && t.type !== 'exploratory' && !t.stepsToReproduce?.length) err(`${where}: Junior tickets need full steps`)
  }
  for (const f of ALL_FLAGS) if (!usedFlags.has(f.id)) err(`Flag ${f.id} is not used by any ticket`)
  for (const m of MODULES) {
    for (const id of m.unlocksTickets) {
      const t = TICKETS.find((x) => x.id === id)
      if (!t) err(`${m.id} unlocks missing ticket ${id}`)
      else if (t.requiredModule !== m.order) err(`${m.id} lists ${id}, but that ticket requires module ${t.requiredModule}`)
    }
  }
  for (const t of TICKETS) {
    const m = MODULES.find((x) => x.order === t.requiredModule)
    if (m && !m.unlocksTickets.includes(t.id)) err(`Ticket ${t.id} requires module ${t.requiredModule}, but ${m.id}.unlocksTickets does not list it`)
  }
  return errors
}
