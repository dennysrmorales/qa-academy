// TaskBoard mock API. TB1, TB2, TB3, TB5 live here; TB4 is partly here (no length check) and partly UI; TB6 is UI.
import type { Clock } from '../../lab/clock'
import { addDays, today } from '../../lab/clock'
import type { Db, Row } from '../../lab/db/sql'
import { all, one, run } from '../../lab/db/sql'
import type { FlagSet, Route } from '../../lab/api/server'
import { badRequest, created, notFound, ok } from '../../lab/api/server'
import { ARCHIVE_AFTER_DAYS, TITLE_MAX } from './flags'

const STATUSES = ['todo', 'doing', 'done']

export type TaskDto = {
  id: number
  title: string
  description: string
  status: string
  position: number
  dueDate: string | null
  createdAt: string
  doneAt: string | null
}

const toDto = (r: Row): TaskDto => ({
  id: Number(r.id),
  title: String(r.title),
  description: String(r.description ?? ''),
  status: String(r.status),
  position: Number(r.position),
  dueDate: r.due_date === null ? null : String(r.due_date),
  createdAt: String(r.created_at),
  doneAt: r.done_at === null ? null : String(r.done_at),
})

/**
 * Store a due date. TB1 imitates a classic timezone bug: the server reads "2026-03-14" as midnight UTC,
 * then formats it in its own timezone (UTC-5), which is still the previous evening, the 13th.
 */
export function storedDueDate(input: string, flags: FlagSet): string {
  return flags.has('TB1') ? addDays(input, -1) : input
}

function archiveCutoff(clock: Clock) {
  return new Date(clock.now().getTime() - ARCHIVE_AFTER_DAYS * 86_400_000).toISOString()
}

function validateTitle(title: unknown, flags: FlagSet): string | null {
  const t = String(title ?? '').trim()
  // TB7: the "title is required" rule exists only in the form; the server lets an empty title through.
  if (!t && !flags.has('TB7')) return 'Title is required'
  // TB4: the 50-character limit is not enforced (200 is the column's hard limit).
  const max = flags.has('TB4') ? 200 : TITLE_MAX
  if (t.length > max) return `Title must be ${max} characters or fewer`
  return null
}

function validDate(d: unknown): d is string {
  return typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d))
}

function activeTasks(db: Db, userId: number, clock: Clock) {
  return all(
    db,
    `SELECT * FROM tasks WHERE user_id = ? AND NOT (status = 'done' AND done_at IS NOT NULL AND done_at < ?)
     ORDER BY status, position, id`,
    [userId, archiveCutoff(clock)],
  )
}

