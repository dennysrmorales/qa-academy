// API routes for every practice app (no React here, so tests and the runtime can import it cheaply).
import type { AppId } from '../types'
import type { Route } from '../lab/api/server'
import { SHOPLITE_ROUTES } from './shoplite/api'
import { SIGNUP_ROUTES } from './signup/api'
import { TASKBOARD_ROUTES } from './taskboard/api'
import { BANKLITE_ROUTES } from './banklite/api'

export const API_ROUTES: Record<AppId, Route[]> = {
  shoplite: SHOPLITE_ROUTES,
  signup: SIGNUP_ROUTES,
  taskboard: TASKBOARD_ROUTES,
  banklite: BANKLITE_ROUTES,
}
