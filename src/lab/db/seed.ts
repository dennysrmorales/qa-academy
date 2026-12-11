// Schema and seed data for the one shared database used by all four practice apps.
import type { Clock } from '../clock'
import { daysFromToday, isoFromNow } from '../clock'
import type { Db } from './sql'
import { loadSql, run } from './sql'

export const SCHEMA = `
-- Shared account service (used by SignUp, ShopLite, TaskBoard and BankLite)
CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT,
  city TEXT,
  avatar TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  app TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE reset_tokens (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  used_at TEXT
);
CREATE TABLE emails (
  id INTEGER PRIMARY KEY,
  to_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  link TEXT,
  sent_at TEXT NOT NULL
);

-- ShopLite
CREATE TABLE products (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  price_cents INTEGER NOT NULL,
  stock INTEGER NOT NULL,
  emoji TEXT NOT NULL
);
CREATE TABLE coupons (
  code TEXT PRIMARY KEY,
  percent_off INTEGER NOT NULL,
  active INTEGER NOT NULL
);
CREATE TABLE cart_items (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  product_id INTEGER NOT NULL REFERENCES products(id),
  quantity INTEGER NOT NULL
);
CREATE TABLE cart_discounts (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  coupon_code TEXT NOT NULL,
  percent_off INTEGER NOT NULL,
  applied_at TEXT NOT NULL
);
CREATE TABLE orders (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  subtotal_cents INTEGER NOT NULL,
  discount_cents INTEGER NOT NULL,
  tax_cents INTEGER NOT NULL,
  shipping_cents INTEGER NOT NULL,
  total_cents INTEGER NOT NULL,
  status TEXT NOT NULL
);
CREATE TABLE order_items (
  id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id),
  product_id INTEGER NOT NULL REFERENCES products(id),
  product_name TEXT NOT NULL,
  unit_price_cents INTEGER NOT NULL,
  quantity INTEGER NOT NULL
);

-- TaskBoard
CREATE TABLE tasks (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL,
  position INTEGER NOT NULL,
  due_date TEXT,
  created_at TEXT NOT NULL,
  done_at TEXT
);

-- BankLite
CREATE TABLE accounts (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  name TEXT NOT NULL,
  number TEXT NOT NULL UNIQUE,
  balance_cents INTEGER NOT NULL
);
CREATE TABLE transactions (
  id INTEGER PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES accounts(id),
  amount_cents INTEGER NOT NULL,
  counterparty TEXT NOT NULL,
  memo TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  balance_after_cents INTEGER NOT NULL
);
`

/** Which tables each practice app's DB viewer shows. */
export const APP_TABLES: Record<string, string[]> = {
  shoplite: ['products', 'coupons', 'cart_items', 'cart_discounts', 'orders', 'order_items', 'users'],
  signup: ['users', 'sessions', 'reset_tokens', 'emails'],
  taskboard: ['tasks', 'users'],
  banklite: ['accounts', 'transactions', 'users'],
}

/** Not real hashing: just enough to show learners that passwords are not stored as plain text. */
export function fakeHash(password: string): string {
  let h = 5381
  for (let i = 0; i < password.length; i++) h = ((h << 5) + h + password.charCodeAt(i)) >>> 0
  return `sha256$${h.toString(16).padStart(8, '0')}${(h ^ 0x5bd1e995).toString(16).padStart(8, '0')}`
}

export const TEST_PASSWORD = 'Password1'

export const SESSION_TOKENS = {
  shop: 'sess_shop_anna_7f3a',
  taskboard: 'sess_tb_chloe_19c2',
  bank: 'sess_bank_ben_4d81',
}

export const PRODUCTS: [string, string, string, number, number, string][] = [
  ['Ceramic Mug', 'A 350 ml stoneware mug with a matte glaze.', 'Kitchen', 2000, 40, '☕'],
  ['Travel Mug', 'Insulated, leak-proof, keeps drinks hot for 6 hours.', 'Kitchen', 2400, 25, '🥤'],
  ['Mug Warmer', 'Keeps your coffee at drinking temperature.', 'Kitchen', 3500, 12, '🔥'],
  ['Water Bottle', '750 ml steel bottle.', 'Kitchen', 1800, 30, '💧'],
  ['Cotton Tote Bag', 'Heavy canvas tote with an inside pocket.', 'Accessories', 1500, 50, '👜'],
  ['Notebook A5', '120 dotted pages, lay-flat binding.', 'Stationery', 850, 80, '📓'],
  ['Gel Pens (5-pack)', 'Smooth 0.5 mm gel pens in five colours.', 'Stationery', 600, 100, '🖊️'],
  ['Desk Lamp', 'Dimmable LED lamp with USB charging port.', 'Home office', 4500, 15, '💡'],
  ['Wireless Mouse', 'Quiet clicks, 18-month battery life.', 'Home office', 2999, 20, '🖱️'],
  ['Laptop Stand', 'Aluminium stand, six height settings.', 'Home office', 5400, 10, '💻'],
  ['Plant Pot', 'Glazed ceramic pot with drainage tray.', 'Home', 1200, 35, '🪴'],
  ['Wool Throw Blanket', '130 x 170 cm, soft merino blend.', 'Home', 7900, 8, '🧣'],
]

