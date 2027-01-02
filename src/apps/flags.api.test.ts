// Every API / data-layer bug flag: flag on = bug present, flag off = correct behaviour.
import { describe, expect, it } from 'vitest'
import { createRuntime } from '../lab/runtime'
import { fixedClock, daysFromToday, today } from '../lab/clock'
import { all, one } from '../lab/db/sql'
import { SESSION_TOKENS } from '../lab/db/seed'

const clock = fixedClock('2026-03-14T15:00:00')
const rt = (flags: string[] = [], snapshot = 'default') => createRuntime({ flags, clock, snapshot })
const bank = { Authorization: `Bearer ${SESSION_TOKENS.bank}` }

type Cart = { subtotal: number; discount: number; shipping: number; total: number; discounts: unknown[]; items: { id: number }[] }

describe('ShopLite', () => {
  async function cartWithMug(flags: string[]) {
    const r = await rt(flags)
    await r.request('shoplite', 'POST', '/api/cart/items', { productId: 1, quantity: 1 })
    await r.request('shoplite', 'POST', '/api/cart/coupon', { code: 'SAVE10' })
    const cart = (await r.request('shoplite', 'GET', '/api/cart')).body as Cart
    return { r, cart }
  }

  it('SL1 off: SAVE10 takes 10% once', async () => {
    const { cart } = await cartWithMug([])
    expect(cart.discount).toBe(200)
    expect(cart.discounts).toHaveLength(1)
  })
  it('SL1 on: SAVE10 is applied twice after the cart reloads', async () => {
    const { r, cart } = await cartWithMug(['SL1'])
    expect(cart.discount).toBe(400)
    expect(cart.discounts).toHaveLength(2)
    expect(all(r.db, 'SELECT * FROM cart_discounts')).toHaveLength(2)
  })

  it('SL2 off: quantity 0 and -1 are rejected with 400', async () => {
    const r = await rt()
    expect((await r.request('shoplite', 'POST', '/api/cart/items', { productId: 1, quantity: 0 })).status).toBe(400)
    await r.request('shoplite', 'POST', '/api/cart/items', { productId: 1, quantity: 1 })
    const item = one(r.db, 'SELECT id FROM cart_items')!
    expect((await r.request('shoplite', 'PATCH', `/api/cart/items/${item.id}`, { quantity: -1 })).status).toBe(400)
  })
  it('SL2 on: quantity 0 and -1 are accepted', async () => {
    const r = await rt(['SL2'])
    await r.request('shoplite', 'POST', '/api/cart/items', { productId: 1, quantity: 1 })
    const item = one(r.db, 'SELECT id FROM cart_items')!
    const res = await r.request('shoplite', 'PATCH', `/api/cart/items/${item.id}`, { quantity: -1 })
    expect(res.status).toBe(200)
    expect((res.body as Cart).subtotal).toBe(-2000)
  })

  async function shippingFor60(flags: string[]) {
    const r = await rt(flags)
    await r.request('shoplite', 'POST', '/api/cart/items', { productId: 1, quantity: 3 }) // $60
    return ((await r.request('shoplite', 'GET', '/api/cart')).body as Cart).shipping
  }
  it('SL3 off: a $60 order pays shipping', async () => expect(await shippingFor60([])).toBe(799))
  it('SL3 on: a $60 order ships free', async () => expect(await shippingFor60(['SL3'])).toBe(0))

  async function search(flags: string[], q: string) {
    const r = await rt(flags)
    return ((await r.request('shoplite', 'GET', `/api/products?q=${q}`)).body as { count: number }).count
  }
  it('SL4 off: "mug" finds the mugs', async () => expect(await search([], 'mug')).toBe(3))
  it('SL4 on: "mug" finds nothing but "Mug" works', async () => {
    expect(await search(['SL4'], 'mug')).toBe(0)
    expect(await search(['SL4'], 'Mug')).toBe(3)
  })

  async function firstPageIds(flags: string[]) {
    const r = await rt(flags)
    const res = (await r.request('shoplite', 'GET', '/api/orders?page=1')).body as { orders: { id: number }[]; total: number }
    const newest = Number(one(r.db, 'SELECT id FROM orders WHERE user_id = 1 ORDER BY created_at DESC LIMIT 1')!.id)
    return { ids: res.orders.map((o) => o.id), newest }
  }
  it('SL6 off: newest order is first on page 1', async () => {
    const { ids, newest } = await firstPageIds([])
    expect(ids[0]).toBe(newest)
  })
  it('SL6 on: newest order is missing from page 1', async () => {
    const { ids, newest } = await firstPageIds(['SL6'])
    expect(ids).not.toContain(newest)
  })
})

