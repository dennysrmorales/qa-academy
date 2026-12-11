import type { Ticket } from '../../types'
import { SESSION_TOKENS } from '../../lab/db/seed'
import { bug } from './bugKeys'

const ENV = 'Staging · Chrome 131 · macOS'

// Senior tickets: vague, wide or timed, and no hints.
export const SENIOR_TICKETS: Ticket[] = [
  {
    id: 'QA-301',
    appIds: ['banklite'],
    type: 'db',
    tier: 'senior',
    title: 'Balances match after transfers',
    reporter: 'Finance reconciliation',
    description:
      'The nightly reconciliation job flagged staging: some transfers that customers saw as "completed" don\'t appear in the ledger. Find out whether transfers are really recorded. Test accounts: ben@banklite.test / Password1.',
    environment: ENV,
    build: 'BankLite 4.1.3',
    priority: 'P1',
    bugFlags: ['BL3'],
    snapshot: 'default',
    hints: [],
    requiredModule: 7,
    answerKey: {
      hasBug: true,
      verdict: 'fail',
      bugs: [bug('BL3')],
      explanation: 'Transfers return 201 and a new balance, but nothing is written: balances and history are unchanged in the database and after a reload.',
      howToFind: 'Before/after checks in the accounts and transactions tables around a single transfer.',
      lessonLink: '7.4',
    },
  },
  {
    id: 'QA-302',
    appIds: ['signup'],
    type: 'regression',
    tier: 'senior',
    title: 'Release 3.1: avatar upload',
    reporter: 'Ana (QA Lead)',
    description: 'SignUp 3.1 is on staging. Decide your regression scope from the release note and run it. Test account: dev@signup.test / Password1.',
    releaseNote:
      'SignUp 3.1\n• New: upload a profile photo (PNG or JPG, up to 1 MB).\n• Internal: pages now load from the browser cache when you navigate back, for speed.',
    environment: ENV,
    build: 'SignUp 3.1.0',
    priority: 'P1',
    bugFlags: ['SU4'],
    snapshot: 'default',
    hints: [],
    requiredModule: 8,
    answerKey: {
      hasBug: true,
      verdict: 'fail',
      bugs: [bug('SU4')],
      explanation: 'Avatar upload works, but the caching change means pressing Back after logging out shows the profile page with private data.',
      howToFind: '"Pages load from the cache when you navigate back" touches every page behind login, so test Back after logout.',
      lessonLink: '8.3',
    },
  },
  {
    id: 'QA-303',
    appIds: ['banklite'],
    type: 'regression',
    tier: 'senior',
    title: 'Release 4.2: statement export',
    reporter: 'Ana (QA Lead)',
    description: 'BankLite 4.2 is on staging. Run a regression pass on what changed and on the core flows. Test account: ben@banklite.test / Password1.',
    releaseNote:
      'BankLite 4.2\n• New: download a monthly statement as CSV from the account page.\n• Fixed: the transfer memo field now accepts up to 80 characters.',
    environment: ENV,
    build: 'BankLite 4.2.0',
    priority: 'P2',
    bugFlags: [],
    snapshot: 'default',
    hints: [],
    requiredModule: 8,
    answerKey: {
      hasBug: false,
      verdict: 'pass',
      bugs: [],
      explanation: 'Everything in scope works: statements match the account history, memos accept 80 characters, and transfers, history and login behave correctly.',
      howToFind: 'Check statement rows and totals against the transactions table, test the memo boundary (80/81), and run the core transfer flow.',
      lessonLink: '8.3',
    },
  },
  {
    id: 'QA-304',
    appIds: ['signup'],
    type: 'customer',
    tier: 'senior',
    title: '"I keep getting logged out randomly"',
    reporter: 'Support: anonymous customer',
    description: 'Forwarded from support:\n\n> "Your site keeps logging me out randomly, it\'s so annoying. I\'m on Chrome."\n\nInvestigate and close with the right outcome.',
    environment: ENV,
    build: 'SignUp 3.0.4',
    priority: 'P3',
    bugFlags: [],
    snapshot: 'default',
    hints: [],
    requiredModule: 4,
    answerKey: {
      hasBug: false,
      verdict: 'cannot_reproduce',
      bugs: [],
      explanation: 'Sessions on staging stay valid until you log out or change your password. Navigating, reloading, editing the profile and waiting do not log you out. Cannot reproduce.',
      howToFind: 'Try the usual suspects (reload, Back, several pages, editing the profile, waiting) and record what you tried.',
      lessonLink: '4.4',
    },
  },
  {
    id: 'QA-305',
    appIds: ['shoplite'],
    type: 'api',
    tier: 'senior',
    title: 'Orders API returns correct data',
    reporter: 'Kai (Mobile team)',
    description: `The mobile app\'s new order history will be built on these endpoints. Check they return correct, complete data for Anna compared with the database.

\`\`\`
GET https://staging.shoplite.test/api/orders?page=1
GET https://staging.shoplite.test/api/orders/:id
Authorization: Bearer ${SESSION_TOKENS.shop}      (Anna's test session)
\`\`\``,
    environment: 'Staging API',
    build: 'ShopLite API 2.3.1',
    priority: 'P2',
    bugFlags: [],
    snapshot: 'default',
    hints: [],
    requiredModule: 6,
    answerKey: {
      hasBug: false,
      verdict: 'pass',
      bugs: [],
      explanation: 'Both endpoints match the database: all 7 orders across 2 pages, newest first, with correct totals and items, and other users\' orders return 404.',
      howToFind: 'Compare API responses with SELECT * FROM orders WHERE user_id = 1 and order_items, and check the page boundaries.',
      lessonLink: '6.4',
    },
  },
  {
    id: 'QA-306',
    appIds: ['signup', 'banklite'],
    type: 'exploratory',
    tier: 'senior',
    title: 'End-to-end: sign up, log in, send money',
    reporter: 'Ana (QA Lead)',
    description: `Exploratory session, 25 minutes.

**Charter:** sign up as a brand-new customer in SignUp, log in to BankLite with the same account (new customers get a $250.00 welcome balance), and send money. Explore everything along the way: registration, password reset (the staging mailbox is linked in SignUp\'s footer), transfers, history and the transfer API.

Ben Carter\'s account 4402-1001 can receive money. The API console can act as Ben with \`Authorization: Bearer ${SESSION_TOKENS.bank}\`, or with your own BankLite session.`,
    timeLimitMin: 25,
    environment: ENV,
    build: 'SignUp 3.0.4 + BankLite 4.1.3',
    priority: 'P1',
    bugFlags: ['SU2', 'SU3', 'SU6', 'BL4', 'BL5', 'BL6'],
    snapshot: 'default',
    hints: [],
    requiredModule: 10,
    answerKey: {
      hasBug: true,
      verdict: 'fail',
      bugs: [bug('SU2'), bug('SU3'), bug('SU6'), bug('BL4'), bug('BL5'), bug('BL6')],
      explanation: 'Six bugs: weaker password rule than shown, errors under the wrong field, reusable reset links, same-account transfers, oldest-first history, and negative amounts accepted by the API.',
      howToFind: 'Test each stated rule at its boundary, repeat one-time actions, and go around the UI with the API console.',
      lessonLink: '10.3',
    },
  },
]
