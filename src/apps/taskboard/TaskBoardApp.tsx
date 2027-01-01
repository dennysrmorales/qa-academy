// TaskBoard: a small kanban board. TB4 (layout) and TB6 (Cancel saves) live here.
import { useState } from 'react'
import { AppLink, useBrowser } from '../../lab/browser/BrowserFrame'
import { useApi, useRuntime } from '../../lab/LabContext'
import { formatDateTime } from '../../lab/clock'
import { errorOf, fieldErrorsOf, NotFound, Spinner, useLoad } from '../common'
import type { TaskDto } from './api'
import { ARCHIVE_AFTER_DAYS, COLUMNS, TITLE_MAX } from './flags'
import type { ColumnId } from './flags'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const short = (d: string) => {
  const [, m, day] = d.split('-').map(Number)
  return `${MONTHS[m - 1]} ${day}`
}

export function TaskBoardApp() {
  const { pathname } = useBrowser()
  let page: React.ReactNode
  if (pathname === '/') page = <Board />
  else if (pathname === '/archive') page = <Archive />
  else if (pathname === '/help') page = <Help />
  else page = <NotFound />
  return (
    <div className="min-h-full bg-sky-50/60 font-sans text-slate-800">
      <header className="flex items-center gap-4 border-b border-sky-100 bg-white px-4 py-2.5">
        <AppLink to="/" className="flex items-center gap-1.5 font-bold text-sky-700">
          <span className="grid h-6 w-6 place-items-center rounded bg-sky-600 text-xs text-white" aria-hidden>
            ▦
          </span>
          TaskBoard
        </AppLink>
        <nav className="flex gap-3 text-sm">
          <AppLink to="/" className="hover:text-sky-700">
            Board
          </AppLink>
          <AppLink to="/archive" className="hover:text-sky-700">
            Archive
          </AppLink>
          <AppLink to="/help" className="hover:text-sky-700">
            Help
          </AppLink>
        </nav>
        <span className="ml-auto text-xs text-slate-500">Chloe Kim</span>
      </header>
      <div className="p-4">{page}</div>
    </div>
  )
}

function DueLabel({ due, today, done }: { due: string | null; today: string; done: boolean }) {
  if (!due) return null
  if (!done && due < today) return <span className="rounded bg-red-100 px-1.5 py-0.5 text-[11px] font-semibold text-red-700">Overdue · {short(due)}</span>
  if (!done && due === today) return <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800">Due today</span>
  return <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">Due {short(due)}</span>
}

type Dialog = { mode: 'new'; status: ColumnId } | { mode: 'edit'; task: TaskDto } | null