describe('SignUp', () => {
  const reg = (email: string, password = 'Password1') => ({ fullName: 'Test User', email, password, confirmPassword: password })

  it('SU1 off: "anna@" and "anna.com" are rejected', async () => {
    const r = await rt()
    expect((await r.request('signup', 'POST', '/api/register', reg('anna@'))).status).toBe(400)
    expect((await r.request('signup', 'POST', '/api/register', reg('anna.com'))).status).toBe(400)
  })
  it('SU1 on: "anna@" is accepted', async () => {
    const r = await rt(['SU1'])
    expect((await r.request('signup', 'POST', '/api/register', reg('anna@'))).status).toBe(201)
  })

  it('SU2 off: "abcdef" (6 chars, no number) is rejected', async () => {
    const r = await rt()
    expect((await r.request('signup', 'POST', '/api/register', reg('new@example.com', 'abcdef'))).status).toBe(400)
  })
  it('SU2 on: "abcdef" is accepted', async () => {
    const r = await rt(['SU2'])
    expect((await r.request('signup', 'POST', '/api/register', reg('new@example.com', 'abcdef'))).status).toBe(201)
  })

  async function saveProfile(flags: string[]) {
    const r = await rt(flags)
    await r.request('signup', 'POST', '/api/login', { email: 'dev@signup.test', password: 'Password1' })
    const res = await r.request('signup', 'PUT', '/api/account/profile', { fullName: 'Dev P. Patel', phone: '555-0199', city: 'Chicago' })
    return { res, row: one(r.db, 'SELECT full_name, city FROM users WHERE email = ?', ['dev@signup.test'])! }
  }
  it('SU5 off: profile save writes to the database', async () => {
    const { res, row } = await saveProfile([])
    expect(res.status).toBe(200)
    expect(row.city).toBe('Chicago')
  })
  it('SU5 on: profile save returns 200 but the database is unchanged', async () => {
    const { res, row } = await saveProfile(['SU5'])
    expect(res.status).toBe(200)
    expect((res.body as { profile: { city: string } }).profile.city).toBe('Chicago')
    expect(row.city).toBe('Boston')
  })

  async function resetTwice(flags: string[]) {
    const r = await rt(flags)
    await r.request('signup', 'POST', '/api/password/forgot', { email: 'dev@signup.test' })
    const token = String(one(r.db, 'SELECT token FROM reset_tokens')!.token)
    const first = await r.request('signup', 'POST', '/api/password/reset', { token, password: 'NewPass123' })
    const second = await r.request('signup', 'POST', '/api/password/reset', { token, password: 'Another456' })
    return [first.status, second.status]
  }
  it('SU6 off: a reset link works once', async () => expect(await resetTwice([])).toEqual([200, 400]))
  it('SU6 on: a reset link works twice', async () => expect(await resetTwice(['SU6'])).toEqual([200, 200]))
})

