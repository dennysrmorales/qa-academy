// BankLite mock API (API and database focus). All six flags live here.
import type { Db, Row } from '../../lab/db/sql'
import { all, one, run } from '../../lab/db/sql'
import type { Route } from '../../lab/api/server'
import { badRequest, created, json, notFound, ok, parseAmountCents } from '../../lab/api/server'
import { loginRoute, logoutRoute } from '../signup/api'
import { WELCOME_BALANCE_CENTS } from './flags'

const account = (r: Row) => ({ id: Number(r.id), name: r.name, number: r.number, balance: Number(r.balance_cents) })
const txn = (r: Row) => ({
  id: Number(r.id),
  amount: Number(r.amount_cents),
  counterparty: r.counterparty,
  memo: r.memo,
  createdAt: r.created_at,
  balanceAfter: Number(r.balance_after_cents),
})

/** New users from SignUp get a checking account with a welcome balance the first time they open BankLite. */
function ensureAccount(db: Db, userId: number) {
  const has = one(db, 'SELECT id FROM accounts WHERE user_id = ?', [userId])
  if (has) return
  const number = `4402-${String(5000 + userId).padStart(4, '0')}`
  const id = run(db, 'INSERT INTO accounts (user_id, name, number, balance_cents) VALUES (?,?,?,?)', [userId, 'Everyday Checking', number, WELCOME_BALANCE_CENTS])
  run(db, 'INSERT INTO transactions (account_id, amount_cents, counterparty, memo, created_at, balance_after_cents) VALUES (?,?,?,?,?,?)', [
    id,
    WELCOME_BALANCE_CENTS,
    'BankLite',
    'Welcome bonus',
    new Date().toISOString(),
    WELCOME_BALANCE_CENTS,
  ])
}

