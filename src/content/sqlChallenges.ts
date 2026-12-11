import type { SqlChallenge } from '../types'

// Module 7 playground challenges. A learner's query passes when its result matches the solution's result.
export const SQL_CHALLENGES: SqlChallenge[] = [
  {
    id: 'sql-1',
    title: 'Meet the products',
    prompt: 'List every product\'s name and price (price_cents), most expensive first.',
    hint: 'SELECT name, price_cents FROM products ORDER BY ... DESC',
    solution: 'SELECT name, price_cents FROM products ORDER BY price_cents DESC',
    ordered: true,
  },
  {
    id: 'sql-2',
    title: 'Find the kitchen items',
    prompt: 'List the name of every product in the Kitchen category.',
    hint: "Use WHERE category = 'Kitchen'. Text values go in single quotes.",
    solution: "SELECT name FROM products WHERE category = 'Kitchen'",
    ordered: false,
  },
  {
    id: 'sql-3',
    title: "Anna's orders, newest first",
    prompt: 'Anna has user_id 1. List the id and created_at of all her orders, newest first.',
    hint: 'Filter with WHERE user_id = 1 and sort with ORDER BY created_at DESC.',
    solution: 'SELECT id, created_at FROM orders WHERE user_id = 1 ORDER BY created_at DESC',
    ordered: true,
  },
  {
    id: 'sql-4',
    title: 'How many tasks per column?',
    prompt: 'Count the tasks in each status (todo, doing, done). Show status and the count.',
    hint: 'SELECT status, COUNT(*) FROM tasks GROUP BY status',
    solution: 'SELECT status, COUNT(*) FROM tasks GROUP BY status',
    ordered: false,
  },
  {
    id: 'sql-5',
    title: 'Who owns which account?',
    prompt: "Show each BankLite account number with its owner's full_name. Accounts link to users through user_id.",
    hint: 'JOIN users ON users.id = accounts.user_id',
    solution: 'SELECT accounts.number, users.full_name FROM accounts JOIN users ON users.id = accounts.user_id',
    ordered: false,
  },
  {
    id: 'sql-6',
    title: 'Big spenders',
    prompt: 'List the id and amount_cents of transactions that took more than $100 out of an account (amount_cents below -10000).',
    hint: 'Money leaving an account is negative: WHERE amount_cents < -10000',
    solution: 'SELECT id, amount_cents FROM transactions WHERE amount_cents < -10000',
    ordered: false,
  },
  {
    id: 'sql-7',
    title: "The order that doesn't add up",
    prompt:
      'One order\'s stored total_cents does not equal subtotal_cents - discount_cents + tax_cents + shipping_cents. Find its id.',
    hint: 'WHERE total_cents <> subtotal_cents - discount_cents + tax_cents + shipping_cents',
    solution: 'SELECT id FROM orders WHERE total_cents <> subtotal_cents - discount_cents + tax_cents + shipping_cents',
    ordered: false,
  },
  {
    id: 'sql-8',
    title: 'Check a subtotal against its items',
    prompt:
      'For every order, show the order id, its stored subtotal_cents, and the sum of unit_price_cents * quantity from order_items. Call the sum items_total.',
    hint: 'JOIN order_items ON order_items.order_id = orders.id, then GROUP BY orders.id.',
    solution:
      'SELECT orders.id, orders.subtotal_cents, SUM(order_items.unit_price_cents * order_items.quantity) AS items_total FROM orders JOIN order_items ON order_items.order_id = orders.id GROUP BY orders.id',
    ordered: false,
  },
]