describe('TaskBoard', () => {
  async function createWithDue(flags: string[]) {
    const r = await rt(flags)
    const res = await r.request('taskboard', 'POST', '/api/tasks', { title: 'Water plants', dueDate: '2026-03-20' })
    return one(r.db, 'SELECT due_date FROM tasks WHERE id = ?', [(res.body as { id: number }).id])!.due_date
  }
  it('TB1 off: due date is stored as entered', async () => expect(await createWithDue([])).toBe('2026-03-20'))
  it('TB1 on: due date is stored one day early', async () => expect(await createWithDue(['TB1'])).toBe('2026-03-19'))

  async function overdueTitles(flags: string[]) {
    const r = await rt(flags)
    const res = (await r.request('taskboard', 'GET', '/api/tasks?filter=overdue')).body as { tasks: { title: string; dueDate: string }[] }
    return res.tasks
  }
  it('TB2 off: overdue excludes tasks due today', async () => {
    const tasks = await overdueTitles([])
    expect(tasks.map((t) => t.dueDate)).not.toContain(today(clock))
    expect(tasks.map((t) => t.dueDate)).toContain(daysFromToday(clock, -2))
  })
  it('TB2 on: overdue includes tasks due today', async () => {
    const tasks = await overdueTitles(['TB2'])
    expect(tasks.map((t) => t.dueDate)).toContain(today(clock))
  })

  async function deleteFirst(flags: string[]) {
    const r = await rt(flags)
    const first = one(r.db, "SELECT id FROM tasks WHERE status = 'todo' ORDER BY position LIMIT 1")!
    await r.request('taskboard', 'DELETE', `/api/tasks/${first.id}`)
    return { firstGone: !one(r.db, 'SELECT id FROM tasks WHERE id = ?', [Number(first.id)]), count: all(r.db, "SELECT id FROM tasks WHERE status = 'todo'").length }
  }
  it('TB3 off: delete removes the chosen task', async () => expect((await deleteFirst([])).firstGone).toBe(true))
  it('TB3 on: delete removes the task below instead', async () => {
    const res = await deleteFirst(['TB3'])
    expect(res.firstGone).toBe(false)
    expect(res.count).toBe(3)
  })

  it('TB4 off: the API rejects titles over 50 characters', async () => {
    const r = await rt()
    expect((await r.request('taskboard', 'POST', '/api/tasks', { title: 'x'.repeat(51) })).status).toBe(400)
  })
  it('TB4 on: the API accepts titles over 50 characters', async () => {
    const r = await rt(['TB4'])
    expect((await r.request('taskboard', 'POST', '/api/tasks', { title: 'x'.repeat(60) })).status).toBe(201)
  })

  async function moveToDone(flags: string[]) {
    const r = await rt(flags)
    const t = one(r.db, "SELECT id FROM tasks WHERE status = 'doing' LIMIT 1")!
    const res = await r.request('taskboard', 'PATCH', `/api/tasks/${t.id}`, { status: 'done' })
    return { status: res.status, stored: one(r.db, 'SELECT status FROM tasks WHERE id = ?', [Number(t.id)])!.status }
  }
  it('TB5 off: moving to Done is saved', async () => expect(await moveToDone([])).toEqual({ status: 200, stored: 'done' }))
  it('TB5 on: moving to Done answers 200 but is not saved', async () => expect(await moveToDone(['TB5'])).toEqual({ status: 200, stored: 'doing' }))

  async function createEmpty(flags: string[]) {
    const r = await rt(flags)
    const res = await r.request('taskboard', 'POST', '/api/tasks', { title: '   ' })
    return { status: res.status, stored: all(r.db, "SELECT id FROM tasks WHERE title = ''").length }
  }
  it('TB7 off: the API refuses an empty title with 400', async () => expect(await createEmpty([])).toEqual({ status: 400, stored: 0 }))
  it('TB7 on: the API creates a task with an empty title (201)', async () => expect(await createEmpty(['TB7'])).toEqual({ status: 201, stored: 1 }))

  async function getMissing(flags: string[]) {
    const r = await rt(flags)
    const real = one(r.db, 'SELECT id FROM tasks LIMIT 1')!
    const found = await r.request('taskboard', 'GET', `/api/tasks/${real.id}`)
    const missing = await r.request('taskboard', 'GET', '/api/tasks/9999')
    return { found: found.status, missing: missing.status, body: missing.body }
  }
  it('TB8 off: a task that does not exist is 404', async () => expect(await getMissing([])).toMatchObject({ found: 200, missing: 404 }))
  it('TB8 on: a task that does not exist is 200 with an empty body', async () => expect(await getMissing(['TB8'])).toEqual({ found: 200, missing: 200, body: null }))

  it('archive: done tasks older than 30 days are hidden from the board', async () => {
    const r = await rt([], 'taskboard-archive')
    const board = (await r.request('taskboard', 'GET', '/api/tasks')).body as { tasks: { title: string }[] }
    const archive = (await r.request('taskboard', 'GET', '/api/tasks/archive')).body as { tasks: { title: string }[] }
    expect(board.tasks.map((t) => t.title)).not.toContain('File tax return')
    expect(archive.tasks.map((t) => t.title)).toContain('File tax return')
  })
})