export const BANKLITE_ROUTES: Route[] = [
  loginRoute('banklite'),
  logoutRoute,
  {
    method: 'GET',
    pattern: '/api/me',
    handler: ({ db, userId }) => {
      const u = one(db, 'SELECT id, email, full_name FROM users WHERE id = ?', [userId!])
      return ok({ id: Number(u?.id), email: u?.email, name: u?.full_name })
    },
  },
  {
    method: 'GET',
    pattern: '/api/accounts',
    handler: ({ db, userId }) => {
      ensureAccount(db, userId!)
      return ok({ accounts: all(db, 'SELECT * FROM accounts WHERE user_id = ? ORDER BY id', [userId!]).map(account) })
    },
  },
  {
    method: 'GET',
    pattern: '/api/accounts/:id',
    handler: ({ db, userId, params }) => {
      const a = one(db, 'SELECT * FROM accounts WHERE id = ? AND user_id = ?', [Number(params.id), userId!])
      return a ? ok(account(a)) : notFound('Account not found')
    },
  },
  {
    method: 'GET',
    pattern: '/api/accounts/:id/transactions',
    handler: ({ db, flags, userId, params }) => {
      const a = one(db, 'SELECT * FROM accounts WHERE id = ? AND user_id = ?', [Number(params.id), userId!])
      if (!a) return notFound('Account not found')
      // BL5: ASC instead of DESC.
      const dir = flags.has('BL5') ? 'ASC' : 'DESC'
      const rows = all(db, `SELECT * FROM transactions WHERE account_id = ? ORDER BY created_at ${dir}, id ${dir}`, [Number(a.id)]).map(txn)
      return ok({ account: account(a), transactions: rows })
    },
  },
  {
    method: 'GET',
    pattern: '/api/accounts/:id/statement',
    handler: ({ db, userId, params, query }) => {
      const a = one(db, 'SELECT * FROM accounts WHERE id = ? AND user_id = ?', [Number(params.id), userId!])
      if (!a) return notFound('Account not found')
      const month = query.month ?? ''
      if (!/^\d{4}-\d{2}$/.test(month)) return badRequest('month must look like 2026-03')
      const [y, m] = month.split('-').map(Number)
      const start = new Date(y, m - 1, 1).toISOString()
      const end = new Date(y, m, 1).toISOString()
      const rows = all(db, 'SELECT * FROM transactions WHERE account_id = ? AND created_at >= ? AND created_at < ? ORDER BY created_at, id', [
        Number(a.id),
        start,
        end,
      ]).map(txn)
      const before = one(db, 'SELECT balance_after_cents FROM transactions WHERE account_id = ? AND created_at < ? ORDER BY created_at DESC, id DESC LIMIT 1', [
        Number(a.id),
        start,
      ])
      const opening = before ? Number(before.balance_after_cents) : rows.length ? rows[0].balanceAfter - rows[0].amount : Number(a.balance_cents)
      const closing = rows.length ? rows[rows.length - 1].balanceAfter : opening
      const csv = [
        'date,description,memo,amount,balance',
        ...rows.map((r) =>
          [String(r.createdAt).slice(0, 10), `"${r.counterparty}"`, `"${r.memo}"`, (r.amount / 100).toFixed(2), (r.balanceAfter / 100).toFixed(2)].join(','),
        ),
      ].join('\n')
      return ok({ account: account(a), month, openingBalance: opening, closingBalance: closing, transactions: rows, csv })
    },
  },
  {
    method: 'POST',
    pattern: '/api/transfers',
    handler: ({ db, flags, userId, body, clock }) => {
      // BL2: malformed input crashes the handler, so the server answers 500 instead of 400.
      const malformed = (msg: string) => (flags.has('BL2') ? json(500, { error: 'Internal Server Error' }) : badRequest(msg))
      if (body.fromAccountId === undefined || body.fromAccountId === null || body.fromAccountId === '') return malformed('fromAccountId is required')
      if (!body.toAccountNumber) return malformed('toAccountNumber is required')
      if (body.amount === undefined || body.amount === null || body.amount === '') return malformed('amount is required')
      const amount = parseAmountCents(body.amount)
      if (amount === null) return malformed('amount must be a number with at most 2 decimal places')

      const from = one(db, 'SELECT * FROM accounts WHERE id = ?', [Number(body.fromAccountId)])
      if (!from) return notFound('Source account not found')
      if (Number(from.user_id) !== userId) return json(403, { error: 'You can only send money from your own accounts' })
      const to = one(db, 'SELECT * FROM accounts WHERE number = ?', [String(body.toAccountNumber).trim()])
      if (!to) return notFound('Recipient account not found')

      // BL6: the "amount must be positive" check exists only in the UI.
      if (amount <= 0 && !flags.has('BL6')) return badRequest('Amount must be greater than zero')
      if (amount === 0) return badRequest('Amount must be greater than zero')
      // BL4: the same-account check was removed.
      if (Number(to.id) === Number(from.id) && !flags.has('BL4')) return badRequest('You cannot send money to the same account')
      const balance = Number(from.balance_cents)
      // BL1: '>=' instead of '>' rejects sending exactly the full balance.
      const tooMuch = flags.has('BL1') ? amount >= balance : amount > balance
      if (tooMuch) return badRequest('Insufficient funds')
      if (amount > 1_000_000) return badRequest('Transfers are limited to $10,000.00 per day')

      // BL8: the new payments service makes every transfer slow (see the response's delayMs).
      const slow = flags.has('BL8') ? 4000 : 0
      const memo = String(body.memo ?? '').slice(0, 80)
      const now = clock.now().toISOString()
      const newFromBalance = balance - amount
      // BL3: the response is built, but the database writes are skipped.
      if (!flags.has('BL3')) {
        run(db, 'UPDATE accounts SET balance_cents = balance_cents - ? WHERE id = ?', [amount, Number(from.id)])
        run(db, 'UPDATE accounts SET balance_cents = balance_cents + ? WHERE id = ?', [amount, Number(to.id)])
        const toAfter = Number(one(db, 'SELECT balance_cents FROM accounts WHERE id = ?', [Number(to.id)])?.balance_cents)
        const fromAfter = Number(one(db, 'SELECT balance_cents FROM accounts WHERE id = ?', [Number(from.id)])?.balance_cents)
        run(db, 'INSERT INTO transactions (account_id, amount_cents, counterparty, memo, created_at, balance_after_cents) VALUES (?,?,?,?,?,?)', [
          Number(from.id),
          -amount,
          `Transfer to ${to.number}`,
          memo,
          now,
          fromAfter,
        ])
        run(db, 'INSERT INTO transactions (account_id, amount_cents, counterparty, memo, created_at, balance_after_cents) VALUES (?,?,?,?,?,?)', [
          Number(to.id),
          amount,
          `Transfer from ${from.number}`,
          memo,
          now,
          toAfter,
        ])
      }
      return {
        ...created({
          status: 'completed',
          fromAccountId: Number(from.id),
          toAccountNumber: to.number,
          amount,
          newBalance: Number(to.id) === Number(from.id) ? balance : newFromBalance,
          createdAt: now,
        }),
        delayMs: slow,
      }
    },
  },
]
