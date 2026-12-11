// ShopLite mock API. Bug flags SL1-SL4 and SL6 live here; SL5 is in the UI.
import type { Db } from '../../lab/db/sql'
import { all, one, run } from '../../lab/db/sql'
import type { FlagSet, Route } from '../../lab/api/server'
import { badRequest, created, notFound, ok } from '../../lab/api/server'
import { FREE_SHIPPING_CENTS, MAX_QTY, PAGE_SIZE, SHIPPING_FEE_CENTS, TAX_RATE } from './flags'

export type CartSummary = {
  items: { id: number; productId: number; name: string; emoji: string; unitPrice: number; quantity: number; lineTotal: number }[]
  discounts: { id: number; code: string; percentOff: number; amount: number }[]
  subtotal: number
  discount: number
  tax: number
  shipping: number
  total: number
  freeShippingFrom: number
}

export function cartSummary(db: Db, userId: number, flags: FlagSet): CartSummary {
  const items = all(
    db,
    `SELECT c.id, c.product_id, c.quantity, p.name, p.emoji, p.price_cents
     FROM cart_items c JOIN products p ON p.id = c.product_id
     WHERE c.user_id = ? ORDER BY c.id`,
    [userId],
  ).map((r) => ({
    id: Number(r.id),
    productId: Number(r.product_id),
    name: String(r.name),
    emoji: String(r.emoji),
    unitPrice: Number(r.price_cents),
    quantity: Number(r.quantity),
    lineTotal: Number(r.price_cents) * Number(r.quantity),
  }))
  const subtotal = items.reduce((s, i) => s + i.lineTotal, 0)
  const discounts = all(db, 'SELECT id, coupon_code, percent_off FROM cart_discounts WHERE user_id = ? ORDER BY id', [userId]).map(
    (r) => ({
      id: Number(r.id),
      code: String(r.coupon_code),
      percentOff: Number(r.percent_off),
      amount: Math.round((subtotal * Number(r.percent_off)) / 100),
    }),
  )
  const discount = Math.min(
    subtotal,
    discounts.reduce((s, d) => s + d.amount, 0),
  )
  const afterDiscount = subtotal - discount
  const tax = Math.round(afterDiscount * TAX_RATE)
  // SL3: the free-shipping threshold was typed as $50 instead of $100.
  const freeFrom = flags.has('SL3') ? 5000 : FREE_SHIPPING_CENTS
  const shipping = items.length === 0 || afterDiscount >= freeFrom ? 0 : SHIPPING_FEE_CENTS
  return {
    items,
    discounts,
    subtotal,
    discount,
    tax,
    shipping,
    total: afterDiscount + tax + shipping,
    freeShippingFrom: FREE_SHIPPING_CENTS, // what the shop *advertises*
  }
}

function validQuantity(q: unknown, flags: FlagSet): q is number {
  if (typeof q !== 'number' || !Number.isInteger(q)) return false
  // SL2: the lower bound check was dropped.
  if (flags.has('SL2')) return q <= MAX_QTY
  return q >= 1 && q <= MAX_QTY
}

const product = (r: Record<string, unknown>) => ({
  id: Number(r.id),
  name: r.name,
  description: r.description,
  category: r.category,
  price: Number(r.price_cents),
  stock: Number(r.stock),
  emoji: r.emoji,
})

const orderRow = (r: Record<string, unknown>) => ({
  id: Number(r.id),
  createdAt: r.created_at,
  subtotal: Number(r.subtotal_cents),
  discount: Number(r.discount_cents),
  tax: Number(r.tax_cents),
  shipping: Number(r.shipping_cents),
  total: Number(r.total_cents),
  status: r.status,
})

