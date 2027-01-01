import type { Module } from '../../types'
import { q } from '../helpers'

export const m7: Module = {
  id: 'm7',
  order: 7,
  title: 'Databases and SQL',
  summary: 'Tables and keys, SELECT/WHERE/ORDER BY, COUNT/GROUP BY/JOIN, and using SQL to check what the UI saved.',
  unlocksText: 'DB check tickets',
  unlocksTickets: ['QA-203', 'QA-301', 'QA-208'],
  lessons: [
    {
      id: '7.1',
      title: 'Tables, rows, columns and keys',
      minutes: 6,
      sections: [
        {
          heading: 'Tables',
          body: `A relational database stores data in **tables**, a bit like spreadsheet tabs. Each **row** is one record (one order) and each **column** is one property (created_at, total_cents).

\`orders\`
| id | user_id | created_at | total_cents |
|---|---|---|---|
| 1 | 1 | 2026-01-10 | 2484 |
| 2 | 1 | 2026-02-03 | 5119 |`,
        },
        {
          heading: 'Primary and foreign keys',
          body: `- A **primary key** uniquely identifies each row, usually a column called \`id\`.
- A **foreign key** points to another table's primary key. \`orders.user_id\` points to \`users.id\`, so you can tell whose order it is. \`order_items.order_id\` points to \`orders.id\`.

Keys are how you follow data across tables, for example from a user to their orders to the items in each order.`,
        },
      ],
      whyItMatters: 'The Lab\'s DB viewer shows each practice app\'s tables. Knowing how they link lets you check that the right data was saved to the right user.',
      example: 'A "Saved!" message appears after editing a profile. The tester opens the users table, finds the row with id = 4, and sees the city column didn\'t change. It\'s a data bug, confirmed.',
      checks: [
        q('7.1-c1', 'single', 'What does a primary key do?', ['Encrypts the table', 'Uniquely identifies each row', 'Links to another database', 'Sorts the table'], 1, 'Every row has a different primary key.'),
        q('7.1-c2', 'single', 'orders.user_id points to users.id. What is orders.user_id?', ['A primary key', 'A foreign key', 'A table', 'A status code'], 1, 'A column referencing another table\'s key is a foreign key.'),
      ],
      keyTerms: ['table', 'primary-key', 'foreign-key'],
    },
    {
      id: '7.2',
      title: 'SELECT, WHERE, ORDER BY',
      minutes: 8,
      sections: [
        {
          heading: 'Reading data',
          body: `**SQL** is the language for asking a database questions. The most important statement is SELECT:

\`\`\`sql
SELECT name, price_cents
FROM products
\`\`\`

\`SELECT *\` means "all columns". Keywords are not case-sensitive, but text values are.`,
        },
        {
          heading: 'Filtering and sorting',
          body: `\`\`\`sql
SELECT id, created_at, total_cents
FROM orders
WHERE user_id = 1
ORDER BY created_at DESC
\`\`\`

- **WHERE** filters rows. Use \`=\`, \`<>\` (not equal), \`<\`, \`>\`, \`AND\`, \`OR\`. Text goes in single quotes: \`WHERE category = 'Kitchen'\`.
- **ORDER BY** sorts. \`DESC\` = largest/newest first, \`ASC\` (the default) = smallest/oldest first.
- **LIMIT 5** returns only the first five rows.`,
        },
      ],
      whyItMatters: 'Most QA database checks are a single SELECT with a WHERE. Being able to write one is a common junior interview question.',
      example: 'To check that a new order was saved: SELECT * FROM orders WHERE user_id = 1 ORDER BY created_at DESC LIMIT 1. The newest row should match what the confirmation page showed.',
      checks: [
        q('7.2-c1', 'single', 'Which clause filters rows?', ['SELECT', 'FROM', 'WHERE', 'ORDER BY'], 2, 'WHERE keeps only rows that match.'),
        q('7.2-c2', 'single', 'Which sorts newest first?', ['ORDER BY created_at ASC', 'ORDER BY created_at DESC', 'WHERE created_at', 'LIMIT created_at'], 1, 'DESC = descending = newest first for dates.'),
      ],
      keyTerms: ['sql'],
    },
    {
      id: '7.3',
      title: 'COUNT, GROUP BY and a simple JOIN',
      minutes: 9,
      sections: [
        {
          heading: 'Counting and grouping',
          body: `\`\`\`sql
SELECT status, COUNT(*) AS how_many
FROM tasks
GROUP BY status
\`\`\`

**COUNT(\*)** counts rows. **GROUP BY** makes one result row per distinct value, here one per status. **SUM()**, **AVG()**, **MIN()** and **MAX()** work the same way.`,
        },
        {
          heading: 'Joining tables',
          body: `A **JOIN** combines rows from two tables where a key matches:

\`\`\`sql
SELECT accounts.number, users.full_name
FROM accounts
JOIN users ON users.id = accounts.user_id
\`\`\`

Read it as: "for each account, find the user whose id equals the account's user_id."`,
        },
        {
          heading: 'Awareness: INSERT and UPDATE',
          body: `Developers also use SQL to change data:

\`\`\`sql
INSERT INTO tasks (title, status) VALUES ('Buy milk', 'todo');
UPDATE users SET city = 'Chicago' WHERE id = 4;
\`\`\`

As a tester you'll mostly **read**. Never run UPDATE or DELETE on a shared database unless you're sure. And never without a WHERE: \`UPDATE users SET city = 'Chicago'\` changes *every* user. The Lab's DB viewer is read-only for this reason.`,
        },
      ],
      whyItMatters: 'Totals and joins let you check that numbers on screen (counts, sums, balances) match the stored data.',
      example: 'To find orders whose stored subtotal doesn\'t match their items: JOIN orders to order_items, SUM(unit_price_cents * quantity), GROUP BY order, and compare.',
      checks: [
        q('7.3-c1', 'single', 'What does GROUP BY status do?', ['Sorts by status', 'Makes one result row per distinct status', 'Deletes statuses', 'Renames the column'], 1,
          'Combine with COUNT(*) to count per status.'),
        q('7.3-c2', 'single', 'Why is UPDATE without WHERE dangerous?', ['It is slow', 'It changes every row in the table', 'It does nothing', 'It creates a new table'], 1,
          'No WHERE = all rows.'),
      ],
      keyTerms: ['join'],
    },
    {
      id: '7.4',
      title: 'Using SQL to check that the UI saved the right data',
      minutes: 8,
      sections: [
        {
          heading: 'The three-way check',
          body: `For any action that saves data, compare three things:

1. **The UI**: what does the screen say?
2. **The API response**: what did the server say it did?
3. **The database**: what is actually stored?

All three should agree. When they don't, the mismatch tells you which layer has the bug.`,
        },
        {
          heading: 'A routine',
          body: `1. Note the "before" value: \`SELECT balance_cents FROM accounts WHERE id = 1\`.
2. Do the action in the UI.
3. Check the network response.
4. Run the same query again. Did it change by exactly the right amount?
5. Check related tables too: a transfer should also add a row to \`transactions\`.`,
        },
        {
          heading: 'Attach your query',
          body: `In the Lab, the DB viewer can attach a query and its result to a bug report as evidence with one click. A report that says "UI shows $1,150.00, API says newBalance 115000, but accounts.balance_cents is still 125000" leaves no room for doubt.`,
        },
      ],
      whyItMatters: 'DB check tickets in the Lab need exactly this routine. The "SQL Sleuth" badge needs all eight playground challenges.',
      example: 'After a $100 transfer, the UI and API both show the new balance $1,150.00, but SELECT balance_cents FROM accounts WHERE id = 1 still returns 125000. The data was never written.',
      widget: {
        kind: 'sqlPlayground',
        id: 'w-sql',
        title: 'SQL playground',
        instructions: 'This database holds all four practice apps\' data. Work through the challenges; each one is checked by comparing your result with the expected result.',
      },
      checks: [
        q('7.4-c1', 'single', 'The UI says "Saved", the API returned 200, but the DB row is unchanged. Which layer is most likely at fault?', ['UI', 'Server/data layer', 'Browser', 'Network cable'], 1,
          'The server answered success without writing.'),
        q('7.4-c2', 'single', 'Why note the value before the action?', ['For fun', 'So you can check it changed by exactly the right amount', 'It is required by SQL', 'To slow down'], 1,
          'Before/after comparison proves the effect.'),
      ],
      keyTerms: [],
    },
  ],
  quiz: {
    id: 'quiz-m7',
    passMark: 70,
    questions: [
      q('m7-q1', 'scenario', 'Which query lists all orders for user 42, newest first?', [
        'SELECT * FROM orders ORDER BY user_id',
        'SELECT * FROM orders WHERE user_id = 42 ORDER BY created_at DESC',
        'SELECT * FROM users WHERE id = 42',
        'SELECT * FROM orders WHERE user_id = 42 ORDER BY created_at ASC',
      ], 1, 'Filter by user_id, sort by created_at descending.'),
      q('m7-q2', 'single', 'Which counts the rows in the tasks table?', ['SELECT COUNT(*) FROM tasks', 'SELECT SUM(tasks)', 'COUNT tasks', 'SELECT * COUNT'], 0, 'COUNT(*) counts rows.'),
      q('m7-q3', 'single', "Which WHERE finds Kitchen products?", ["WHERE category = Kitchen", "WHERE category = 'Kitchen'", 'WHERE Kitchen', "WHERE 'category' = Kitchen"], 1,
        'Text values go in single quotes.'),
      q('m7-q4', 'single', 'order_items.order_id references orders.id. To list items with their order date you need...', ['GROUP BY', 'A JOIN on order_items.order_id = orders.id', 'ORDER BY', 'LIMIT'], 1,
        'JOIN combines the two tables on the key.'),
      q('m7-q5', 'multi', 'For a "transfer was saved" DB check, which queries help? (Choose all that apply.)', [
        'The source account\'s balance before and after',
        'The recipient account\'s balance',
        'New rows in transactions',
        'The products table',
      ], [0, 1, 2], 'Products are unrelated to transfers.'),
      q('m7-q6', 'single', 'What does DESC mean in ORDER BY?', ['Description', 'Descending (largest/newest first)', 'Delete', 'Distinct'], 1, 'DESC = descending.'),
      q('m7-q7', 'scenario', 'UI shows the new city "Chicago", API returned {"city": "Chicago"}, DB still says "Boston". Which category fits?', [
        'UI/Layout', 'Data not saved', 'Performance', 'Accessibility',
      ], 1, 'The change never reached the database.'),
      q('m7-q8', 'single', 'Why is the Lab\'s DB viewer read-only?', [
        'SQL can\'t change data',
        'Testers should check data, not accidentally change shared test data',
        'It is a bug',
        'To make it faster',
      ], 1, 'Reading is safe; accidental UPDATEs ruin everyone\'s tests.'),
    ],
  },
}