function Board() {
  const api = useApi('taskboard')
  const { flags } = useRuntime()
  const { query, navigate } = useBrowser()
  const filter = query.get('filter') ?? 'all'
  const { data, setData } = useLoad<{ tasks: TaskDto[]; today: string }>('taskboard', `/api/tasks${filter !== 'all' ? `?filter=${filter}` : ''}`)
  const [dialog, setDialog] = useState<Dialog>(null)
  const [dragId, setDragId] = useState<number | null>(null)
  const [error, setError] = useState('')
  if (!data) return <Spinner />

  const move = async (task: TaskDto, status: ColumnId) => {
    if (task.status === status) return
    setData({ ...data, tasks: data.tasks.map((t) => (t.id === task.id ? { ...t, status, position: 9999 } : t)) })
    const r = await api('PATCH', `/api/tasks/${task.id}`, { status })
    if (r.status >= 300) setError(errorOf(r))
  }

  const upsertLocal = (t: TaskDto) => setData({ ...data, tasks: data.tasks.some((x) => x.id === t.id) ? data.tasks.map((x) => (x.id === t.id ? t : x)) : [...data.tasks, t] })
  const removeLocal = (id: number) => setData({ ...data, tasks: data.tasks.filter((t) => t.id !== id) })

  const tabs = [
    { id: 'all', label: 'All tasks' },
    { id: 'overdue', label: 'Overdue' },
    { id: 'week', label: 'Due this week' },
  ]
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Filter" className="flex rounded-lg bg-white p-0.5 ring-1 ring-slate-200">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={filter === t.id}
              onClick={() => navigate(t.id === 'all' ? '/' : `/?filter=${t.id}`)}
              className={`rounded-md px-3 py-1 text-sm ${filter === t.id ? 'bg-sky-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <button type="button" className="ml-auto rounded-lg bg-sky-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-sky-700" onClick={() => setDialog({ mode: 'new', status: 'todo' })}>
          + New task
        </button>
      </div>
      {error && <p className="mb-2 text-sm text-red-700">{error}</p>}
      <div className="grid gap-3 md:grid-cols-3">
        {COLUMNS.map((col) => {
          const tasks = data.tasks.filter((t) => t.status === col.id).sort((a, b) => a.position - b.position || a.id - b.id)
          return (
            <section
              key={col.id}
              aria-label={col.label}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                const t = data.tasks.find((x) => x.id === dragId)
                if (t) void move(t, col.id)
                setDragId(null)
              }}
              className="min-h-40 rounded-xl bg-slate-100/80 p-2"
            >
              <h2 className="mb-2 flex items-center justify-between px-1 text-sm font-semibold text-slate-700">
                {col.label} <span className="rounded-full bg-white px-2 text-xs text-slate-500">{tasks.length}</span>
              </h2>
              <ul className="space-y-2">
                {tasks.map((t) => (
                  <li
                    key={t.id}
                    draggable
                    onDragStart={() => setDragId(t.id)}
                    className="cursor-grab rounded-lg bg-white p-2.5 shadow-sm ring-1 ring-slate-200 hover:ring-sky-300"
                  >
                    <button type="button" className="block w-full text-left" onClick={() => setDialog({ mode: 'edit', task: t })}>
                      {/* TB4: no wrapping, so long titles spill out of the card */}
                      <p className={`text-sm font-medium ${flags.has('TB4') ? 'whitespace-nowrap' : 'break-words'}`}>{t.title}</p>
                      {t.description && <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">{t.description}</p>}
                    </button>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <DueLabel due={t.dueDate} today={data.today} done={t.status === 'done'} />
                      <label className="ml-auto text-[11px] text-slate-500">
                        <span className="sr-only">Move "{t.title}" to</span>
                        <select value={t.status} onChange={(e) => move(t, e.target.value as ColumnId)} className="rounded border border-slate-200 bg-white px-1 py-0.5 text-[11px]">
                          {COLUMNS.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </li>
                ))}
              </ul>
              <button type="button" className="mt-2 w-full rounded-lg py-1 text-xs text-slate-500 hover:bg-white" onClick={() => setDialog({ mode: 'new', status: col.id })}>
                + Add a task
              </button>
            </section>
          )
        })}
      </div>
      {dialog && (
        <TaskDialog
          dialog={dialog}
          onClose={() => setDialog(null)}
          onSaved={(t) => {
            upsertLocal(t)
            setDialog(null)
          }}
          onDeleted={(id) => {
            removeLocal(id)
            setDialog(null)
          }}
        />
      )}
    </div>
  )
}

function TaskDialog({ dialog, onClose, onSaved, onDeleted }: { dialog: NonNullable<Dialog>; onClose(): void; onSaved(t: TaskDto): void; onDeleted(id: number): void }) {
  const api = useApi('taskboard')
  const { flags } = useRuntime()
  const editing = dialog.mode === 'edit' ? dialog.task : null
  const [title, setTitle] = useState(editing?.title ?? '')
  const [description, setDescription] = useState(editing?.description ?? '')
  const [due, setDue] = useState(editing?.dueDate ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [confirmDelete, setConfirmDelete] = useState(false)
  const limitEnforced = !flags.has('TB4')

  const save = async () => {
    // The form checks the title itself, so an empty title never reaches the server from here.
    if (!title.trim()) {
      setErrors({ title: 'Title is required' })
      return
    }
    const body = { title, description, dueDate: due || null }
    const r = editing ? await api('PATCH', `/api/tasks/${editing.id}`, body) : await api('POST', '/api/tasks', { ...body, status: dialog.mode === 'new' ? dialog.status : undefined })
    if (r.status < 300) onSaved(r.body as TaskDto)
    else setErrors({ ...fieldErrorsOf(r), general: fieldErrorsOf(r).title ? '' : errorOf(r) })
  }

  const cancel = () => {
    // TB6: Cancel was wired to the same handler as Save while editing.
    if (editing && flags.has('TB6')) void save()
    else onClose()
  }

  const del = async () => {
    if (!editing) return
    const r = await api('DELETE', `/api/tasks/${editing.id}`)
    if (r.status < 300) onDeleted(editing.id)
  }

  return (
    <div className="absolute inset-0 z-20 grid place-items-start justify-center bg-slate-900/30 p-4 pt-12" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="task-dialog-title" className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
        <h2 id="task-dialog-title" className="mb-4 text-lg font-semibold">
          {editing ? 'Edit task' : 'New task'}
        </h2>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            void save()
          }}
        >
          <div>
            <div className="mb-1 flex justify-between">
              <label htmlFor="task-title" className="text-sm font-medium">
                Title
              </label>
              <span className={`text-xs tabular-nums ${title.length > TITLE_MAX ? 'font-semibold text-red-600' : 'text-slate-500'}`} aria-live="polite">
                {title.length}/{TITLE_MAX}
              </span>
            </div>
            <input
              id="task-title"
              autoFocus
              value={title}
              maxLength={limitEnforced ? TITLE_MAX : undefined}
              onChange={(e) => setTitle(limitEnforced ? e.target.value.slice(0, TITLE_MAX) : e.target.value)}
              className={`w-full rounded-lg border px-3 py-2 text-sm ${errors.title ? 'border-red-500' : 'border-slate-300'}`}
            />
            {errors.title && <p className="mt-1 text-xs text-red-700">{errors.title}</p>}
          </div>
          <div>
            <label htmlFor="task-desc" className="mb-1 block text-sm font-medium">
              Description <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <textarea id="task-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label htmlFor="task-due" className="mb-1 block text-sm font-medium">
              Due date <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <div className="flex gap-2">
              <input id="task-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
              {due && (
                <button type="button" className="text-xs text-slate-500 underline" onClick={() => setDue('')}>
                  Clear date
                </button>
              )}
            </div>
            {errors.dueDate && <p className="mt-1 text-xs text-red-700">{errors.dueDate}</p>}
          </div>
          {errors.general && <p className="text-sm text-red-700">{errors.general}</p>}
          <div className="flex items-center gap-2 pt-2">
            <button type="submit" className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700">
              Save
            </button>
            <button type="button" onClick={cancel} className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50">
              Cancel
            </button>
            {editing &&
              (confirmDelete ? (
                <span className="ml-auto flex items-center gap-2 text-xs">
                  Delete this task?
                  <button type="button" onClick={del} className="rounded bg-red-600 px-2 py-1 font-semibold text-white">
                    Delete
                  </button>
                  <button type="button" onClick={() => setConfirmDelete(false)} className="underline">
                    No
                  </button>
                </span>
              ) : (
                <button type="button" onClick={() => setConfirmDelete(true)} className="ml-auto text-sm text-red-700 hover:underline">
                  Delete
                </button>
              ))}
          </div>
        </form>
      </div>
    </div>
  )
}

function Archive() {
  const { data } = useLoad<{ tasks: TaskDto[]; archiveAfterDays: number }>('taskboard', '/api/tasks/archive')
  if (!data) return <Spinner />
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-xl font-bold">Archive</h1>
      <p className="mb-3 text-sm text-slate-600">Finished tasks move here automatically {data.archiveAfterDays} days after you complete them.</p>
      {data.tasks.length === 0 ? (
        <p className="rounded-lg bg-white p-4 text-sm text-slate-500 ring-1 ring-slate-200">Nothing archived yet.</p>
      ) : (
        <ul className="divide-y divide-slate-200 rounded-xl bg-white ring-1 ring-slate-200">
          {data.tasks.map((t) => (
            <li key={t.id} className="flex justify-between gap-3 p-3 text-sm">
              <span className="font-medium">{t.title}</span>
              <span className="text-xs text-slate-500">Completed {t.doneAt ? formatDateTime(t.doneAt) : ''}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Help() {
  return (
    <article className="mx-auto max-w-2xl space-y-4 rounded-xl bg-white p-6 text-sm leading-relaxed ring-1 ring-slate-200">
      <h1 className="text-xl font-bold">TaskBoard help</h1>
      <section>
        <h2 className="font-semibold">Columns</h2>
        <p>Drag a card between To do, In progress and Done, or use the small "move" menu on each card.</p>
      </section>
      <section>
        <h2 className="font-semibold">Due dates</h2>
        <p>Tasks due before today show a red "Overdue" label. The Overdue filter lists unfinished tasks whose due date has passed. A task due today is not overdue yet.</p>
      </section>
      <section>
        <h2 className="font-semibold">Titles</h2>
        <p>Titles can be up to {TITLE_MAX} characters, so cards stay readable.</p>
      </section>
      <section id="archive">
        <h2 className="font-semibold">Automatic archive</h2>
        <p>
          To keep your board tidy, tasks in <strong>Done</strong> are archived automatically <strong>{ARCHIVE_AFTER_DAYS} days after you complete them</strong>. Archived
          tasks are never deleted. Find them any time under{' '}
          <AppLink to="/archive" className="text-sky-700 underline">
            Archive
          </AppLink>
          .
        </p>
      </section>
    </article>
  )
}