/** Build a fresh database for a ticket. The snapshot name picks optional extra data. */
export async function createDatabase(clock: Clock, snapshot = 'default'): Promise<Db> {
  const SQL = await loadSql()
  const db = new SQL.Database()
  db.exec('PRAGMA foreign_keys = ON;')
  db.exec(SCHEMA)
  seedBase(db, clock)
  const extra = SNAPSHOTS[snapshot]
  if (!extra) throw new Error(`Unknown snapshot '${snapshot}'`)
  extra(db, clock)
  return db
}

function seedBase(db: Db, clock: Clock) {
  const created = isoFromNow(clock, -200)
  const users: [string, string, string, string][] = [
    ['anna@shoplite.test', 'Anna Lopez', '555-0101', 'Denver'],
    ['ben@banklite.test', 'Ben Carter', '555-0102', 'Austin'],
    ['chloe@taskboard.test', 'Chloe Kim', '555-0103', 'Seattle'],
    ['dev@signup.test', 'Dev Patel', '555-0104', 'Boston'],
  ]
  for (const [email, name, phone, city] of users) {
    run(db, 'INSERT INTO users (email, password_hash, full_name, phone, city, avatar, created_at) VALUES (?,?,?,?,?,NULL,?)', [
      email,
      fakeHash(TEST_PASSWORD),
      name,
      phone,
      city,
      created,
    ])
  }
  // Signed-in sessions so ShopLite, TaskBoard and the BankLite API console work straight away.
  run(db, 'INSERT INTO sessions VALUES (?,?,?,?)', [SESSION_TOKENS.shop, 1, 'shoplite', isoFromNow(clock, 0, -1)])
  run(db, 'INSERT INTO sessions VALUES (?,?,?,?)', [SESSION_TOKENS.taskboard, 3, 'taskboard', isoFromNow(clock, 0, -1)])
  run(db, 'INSERT INTO sessions VALUES (?,?,?,?)', [SESSION_TOKENS.bank, 2, 'banklite', isoFromNow(clock, 0, -1)])

  // ShopLite catalogue
  for (const [name, desc, cat, price, stock, emoji] of PRODUCTS) {
    run(db, 'INSERT INTO products (name, description, category, price_cents, stock, emoji) VALUES (?,?,?,?,?,?)', [
      name,
      desc,
      cat,
      price,
      stock,
      emoji,
    ])
  }
  run(db, "INSERT INTO coupons VALUES ('SAVE10', 10, 1), ('WELCOME15', 15, 1), ('SUMMER20', 20, 0)")

  // Anna's past orders: seven, so order history needs two pages (5 per page).
  const pastOrders: { daysAgo: number; items: [number, number][] }[] = [
    { daysAgo: 160, items: [[6, 2], [7, 1]] },
    { daysAgo: 120, items: [[1, 2]] },
    { daysAgo: 95, items: [[8, 1], [11, 1]] },
    { daysAgo: 60, items: [[5, 3]] },
    { daysAgo: 34, items: [[12, 1], [1, 1]] },
    { daysAgo: 12, items: [[9, 1], [10, 1]] },
    { daysAgo: 3, items: [[2, 1], [4, 2]] },
  ]
  for (const o of pastOrders) insertOrder(db, 1, isoFromNow(clock, -o.daysAgo), o.items)

  // TaskBoard: Chloe's board
  const t = (title: string, desc: string, status: string, pos: number, due: number | null, doneDaysAgo: number | null) =>
    run(
      db,
      'INSERT INTO tasks (user_id, title, description, status, position, due_date, created_at, done_at) VALUES (3,?,?,?,?,?,?,?)',
      [
        title,
        desc,
        status,
        pos,
        due === null ? null : daysFromToday(clock, due),
        isoFromNow(clock, -20),
        doneDaysAgo === null ? null : isoFromNow(clock, -doneDaysAgo),
      ],
    )
  t('Book dentist appointment', 'Call before noon.', 'todo', 1, -2, null)
  t('Renew library card', '', 'todo', 2, 0, null)
  t('Buy birthday gift for Sam', 'Budget $40.', 'todo', 3, 3, null)
  t('Plan weekend hike', 'Check the weather first.', 'todo', 4, 6, null)
  t('Draft Q3 budget', 'Use last year as a template.', 'doing', 1, 1, null)
  t('Fix leaking kitchen tap', '', 'doing', 2, null, null)
  t('Pay electricity bill', '', 'done', 1, -5, 4)
  t('Return library books', '', 'done', 2, -10, 9)

  // BankLite
  const acct = (userId: number, name: string, number: string, balance: number) =>
    run(db, 'INSERT INTO accounts (user_id, name, number, balance_cents) VALUES (?,?,?,?)', [userId, name, number, balance])
  acct(2, 'Everyday Checking', '4402-1001', 125000)
  acct(2, 'Savings', '4402-1002', 340000)
  acct(1, 'Everyday Checking', '4402-2001', 56000)
  acct(3, 'Everyday Checking', '4402-3001', 9000)
  acct(4, 'Everyday Checking', '4402-4001', 21500)

  const history: [number, number, string, string, number][] = [
    // [account, amount, counterparty, memo, daysAgo]  (oldest first)
    [1, 250000, 'Acme Corp Payroll', 'Salary', 40],
    [1, -120000, 'Riverside Apartments', 'Rent', 38],
    [1, -8550, 'Fresh Market', 'Groceries', 30],
    [1, -4500, 'City Power', 'Electricity', 25],
    [1, -20000, 'Savings 4402-1002', 'Monthly saving', 20],
    [1, -6215, 'Fresh Market', 'Groceries', 12],
    [1, -1985, 'Corner Cafe', 'Lunch', 6],
    [1, -3750, 'Metro Transit', 'Monthly pass', 2],
    [2, 320000, 'Opening balance', '', 60],
    [2, 20000, 'Checking 4402-1001', 'Monthly saving', 20],
  ]
  // Work out balance_after so the stored history agrees with today's balance.
  const finalBalance: Record<number, number> = { 1: 125000, 2: 340000 }
  for (const acctId of [1, 2]) {
    const rows = history.filter((h) => h[0] === acctId)
    let bal = finalBalance[acctId] - rows.reduce((s, h) => s + h[1], 0)
    for (const [account, amount, cp, memo, daysAgo] of rows) {
      bal += amount
      run(
        db,
        'INSERT INTO transactions (account_id, amount_cents, counterparty, memo, created_at, balance_after_cents) VALUES (?,?,?,?,?,?)',
        [account, amount, cp, memo, isoFromNow(clock, -daysAgo), bal],
      )
    }
  }
}

