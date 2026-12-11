// Every bug flag and every "affected area", per app.
import type { AppId, BugFlag } from '../types'
import { SHOPLITE_AREAS, SHOPLITE_FLAGS } from './shoplite/flags'
import { SIGNUP_AREAS, SIGNUP_FLAGS } from './signup/flags'
import { TASKBOARD_AREAS, TASKBOARD_FLAGS } from './taskboard/flags'
import { BANKLITE_AREAS, BANKLITE_FLAGS } from './banklite/flags'

export const ALL_FLAGS: BugFlag[] = [...SHOPLITE_FLAGS, ...SIGNUP_FLAGS, ...TASKBOARD_FLAGS, ...BANKLITE_FLAGS]
export const FLAGS_BY_ID: Record<string, BugFlag> = Object.fromEntries(ALL_FLAGS.map((f) => [f.id, f]))

export const APP_AREAS: Record<AppId, string[]> = {
  shoplite: SHOPLITE_AREAS,
  signup: SIGNUP_AREAS,
  taskboard: TASKBOARD_AREAS,
  banklite: BANKLITE_AREAS,
}

export const APP_NAMES: Record<AppId, string> = {
  shoplite: 'ShopLite',
  signup: 'SignUp',
  taskboard: 'TaskBoard',
  banklite: 'BankLite',
}

export function areasFor(appIds: AppId[]): string[] {
  return appIds.flatMap((a) => (appIds.length > 1 ? APP_AREAS[a].map((x) => x) : APP_AREAS[a]))
}
