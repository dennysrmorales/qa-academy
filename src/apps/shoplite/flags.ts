import type { BugFlag } from '../../types'

export const SHOPLITE_FLAGS: BugFlag[] = [
  { id: 'SL1', appId: 'shoplite', description: 'Coupon code applies its discount twice', category: 'Calculation', area: 'Cart total', layer: 'api' },
  { id: 'SL2', appId: 'shoplite', description: 'Quantity accepts 0 and negative numbers', category: 'Validation', area: 'Cart quantity', layer: 'api' },
  { id: 'SL3', appId: 'shoplite', description: 'Free shipping applies from $50 instead of $100', category: 'Calculation', area: 'Checkout shipping', layer: 'api' },
  { id: 'SL4', appId: 'shoplite', description: "Search is case-sensitive ('mug' finds nothing, 'Mug' works)", category: 'Search/Filter', area: 'Product search', layer: 'api' },
  { id: 'SL5', appId: 'shoplite', description: 'Removing an item does not update the total until refresh', category: 'UI/State', area: 'Cart total', layer: 'ui' },
  { id: 'SL6', appId: 'shoplite', description: 'Newest order missing from order history (off-by-one in pagination)', category: 'Data display', area: 'Order history', layer: 'api' },
]

export const SHOPLITE_AREAS = [
  'Product list',
  'Product search',
  'Product page',
  'Cart quantity',
  'Cart total',
  'Checkout form',
  'Checkout shipping',
  'Checkout tax',
  'Order history',
  'Order details',
  'GET /api/orders',
]

export const FREE_SHIPPING_CENTS = 10000
export const SHIPPING_FEE_CENTS = 799
export const TAX_RATE = 0.08
export const PAGE_SIZE = 5
export const MAX_QTY = 20