export const TASKBOARD_ROUTES: Route[] = [
  {
    method: 'GET',
    pattern: '/api/me',
    handler: ({ db, userId }) => {
      const u = one(db, 'SELECT id, email, full_name FROM users WHERE id = ?', [userId!])
      return ok({ id: u?.id, email: u?.email, name: u?.full_name })
    },
  },
  {
    method: 'GET',
    pattern: '/api/tasks',
    handler: ({ db, flags, userId, query, clock }) => {
      let rows = activeTasks(db, userId!, clock)
      const t = today(clock)
      if (query.filter === 'overdue') {
        // TB2: '<=' instead of '<' so tasks due today count as overdue.
        rows = rows.filter((r) => r.status !== 'done' && r.due_date !== null && (flags.has('TB2') ? String(r.due_date) <= t : String(r.due_date) < t))
      } else if (query.filter === 'week') {
        const end = addDays(t, 7)
        rows = rows.filter((r) => r.status !== 'done' && r.due_date !== null && String(r.due_date) >= t && String(r.due_date) <= end)
      }
      return ok({ tasks: rows.map(toDto), today: t })
    },
  },
  {
    method: 'GET',
    pattern: '/api/tasks/archive',
    handler: ({ db, userId, clock }) => {
      const rows = all(db, "SELECT * FROM tasks WHERE user_id = ? AND status = 'done' AND done_at < ? ORDER BY done_at DESC", [
        userId!,
        archiveCutoff(clock),
      ])
      return ok({ tasks: rows.map(toDto), archiveAfterDays: ARCHIVE_AFTER_DAYS })
    },
  },
  {
    method: 'GET',
    pattern: '/api/tasks/:id',
    handler: ({ db, flags, userId, params }) => {
      const r = one(db, 'SELECT * FROM tasks WHERE id = ? AND user_id = ?', [Number(params.id), userId!])
      // TB8: a missing task answers 200 with an empty body instead of 404.
      if (!r && flags.has('TB8')) return ok(null)
      return r ? ok(toDto(r)) : notFound('Task not found')
    },
  },
  {
    method: 'POST',
    pattern: '/api/tasks',
    handler: ({ db, flags, userId, body, clock }) => {
      const titleErr = validateTitle(body.title, flags)
      if (titleErr) return badRequest(titleErr, { errors: { title: titleErr } })
      const status = STATUSES.includes(String(body.status)) ? String(body.status) : 'todo'
      let due: string | null = null
      if (body.dueDate) {
        if (!validDate(body.dueDate)) return badRequest('Due date must be a valid date', { errors: { dueDate: 'Enter a valid date' } })
        due = storedDueDate(body.dueDate, flags)
      }
      const pos = Number(one(db, 'SELECT COALESCE(MAX(position), 0) AS p FROM tasks WHERE user_id = ? AND status = ?', [userId!, status])?.p) + 1
      const id = run(
        db,
        'INSERT INTO tasks (user_id, title, description, status, position, due_date, created_at, done_at) VALUES (?,?,?,?,?,?,?,?)',
        [userId!, String(body.title).trim(), String(body.description ?? '').trim(), status, pos, due, clock.now().toISOString(), status === 'done' ? clock.now().toISOString() : null],
      )
      return created(toDto(one(db, 'SELECT * FROM tasks WHERE id = ?', [id])!))
    },
  },
  {
    method: 'PATCH',
    pattern: '/api/tasks/:id',
    handler: ({ db, flags, userId, params, body, clock }) => {
      const id = Number(params.id)
      const current = one(db, 'SELECT * FROM tasks WHERE id = ? AND user_id = ?', [id, userId!])
      if (!current) return notFound('Task not found')
      const next = toDto(current)
      if (body.title !== undefined) {
        const err = validateTitle(body.title, flags)
        if (err) return badRequest(err, { errors: { title: err } })
        next.title = String(body.title).trim()
      }
      if (body.description !== undefined) next.description = String(body.description).trim()
      if (body.dueDate !== undefined) {
        if (body.dueDate === null || body.dueDate === '') next.dueDate = null
        else if (!validDate(body.dueDate)) return badRequest('Due date must be a valid date', { errors: { dueDate: 'Enter a valid date' } })
        else next.dueDate = storedDueDate(body.dueDate, flags)
      }
      let statusChanged = false
      if (body.status !== undefined) {
        if (!STATUSES.includes(String(body.status))) return badRequest('Unknown status')
        if (body.status !== next.status) {
          statusChanged = true
          next.status = String(body.status)
          next.doneAt = next.status === 'done' ? clock.now().toISOString() : null
          next.position =
            Number(one(db, 'SELECT COALESCE(MAX(position), 0) AS p FROM tasks WHERE user_id = ? AND status = ?', [userId!, next.status])?.p) + 1
        }
      }
      // TB5: moves into Done are acknowledged but never written.
      const skipWrite = statusChanged && next.status === 'done' && flags.has('TB5')
      if (!skipWrite) {
        run(db, 'UPDATE tasks SET title = ?, description = ?, due_date = ?, status = ?, position = ?, done_at = ? WHERE id = ?', [
          next.title,
          next.description,
          next.dueDate,
          next.status,
          next.position,
          next.doneAt,
          id,
        ])
      }
      return ok(next)
    },
  },
  {
    method: 'DELETE',
    pattern: '/api/tasks/:id',
    handler: ({ db, flags, userId, params }) => {
      const id = Number(params.id)
      const t = one(db, 'SELECT * FROM tasks WHERE id = ? AND user_id = ?', [id, userId!])
      if (!t) return notFound('Task not found')
      let victim = id
      if (flags.has('TB3')) {
        // TB3: off-by-one: deletes the next task in the same column (if there is one).
        const below = one(db, 'SELECT id FROM tasks WHERE user_id = ? AND status = ? AND position > ? ORDER BY position LIMIT 1', [
          userId!,
          String(t.status),
          Number(t.position),
        ])
        if (below) victim = Number(below.id)
      }
      run(db, 'DELETE FROM tasks WHERE id = ?', [victim])
      return ok({ deleted: true, id })
    },
  },
]
