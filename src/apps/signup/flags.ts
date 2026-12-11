import type { BugFlag } from '../../types'

export const SIGNUP_FLAGS: BugFlag[] = [
  { id: 'SU1', appId: 'signup', description: "Email field accepts invalid formats (e.g. 'anna@' or 'anna.com')", category: 'Validation', area: 'Registration email', layer: 'api' },
  { id: 'SU2', appId: 'signup', description: 'Password rule shown (8+ chars, 1 number) differs from rule enforced (6+ chars)', category: 'Validation', area: 'Registration password', layer: 'api' },
  { id: 'SU3', appId: 'signup', description: 'Error message appears under the wrong field', category: 'UI/Layout', area: 'Registration form', layer: 'ui' },
  { id: 'SU4', appId: 'signup', description: 'After logout, Back button still shows the profile page with data', category: 'Security/Permissions', area: 'Session/logout', layer: 'ui' },
  { id: 'SU5', appId: 'signup', description: "Profile save returns 200 and shows 'Saved' but the DB is not updated", category: 'Data not saved', area: 'Profile edit', layer: 'data' },
  { id: 'SU6', appId: 'signup', description: 'Password reset link can be used more than once', category: 'Security/Permissions', area: 'Password reset', layer: 'api' },
]

export const SIGNUP_AREAS = [
  'Registration email',
  'Registration password',
  'Registration form',
  'Login',
  'Session/logout',
  'Profile edit',
  'Avatar upload',
  'Password reset',
]

export const PASSWORD_RULE_TEXT = 'At least 8 characters, including at least one number'
export const MAX_AVATAR_BYTES = 1_000_000
