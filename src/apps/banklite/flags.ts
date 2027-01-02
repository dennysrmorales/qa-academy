import type { BugFlag } from '../../types'

export const BANKLITE_FLAGS: BugFlag[] = [
  { id: 'BL1', appId: 'banklite', description: 'Transferring exactly the full balance is rejected (boundary)', category: 'Validation', area: 'Transfer amount', layer: 'api' },
  { id: 'BL2', appId: 'banklite', description: 'API returns 500 instead of 400 for invalid input', category: 'Wrong status code', area: 'POST /transfers', layer: 'api' },
  { id: 'BL3', appId: 'banklite', description: 'UI shows success but the DB balance does not change', category: 'Data not saved', area: 'Transfer', layer: 'data' },
  { id: 'BL4', appId: 'banklite', description: 'Transfer to your own account is allowed', category: 'Validation', area: 'Transfer recipient', layer: 'api' },
  { id: 'BL5', appId: 'banklite', description: 'Transaction history sorted oldest first instead of newest first', category: 'Data display', area: 'History', layer: 'api' },
  { id: 'BL6', appId: 'banklite', description: "API accepts a negative amount (UI blocks it, API doesn't)", category: 'Security/Permissions', area: 'POST /transfers', layer: 'api' },
  { id: 'BL7', appId: 'banklite', description: "'Review transfer' is not a real button: the keyboard cannot reach or press it", category: 'Accessibility', area: 'Transfer', layer: 'ui' },
  { id: 'BL8', appId: 'banklite', description: 'Transfers take about 4 seconds with no Sending indicator, so a second click sends the money twice', category: 'Performance', area: 'Transfer', layer: 'api' },
]

export const BANKLITE_AREAS = [
  'Login',
  'Accounts overview',
  'Transfer',
  'Transfer amount',
  'Transfer recipient',
  'POST /transfers',
  'History',
  'Statement export',
]

export const WELCOME_BALANCE_CENTS = 25000