export function insertOrder(db: Db, userId: number, createdAt: string, items: [number, number][], opts?: { totalOverride?: number }) {
  let subtotal = 0
  const lines: [number, string, number, number][] = []
  for (const [productId, qty] of items) {
    const p = PRODUCTS[productId - 1]
    subtotal += p[3] * qty
    lines.push([productId, p[0], p[3], qty])
  }
  const tax = Math.round(subtotal * 0.08)
  const shipping = subtotal >= 10000 ? 0 : 799
  const total = opts?.totalOverride ?? subtotal + tax + shipping
  const orderId = run(
    db,
    'INSERT INTO orders (user_id, created_at, subtotal_cents, discount_cents, tax_cents, shipping_cents, total_cents, status) VALUES (?,?,?,?,?,?,?,?)',
    [userId, createdAt, subtotal, 0, tax, shipping, total, 'Delivered'],
  )
  for (const [pid, name, price, qty] of lines) {
    run(db, 'INSERT INTO order_items (order_id, product_id, product_name, unit_price_cents, quantity) VALUES (?,?,?,?,?)', [
      orderId,
      pid,
      name,
      price,
      qty,
    ])
  }
  return orderId
}

/** Extra data layered on top of the base seed, per ticket. */
export const SNAPSHOTS: Record<string, (db: Db, clock: Clock) => void> = {
  default: () => {},

  // QA-207: Chloe's older finished tasks, which the 30-day archive rule hides from the board.
  'taskboard-archive': (db, clock) => {
    const old: [string, number][] = [
      ['File tax return', 33],
      ['Order new glasses', 41],
      ['Clean out the garage', 52],
      ['Send thank-you cards', 70],
    ]
    let pos = 3
    for (const [title, daysAgo] of old) {
      run(
        db,
        "INSERT INTO tasks (user_id, title, description, status, position, due_date, created_at, done_at) VALUES (3,?, '', 'done', ?, ?, ?, ?)",
        [title, pos++, daysFromToday(clock, -daysAgo - 2), isoFromNow(clock, -daysAgo - 10), isoFromNow(clock, -daysAgo)],
      )
    }
  },

  // QA-208: one task with a long (but allowed when the limit is broken) title.
  'taskboard-explore': (db, clock) => {
    run(
      db,
      "INSERT INTO tasks (user_id, title, description, status, position, due_date, created_at, done_at) VALUES (3, ?, '', 'todo', 5, ?, ?, NULL)",
      ['Research_and_compare_home_insurance_quotes_from_at_least_three_providers', daysFromToday(clock, 9), isoFromNow(clock, -1)],
    )
  },

  // SQL playground: the same data plus a few planted data problems to hunt for.
  playground: (db, clock) => {
    // An order whose stored total does not match its items (challenge 7).
    insertOrder(db, 2, isoFromNow(clock, -8), [[3, 1], [6, 2]], { totalOverride: 4990 })
    insertOrder(db, 2, isoFromNow(clock, -50), [[12, 1]])
    insertOrder(db, 4, isoFromNow(clock, -22), [[1, 4], [7, 2]])
  },
}