export const SHOPLITE_ROUTES: Route[] = [
  {
    method: 'GET',
    pattern: '/api/products',
    auth: false,
    handler: ({ db, flags, query }) => {
      const q = (query.q ?? '').trim()
      const params: (string | number)[] = []
      let where = '1=1'
      if (q) {
        // SL4: instr() is case-sensitive; the correct version lower-cases both sides.
        if (flags.has('SL4')) where += ' AND instr(name, ?) > 0'
        else where += ' AND instr(lower(name), lower(?)) > 0'
        params.push(q)
      }
      if (query.category) {
        where += ' AND category = ?'
        params.push(query.category)
      }
      const rows = all(db, `SELECT * FROM products WHERE ${where} ORDER BY id`, params).map(product)
      return ok({ products: rows, count: rows.length })
    },
  },
  {
    method: 'GET',
    pattern: '/api/products/:id',
    auth: false,
    handler: ({ db, params }) => {
      const r = one(db, 'SELECT * FROM products WHERE id = ?', [Number(params.id)])
      return r ? ok(product(r)) : notFound('Product not found')
    },
  },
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
    pattern: '/api/cart',
    handler: ({ db, flags, userId }) => {
      // SL1: the coupon is applied once on Apply and *again* whenever the cart is loaded.
      if (flags.has('SL1')) {
        const rows = all(db, 'SELECT coupon_code, percent_off, COUNT(*) AS n FROM cart_discounts WHERE user_id = ? GROUP BY coupon_code', [
          userId!,
        ])
        for (const r of rows) {
          if (Number(r.n) === 1) {
            run(db, 'INSERT INTO cart_discounts (user_id, coupon_code, percent_off, applied_at) VALUES (?,?,?,?)', [
              userId!,
              String(r.coupon_code),
              Number(r.percent_off),
              new Date().toISOString(),
            ])
          }
        }
      }
      return ok(cartSummary(db, userId!, flags))
    },
  },
  {
    method: 'POST',
    pattern: '/api/cart/items',
    handler: ({ db, flags, userId, body }) => {
      const productId = Number(body.productId)
      const quantity = body.quantity ?? 1
      const p = one(db, 'SELECT id FROM products WHERE id = ?', [productId])
      if (!p) return notFound('Product not found')
      if (!validQuantity(quantity, flags)) return badRequest(`Quantity must be a whole number from 1 to ${MAX_QTY}`)
      const existing = one(db, 'SELECT id, quantity FROM cart_items WHERE user_id = ? AND product_id = ?', [userId!, productId])
      if (existing) {
        const next = Number(existing.quantity) + (quantity as number)
        if (!validQuantity(next, flags)) return badRequest(`Quantity must be a whole number from 1 to ${MAX_QTY}`)
        run(db, 'UPDATE cart_items SET quantity = ? WHERE id = ?', [next, Number(existing.id)])
      } else {
        run(db, 'INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?,?,?)', [userId!, productId, quantity as number])
      }
      return created(cartSummary(db, userId!, flags))
    },
  },
  {
    method: 'PATCH',
    pattern: '/api/cart/items/:id',
    handler: ({ db, flags, userId, params, body }) => {
      const id = Number(params.id)
      const row = one(db, 'SELECT id FROM cart_items WHERE id = ? AND user_id = ?', [id, userId!])
      if (!row) return notFound('Cart item not found')
      if (!validQuantity(body.quantity, flags)) return badRequest(`Quantity must be a whole number from 1 to ${MAX_QTY}`)
      run(db, 'UPDATE cart_items SET quantity = ? WHERE id = ?', [body.quantity as number, id])
      return ok(cartSummary(db, userId!, flags))
    },
  },
  {
    method: 'DELETE',
    pattern: '/api/cart/items/:id',
    handler: ({ db, flags, userId, params }) => {
      const id = Number(params.id)
      const row = one(db, 'SELECT id FROM cart_items WHERE id = ? AND user_id = ?', [id, userId!])
      if (!row) return notFound('Cart item not found')
      run(db, 'DELETE FROM cart_items WHERE id = ?', [id])
      return ok(cartSummary(db, userId!, flags))
    },
  },
  {
    method: 'POST',
    pattern: '/api/cart/coupon',
    handler: ({ db, flags, userId, body }) => {
      const code = String(body.code ?? '').trim().toUpperCase()
      if (!code) return badRequest('Enter a coupon code')
      const c = one(db, 'SELECT * FROM coupons WHERE code = ?', [code])
      if (!c) return badRequest('That coupon code is not valid')
      if (!Number(c.active)) return badRequest('That coupon has expired')
      const hasItems = one(db, 'SELECT COUNT(*) AS n FROM cart_items WHERE user_id = ?', [userId!])
      if (!Number(hasItems?.n)) return badRequest('Add something to your cart first')
      // One coupon per order: a new code replaces the old one.
      run(db, 'DELETE FROM cart_discounts WHERE user_id = ?', [userId!])
      run(db, 'INSERT INTO cart_discounts (user_id, coupon_code, percent_off, applied_at) VALUES (?,?,?,?)', [
        userId!,
        code,
        Number(c.percent_off),
        new Date().toISOString(),
      ])
      return ok(cartSummary(db, userId!, flags))
    },
  },
  {
    method: 'DELETE',
    pattern: '/api/cart/coupon',
    handler: ({ db, flags, userId }) => {
      run(db, 'DELETE FROM cart_discounts WHERE user_id = ?', [userId!])
      return ok(cartSummary(db, userId!, flags))
    },
  },
  {
    method: 'POST',
    pattern: '/api/checkout',
    handler: ({ db, flags, userId, body, clock }) => {
      const errors: Record<string, string> = {}
      for (const f of ['name', 'address', 'city', 'zip'] as const) {
        if (!String(body[f] ?? '').trim()) errors[f] = 'Required'
      }
      if (body.zip && !/^\d{5}$/.test(String(body.zip))) errors.zip = 'Enter a 5-digit ZIP code'
      const card = String(body.card ?? '').replace(/\s/g, '')
      if (!/^\d{16}$/.test(card)) errors.card = 'Enter a 16-digit card number'
      else if (card !== '4242424242424242') errors.card = 'Card declined. On staging, use the test card 4242 4242 4242 4242'
      if (Object.keys(errors).length) return badRequest('Please fix the highlighted fields', { errors })
      const cart = cartSummary(db, userId!, flags)
      if (cart.items.length === 0) return badRequest('Your cart is empty')
      const orderId = run(
        db,
        'INSERT INTO orders (user_id, created_at, subtotal_cents, discount_cents, tax_cents, shipping_cents, total_cents, status) VALUES (?,?,?,?,?,?,?,?)',
        [userId!, clock.now().toISOString(), cart.subtotal, cart.discount, cart.tax, cart.shipping, cart.total, 'Processing'],
      )
      for (const i of cart.items) {
        run(db, 'INSERT INTO order_items (order_id, product_id, product_name, unit_price_cents, quantity) VALUES (?,?,?,?,?)', [
          orderId,
          i.productId,
          i.name,
          i.unitPrice,
          i.quantity,
        ])
      }
      run(db, 'DELETE FROM cart_items WHERE user_id = ?', [userId!])
      run(db, 'DELETE FROM cart_discounts WHERE user_id = ?', [userId!])
      return created({ orderId, total: cart.total })
    },
  },
  {
    method: 'GET',
    pattern: '/api/orders',
    handler: ({ db, flags, userId, query }) => {
      const page = Math.max(1, Number(query.page ?? 1) || 1)
      const count = Number(one(db, 'SELECT COUNT(*) AS n FROM orders WHERE user_id = ?', [userId!])?.n ?? 0)
      // SL6: off-by-one in the offset skips the newest order.
      const offset = (page - 1) * PAGE_SIZE + (flags.has('SL6') ? 1 : 0)
      const rows = all(db, 'SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?', [
        userId!,
        PAGE_SIZE,
        offset,
      ]).map((r) => ({
        ...orderRow(r),
        itemCount: Number(one(db, 'SELECT SUM(quantity) AS n FROM order_items WHERE order_id = ?', [Number(r.id)])?.n ?? 0),
      }))
      return ok({ orders: rows, page, pageSize: PAGE_SIZE, total: count, totalPages: Math.max(1, Math.ceil(count / PAGE_SIZE)) })
    },
  },
  {
    method: 'GET',
    pattern: '/api/orders/:id',
    handler: ({ db, userId, params }) => {
      const r = one(db, 'SELECT * FROM orders WHERE id = ? AND user_id = ?', [Number(params.id), userId!])
      if (!r) return notFound('Order not found')
      const items = all(db, 'SELECT * FROM order_items WHERE order_id = ? ORDER BY id', [Number(r.id)]).map((i) => ({
        productId: Number(i.product_id),
        name: i.product_name,
        unitPrice: Number(i.unit_price_cents),
        quantity: Number(i.quantity),
        lineTotal: Number(i.unit_price_cents) * Number(i.quantity),
      }))
      return ok({ ...orderRow(r), items })
    },
  },
]
