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
    title: 'Release 4.2: go or no-go?',
    reporter: 'Ana (QA Lead)',
    description: `Final checkpoint session in three parts. SignUp 3.1 and BankLite 4.2 go to production tomorrow, and Ana needs your go/no-go call. Read the release note first.

**Charter:** sign up as a new customer, log in to BankLite with the same account (new customers get a $250.00 welcome balance) and send money. Check every item in the release note, and look past "does it work": accessibility, performance and security too.

Ideas to try:
- Treat every "Fixed" and "Changed" line as a claim to test at its edges.
- Use only the keyboard for one full journey.
- Watch the timings in the Network tab, and repeat actions that should happen once.

Ben Carter's account 4402-1001 can receive money. The API console can act as Ben with \`Authorization: Bearer ${SESSION_TOKENS.bank}\`, or with your own BankLite session. The staging mailbox is linked in SignUp's footer.

**1. Explore (25 minutes).** Test, and jot down one short note per problem in Session notes. You can end the session early.

**2. Debrief.** Questions about regression scope, automation, accessibility, performance and security, and your go/no-go call.

**3. Write-up (untimed).** Turn each note into a full bug report.`,
    releaseNote:
      'SignUp 3.1.0 + BankLite 4.2.0-rc1\n• Changed: passwords now need at least 8 characters and 1 number.\n• Fixed: password reset emails arrive faster.\n• New: transfers go through the new payments service.\n• Changed: the Send money form was redesigned.\n• Fixed: transaction history now shows the newest transactions first.',
    timeLimitMin: 25,
    checkpoint: { number: 3, covers: 'Modules 8–10 · Final', effort: '60–80 min' },
    debrief: [
      {
        id: 'qa306-d1',
        type: 'multi',
        prompt: 'The release note lists five changes. Which belong in your regression scope?',
        options: [
          'Every item in the release note',
          'The flows around each change, such as the full sign-up and transfer journeys',
          'Only the items marked "New"',
          'Nothing: the developers already tested their changes',
        ],
        answer: [0, 1],
        explanation:
          'Each changed item needs testing, and so do the flows that pass through it: a redesigned form or a new payments service can break the journey around it. "Fixed" lines are claims to verify, not facts.',
      },
      {
        id: 'qa306-d2',
        type: 'single',
        prompt: 'Which of these checks is the best candidate for an automated regression test?',
        options: [
          'Judging whether the redesigned form looks good',
          'Sending a negative amount to POST /api/transfers and expecting a 400',
          'Exploring the app for new kinds of problems',
          'Checking the colours of the welcome email',
        ],
        answer: 1,
        explanation:
          'It is repeatable, has one clear expected result, guards a serious bug and runs fast at the API level. Looks and exploration need human judgement.',
      },
      {
        id: 'qa306-d3',
        type: 'single',
        prompt: 'An automated test clicks Send, waits a fixed 2 seconds, then checks for "Transfer complete". It passes some days and fails on others. Why?',
        options: [
          'The test framework is broken',
          'Transfers sometimes take longer than 2 seconds, so the check runs too early',
          'The account ran out of money',
          'Fixed waits always make tests more reliable',
        ],
        answer: 1,
        explanation:
          'A fixed wait races against a response time that varies: a classic flaky test. Wait for the thing itself (the "Transfer complete" text or the response) instead of a number of seconds.',
      },
      {
        id: 'qa306-d4',
        type: 'single',
        prompt: 'Which is the most useful way to report a slow transfer?',
        options: [
          'Transfers feel slow',
          'POST /api/transfers took 4.1 s, 4.0 s and 4.2 s over 3 tries on staging (other calls take about 0.1 s). No loading indicator is shown.',
          'The app is broken',
          'Please make it faster',
        ],
        answer: 1,
        explanation: 'Performance reports need numbers, a comparison, the conditions and the effect on users. "Feels slow" cannot be checked or prioritised.',
      },
      {
        id: 'qa306-d5',
        type: 'multi',
        prompt: 'You find that a password reset link can be used twice. What should you do?',
        options: [
          'Report it privately through the team\'s process',
          'Give it a high severity: anyone with an old email could take over the account',
          'Post it in the company-wide chat so everyone knows',
          'Try it on real customer accounts to see how far it goes',
        ],
        answer: [0, 1],
        explanation: 'Security bugs are reported privately and usually rated high. Prove the problem on test accounts only, and go no further than needed.',
      },
      {
        id: 'qa306-d6',
        type: 'single',
        prompt: 'You found a security hole, money sent twice on a double click, and a form keyboard users cannot complete. What is your release call?',
        options: [
          'Go: every feature works with a mouse',
          'No-go until the serious bugs are fixed and retested',
          'Go, and fix everything in the next release',
          'It is not QA\'s place to give an opinion',
        ],
        answer: 1,
        explanation:
          'QA gives a clear recommendation backed by evidence. Money moving twice and a security hole are release blockers, and keyboard users being unable to send money is a serious accessibility failure.',
      },
    ],
    environment: ENV,
    build: 'SignUp 3.1.0 + BankLite 4.2.0-rc1',
    priority: 'P1',
    bugFlags: ['SU2', 'SU6', 'BL5', 'BL6', 'BL7', 'BL8'],
    snapshot: 'default',
    hints: [],
    requiredModule: 10,
    answerKey: {
      hasBug: true,
      verdict: 'fail',
      bugs: [bug('SU2'), bug('SU6'), bug('BL5'), bug('BL6'), bug('BL7'), bug('BL8')],
      explanation:
        'Six bugs: two release-note claims that are false (the password rule is weaker than stated, and history is still oldest first), a reusable reset link and negative amounts accepted by the API (security), a Review transfer control the keyboard cannot reach (accessibility), and slow transfers with no indicator that send the money twice (performance). The right call is no-go.',
      howToFind: 'Check every release-note claim at its edges, do one journey keyboard-only, watch the Network timings, repeat one-time actions and go around the UI with the API console.',
      lessonLink: '10.3',
    },
  },
]
