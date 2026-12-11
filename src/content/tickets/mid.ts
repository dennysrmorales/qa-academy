import type { Ticket } from '../../types'
import { SESSION_TOKENS } from '../../lab/db/seed'
import { bug } from './bugKeys'

const ENV = 'Staging · Chrome 131 · macOS'

export const MID_TICKETS: Ticket[] = [
  {
    id: 'QA-201',
    appIds: ['banklite'],
    type: 'feature',
    tier: 'mid',
    title: 'Transfers between accounts',
    reporter: 'Lee (Product)',
    description:
      'As a BankLite customer, I want to send money to any account number, so that I can pay people and move money between my own accounts.\n\nLog in as **ben@banklite.test** / **Password1**. Test the acceptance criteria and mark each one.',
    acceptanceCriteria: [
      'You can send money from one of your accounts to any account number, with an optional memo.',
      'After sending, your balance goes down by the amount and the transfer is at the top of the account history.',
      'You can send any amount up to and including your full balance.',
      'Sending more than your balance shows "Insufficient funds" and nothing is sent.',
      'Amounts of zero or less are blocked by the form.',
    ],
    environment: ENV,
    build: 'BankLite 4.1.2',
    priority: 'P1',
    bugFlags: ['BL1'],
    snapshot: 'default',
    hints: [
      'Criterion 3 has a boundary in it. What is the largest amount you should be able to send?',
      'Everyday Checking holds exactly $1,250.00.',
      'Try one cent less than the full balance too, to show exactly where the boundary is.',
    ],
    requiredModule: 3,
    answerKey: {
      hasBug: true,
      verdict: 'fail',
      bugs: [bug('BL1')],
      criteria: ['pass', 'pass', 'fail', 'pass', 'pass'],
      explanation: 'Criterion 3 fails: sending exactly the full balance is rejected with "Insufficient funds". Everything else works.',
      howToFind: '"Up to and including" is a boundary. Test exactly at it.',
      lessonLink: '3.2',
    },
  },
  {
    id: 'QA-202',
    appIds: ['banklite'],
    type: 'api',
    tier: 'mid',
    title: 'Error codes on the transfer endpoint',
    reporter: 'Kai (Mobile team)',
    description: `The mobile team says the app sometimes shows "Something went wrong, try again later" when users make a typo in a transfer, instead of a helpful message. They think our API is answering with the wrong status codes.

Test **POST /api/transfers** directly in the API console. No UI is needed.

**API docs (excerpt)**
\`\`\`
POST https://staging.banklite.test/api/transfers
Authorization: Bearer ${SESSION_TOKENS.bank}      (Ben's test session)

{ "fromAccountId": 1, "toAccountNumber": "4402-2001", "amount": 25.00, "memo": "Lunch" }

201  transfer created
400  a field is missing or invalid, or the transfer breaks a rule
403  the source account is not yours
404  the recipient account does not exist
\`\`\``,
    environment: 'Staging API',
    build: 'BankLite API 4.1.2',
    priority: 'P2',
    bugFlags: ['BL2'],
    snapshot: 'default',
    hints: [
      'Start with a valid request so you know the endpoint works, then break one field at a time.',
      'Remove "amount" entirely. Then try "amount": "abc".',
      'Attach the failing request from the Network panel as evidence.',
    ],
    requiredModule: 6,
    answerKey: {
      hasBug: true,
      verdict: 'fail',
      bugs: [bug('BL2')],
      explanation: 'Missing or non-numeric fields make the API answer 500 Internal Server Error instead of 400. Business-rule errors (insufficient funds, unknown recipient) are correct.',
      howToFind: 'Negative API testing: remove each required field and send wrong types, checking the status family every time.',
      lessonLink: '6.2',
    },
  },
  {
    id: 'QA-203',
    appIds: ['signup'],
    type: 'db',
    tier: 'mid',
    title: 'Profile edits are saved',
    reporter: 'Lee (Product)',
    description:
      'We\'re about to build "use my profile address at checkout" on top of the profile data, so we need to be sure profile edits are really stored.\n\nLog in as **dev@signup.test** / **Password1**, edit the profile in the UI, and confirm in the database that the users row changes. Pass, or a bug report with evidence.',
    environment: ENV,
    build: 'SignUp 3.0.4',
    priority: 'P2',
    bugFlags: ['SU5'],
    snapshot: 'default',
    hints: [
      'Before editing, run SELECT full_name, phone, city FROM users WHERE email = \'dev@signup.test\'.',
      'After saving, run the same query. Then reload the profile page.',
      'Attach your SQL result as evidence.',
    ],
    requiredModule: 7,
    answerKey: {
      hasBug: true,
      verdict: 'fail',
      bugs: [bug('SU5')],
      explanation: 'The UI says "Saved" and the API returns 200 with the new values, but the users row never changes. Reloading shows the old values.',
      howToFind: 'Compare the three layers: UI message, API response and the database row.',
      lessonLink: '7.4',
    },
  },
  {
    id: 'QA-204',
    appIds: ['shoplite'],
    type: 'customer',
    tier: 'mid',
    title: '"I got free shipping on a $60 order"',
    reporter: 'Support: Priya (customer)',
    description:
      'Forwarded from support:\n\n> "Not complaining! But I think your site gave me free shipping on a $60 order? I thought free shipping started at $100. Just letting you know." (Priya)\n\nInvestigate.',
    environment: ENV,
    build: 'ShopLite 2.3.1',
    priority: 'P2',
    bugFlags: ['SL3'],
    snapshot: 'default',
    hints: [
      'What does the cart say about free shipping?',
      'Build carts of about $40, $60 and $100+ and compare the shipping line.',
      'Ceramic Mug is $20.00, so three of them is exactly $60.',
    ],
    requiredModule: 4,
    answerKey: {
      hasBug: true,
      verdict: 'fail',
      bugs: [bug('SL3')],
      explanation: 'Reproduced: shipping becomes free from $50, although the shop advertises free shipping from $100.',
      howToFind: 'Find the rule (the cart banner) and test around both thresholds.',
      lessonLink: '3.2',
    },
  },
  {
    id: 'QA-205',
    appIds: ['banklite'],
    type: 'verify',
    tier: 'mid',
    title: 'Fixed? Transfer to own account',
    reporter: 'Sam (Developer)',
    description:
      'Original bug: "BankLite lets you send money from an account to that same account, creating two pointless transactions." Sam says the API now rejects this in 4.1.3. Please verify.',
    stepsToReproduce: [
      'Log in as ben@banklite.test / Password1.',
      'Start a transfer from Everyday Checking (4402-1001).',
      'Enter 4402-1001 as the recipient and $10.00 as the amount.',
      'Send it.',
    ],
    expected: 'The transfer is refused with "You cannot send money to the same account" and nothing changes.',
    environment: ENV,
    build: 'BankLite 4.1.3',
    priority: 'P3',
    bugFlags: ['BL4'],
    snapshot: 'default',
    hints: [
      'Follow the steps exactly. What does the confirmation screen say?',
      'Look at the account history: are there new rows?',
      'POST /api/transfers in the Network panel shows the status the API returned.',
    ],
    requiredModule: 6,
    answerKey: {
      hasBug: true,
      verdict: 'fail',
      bugs: [bug('BL4')],
      explanation: 'Not fixed: the API still accepts a transfer to the same account and records two transactions.',
      howToFind: 'Follow the original steps exactly and check the result in history and the Network panel.',
      lessonLink: '6.4',
    },
  },
  {
    id: 'QA-206',
    appIds: ['shoplite'],
    type: 'regression',
    tier: 'mid',
    title: 'Release 2.4: order history pagination',
    reporter: 'Ana (QA Lead)',
    description:
      'ShopLite 2.4 is on staging and goes to production tomorrow. Run a regression pass: the changed areas plus the core flows (search, cart, checkout, order history).',
    releaseNote:
      'ShopLite 2.4\n• New: order history is now split into pages of 5 orders, newest first.\n• Fixed: product images load faster on slow connections.\n• Internal: updated the checkout form library.',
    environment: ENV,
    build: 'ShopLite 2.4.0',
    priority: 'P1',
    bugFlags: ['SL6'],
    snapshot: 'default',
    hints: [
      'Checkout changed internally, so place a real order (test card 4242 4242 4242 4242).',
      'Then find that order in Order history.',
      'Compare the order count in the header with the orders you can actually see.',
    ],
    requiredModule: 8,
    answerKey: {
      hasBug: true,
      verdict: 'fail',
      bugs: [bug('SL6')],
      explanation: 'The new pagination skips the newest order: page 1 starts at the second-newest order, so a just-placed order is invisible.',
      howToFind: 'Create fresh data (place an order) and look for it, instead of only browsing existing data.',
      lessonLink: '8.3',
    },
  },
  {
    id: 'QA-207',
    appIds: ['taskboard'],
    type: 'customer',
    tier: 'mid',
    title: '"Old finished tasks disappeared"',
    reporter: 'Support: Chloe (customer)',
    description:
      'Forwarded from support:\n\n> "Where did my finished tasks go?? I had \'File tax return\' in Done and now it\'s gone. I need it for my records!" (Chloe, chloe@taskboard.test)\n\nInvestigate and close with the right outcome.',
    environment: ENV,
    build: 'TaskBoard 1.8.0',
    priority: 'P3',
    bugFlags: [],
    snapshot: 'taskboard-archive',
    hints: [
      'Before calling something a bug, read the product\'s own help pages.',
      'Look for "File tax return" in the tasks table. What is its done_at date?',
      'If the behaviour is intended and documented, it is not a bug.',
    ],
    requiredModule: 4,
    answerKey: {
      hasBug: false,
      verdict: 'works_as_designed',
      bugs: [],
      explanation: 'TaskBoard archives Done tasks 30 days after completion, as its Help page says. "File tax return" was finished 33 days ago and is in the Archive. Works as designed.',
      howToFind: 'Check the help page and the Archive view, and confirm in the database that nothing was deleted.',
      lessonLink: '4.4',
    },
  },
  {
    id: 'QA-208',
    appIds: ['taskboard'],
    type: 'exploratory',
    tier: 'mid',
    title: 'Explore TaskBoard',
    reporter: 'Ana (QA Lead)',
    description:
      'Exploratory session, 15 minutes.\n\n**Charter:** explore creating, editing, moving and filtering tasks in TaskBoard. File one report per problem you find.',
    timeLimitMin: 15,
    environment: ENV,
    build: 'TaskBoard 1.9.0-rc1',
    priority: 'P2',
    bugFlags: ['TB1', 'TB2', 'TB4', 'TB5', 'TB6'],
    snapshot: 'taskboard-explore',
    hints: [
      'Give a new task a specific due date. Does the card show the same date?',
      'Which tasks does the Overdue filter show? Check their dates against today.',
      'Try Cancel in the edit dialog, and refresh after moving a task to Done.',
    ],
    requiredModule: 4,
    answerKey: {
      hasBug: true,
      verdict: 'fail',
      bugs: [bug('TB1'), bug('TB2'), bug('TB4'), bug('TB5'), bug('TB6')],
      explanation: 'Five bugs were planted: due dates saved a day early, tasks due today counted as overdue, long titles breaking cards, moves to Done not saved, and Cancel saving edits.',
      howToFind: 'Check every action twice: on screen and after a reload. Test edges such as today\'s date and very long titles.',
      lessonLink: '2.2',
    },
  },
]
