import type { BugFlag } from '../../types'

export const TASKBOARD_FLAGS: BugFlag[] = [
  { id: 'TB1', appId: 'taskboard', description: 'Due date saved one day early (timezone bug)', category: 'Data/Dates', area: 'Task due date', layer: 'api' },
  { id: 'TB2', appId: 'taskboard', description: "'Overdue' filter includes tasks due today", category: 'Search/Filter', area: 'Overdue filter', layer: 'api' },
  { id: 'TB3', appId: 'taskboard', description: 'Deleting a task deletes the one below it', category: 'Data', area: 'Task delete', layer: 'api' },
  { id: 'TB4', appId: 'taskboard', description: 'Titles over 50 characters overflow and break the card layout', category: 'UI/Layout', area: 'Task card', layer: 'ui' },
  { id: 'TB5', appId: 'taskboard', description: 'Moving a task to Done is not saved; it jumps back after refresh', category: 'Data not saved', area: 'Drag and drop', layer: 'data' },
  { id: 'TB6', appId: 'taskboard', description: 'Pressing Cancel while editing still saves the changes', category: 'UI/State', area: 'Task edit', layer: 'ui' },
  { id: 'TB7', appId: 'taskboard', description: 'The API accepts a task with an empty title (the form blocks it, the server does not)', category: 'Validation', area: 'Task create', layer: 'api' },
  { id: 'TB8', appId: 'taskboard', description: 'GET /api/tasks/:id returns 200 with an empty body for a task that does not exist, instead of 404', category: 'Wrong status code', area: 'GET /api/tasks/:id', layer: 'api' },
]

export const TASKBOARD_AREAS = [
  'Task create',
  'Task card',
  'Task due date',
  'Task edit',
  'Task delete',
  'Drag and drop',
  'Overdue filter',
  'Archive',
  'POST /api/tasks',
  'GET /api/tasks/:id',
]

export const TITLE_MAX = 50
export const ARCHIVE_AFTER_DAYS = 30
export const COLUMNS = [
  { id: 'todo', label: 'To do' },
  { id: 'doing', label: 'In progress' },
  { id: 'done', label: 'Done' },
] as const
export type ColumnId = (typeof COLUMNS)[number]['id']