describe('BankLite', () => {
  const transfer = (r: Awaited<ReturnType<typeof rt>>, body: unknown) => r.request('banklite', 'POST', '/api/transfers', body, bank)
  const balance = (r: Awaited<ReturnType<typeof rt>>, id: number) => Number(one(r.db, 'SELECT balance_cents FROM accounts WHERE id = ?', [id])!.balance_cents)

  it('BL1 off: sending exactly the full balance works', async () => {
    const r = await rt()
    expect((await transfer(r, { fromAccountId: 1, toAccountNumber: '4402-2001', amount: 1250 })).status).toBe(201)
    expect(balance(r, 1)).toBe(0)
  })
  it('BL1 on: sending exactly the full balance is rejected', async () => {
    const r = await rt(['BL1'])
    expect((await transfer(r, { fromAccountId: 1, toAccountNumber: '4402-2001', amount: 1250 })).status).toBe(400)
    expect((await transfer(r, { fromAccountId: 1, toAccountNumber: '4402-2001', amount: 1249.99 })).status).toBe(201)
  })

  it('BL2 off: a missing amount returns 400', async () => {
    const r = await rt()
    expect((await transfer(r, { fromAccountId: 1, toAccountNumber: '4402-2001' })).status).toBe(400)
  })
  it('BL2 on: a missing amount returns 500', async () => {
    const r = await rt(['BL2'])
    expect((await transfer(r, { fromAccountId: 1, toAccountNumber: '4402-2001' })).status).toBe(500)
  })

  it('BL3 off: a transfer changes both balances', async () => {
    const r = await rt()
    await transfer(r, { fromAccountId: 1, toAccountNumber: '4402-2001', amount: 100 })
    expect(balance(r, 1)).toBe(115000)
    expect(balance(r, 3)).toBe(66000)
  })
  it('BL3 on: the API reports success but balances do not change', async () => {
    const r = await rt(['BL3'])
    const res = await transfer(r, { fromAccountId: 1, toAccountNumber: '4402-2001', amount: 100 })
    expect(res.status).toBe(201)
    expect((res.body as { newBalance: number }).newBalance).toBe(115000)
    expect(balance(r, 1)).toBe(125000)
  })

  it('BL4 off: sending to the same account is rejected', async () => {
    const r = await rt()
    expect((await transfer(r, { fromAccountId: 1, toAccountNumber: '4402-1001', amount: 10 })).status).toBe(400)
  })
  it('BL4 on: sending to the same account is allowed', async () => {
    const r = await rt(['BL4'])
    expect((await transfer(r, { fromAccountId: 1, toAccountNumber: '4402-1001', amount: 10 })).status).toBe(201)
  })

  async function historyOrder(flags: string[]) {
    const r = await rt(flags)
    const res = (await r.request('banklite', 'GET', '/api/accounts/1/transactions', undefined, bank)).body as { transactions: { createdAt: string }[] }
    const t = res.transactions.map((x) => x.createdAt)
    return t[0] > t[t.length - 1] ? 'newest-first' : 'oldest-first'
  }
  it('BL5 off: history is newest first', async () => expect(await historyOrder([])).toBe('newest-first'))
  it('BL5 on: history is oldest first', async () => expect(await historyOrder(['BL5'])).toBe('oldest-first'))

  async function timedTransfer(flags: string[]) {
    const r = await createRuntime({ flags, clock, latency: () => 0 })
    const realSetTimeout = globalThis.setTimeout
    let waited = 0
    // Record the simulated server wait instead of sleeping through it.
    globalThis.setTimeout = ((fn: () => void, ms?: number) => {
      waited += ms ?? 0
      return realSetTimeout(fn, 0)
    }) as typeof setTimeout
    try {
      const res = await transfer(r, { fromAccountId: 1, toAccountNumber: '4402-2001', amount: 10 })
      return { status: res.status, waited, delayLeaked: 'delayMs' in res }
    } finally {
      globalThis.setTimeout = realSetTimeout
    }
  }
  it('BL8 off: a transfer answers without extra delay', async () => expect(await timedTransfer([])).toEqual({ status: 201, waited: 0, delayLeaked: false }))
  it('BL8 on: a transfer takes about 4 seconds', async () => expect(await timedTransfer(['BL8'])).toEqual({ status: 201, waited: 4000, delayLeaked: false }))

  it('BL6 off: a negative amount is rejected by the API', async () => {
    const r = await rt()
    expect((await transfer(r, { fromAccountId: 1, toAccountNumber: '4402-2001', amount: -50 })).status).toBe(400)
  })
  it('BL6 on: a negative amount is accepted by the API and moves money backwards', async () => {
    const r = await rt(['BL6'])
    expect((await transfer(r, { fromAccountId: 1, toAccountNumber: '4402-2001', amount: -50 })).status).toBe(201)
    expect(balance(r, 3)).toBe(51000)
  })
})
