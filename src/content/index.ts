// All course and Lab content. Add new modules or tickets to these lists. No other code changes are needed.
import type { Lesson, Module, Ticket } from '../types'
import { m1 } from './modules/m1'
import { m2 } from './modules/m2'
import { m3 } from './modules/m3'
import { m4 } from './modules/m4'
import { m5 } from './modules/m5'
import { m6 } from './modules/m6'
import { m7 } from './modules/m7'
import { m8 } from './modules/m8'
import { m9 } from './modules/m9'
import { m10 } from './modules/m10'
import { JUNIOR_TICKETS } from './tickets/junior'
import { MID_TICKETS } from './tickets/mid'
import { SENIOR_TICKETS } from './tickets/senior'

export { GLOSSARY, GLOSSARY_BY_ID } from './glossary'
export { SQL_CHALLENGES } from './sqlChallenges'
export { BADGES } from './badges'

export const MODULES: Module[] = [m1, m2, m3, m4, m5, m6, m7, m8, m9, m10].sort((a, b) => a.order - b.order)

export const LESSONS: (Lesson & { moduleId: string; moduleOrder: number })[] = MODULES.flatMap((m) =>
  m.lessons.map((l) => ({ ...l, moduleId: m.id, moduleOrder: m.order })),
)
export const LESSONS_BY_ID = Object.fromEntries(LESSONS.map((l) => [l.id, l]))
export const MODULES_BY_ID: Record<string, Module> = Object.fromEntries(MODULES.map((m) => [m.id, m]))

export const TICKETS: Ticket[] = [...JUNIOR_TICKETS, ...MID_TICKETS, ...SENIOR_TICKETS]
export const TICKETS_BY_ID: Record<string, Ticket> = Object.fromEntries(TICKETS.map((t) => [t.id, t]))
