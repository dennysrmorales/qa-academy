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
    title: 'Look beneath TaskBoard',
    reporter: 'Ana (QA Lead)',
    description:
      'Checkpoint session in three parts. TaskBoard 1.9.0-rc1 looks fine on screen, but the screen is only the top layer.\n\n**Charter:** explore creating, editing, moving and filtering tasks, and check each action one layer down: the request and response in the **Network** tab, the endpoint itself in the **API console**, and what was saved in the **Database**.\n\nIdeas to try:\n- After each change, compare the screen with the response and with the tasks table.\n- Send the API requests the form would never send.\n- Read the status code of every response, not just the body.\n\n**1. Explore (20 minutes).** Test, and jot down one short note per problem in Session notes, including which layer showed it. You can end the session early.\n\n**2. Debrief.** Questions about HTTP, APIs and SQL, and a first-pass severity for each note.\n\n**3. Write-up (untimed).** Turn each note into a full bug report, with the request, response or query as evidence.',
    timeLimitMin: 20,
    checkpoint: { number: 2, covers: 'Modules 5–7', effort: '50–70 min' },
    debrief: [
      {
        id: 'qa208-d1',
        type: 'multi',
        prompt: 'You drag a task to Done and the board shows it in Done. How can you confirm the change was really saved?',
        options: ['Reload the page and check where the task is', 'Read the response of the PATCH request in the Network tab', 'Query the tasks table for that task\'s status', 'No need: the board already shows it in Done'],
        answer: [0, 1, 2],
        explanation:
          'The board can update before (or without) the server saving anything. A reload, the response to the request, and the database each show what was actually stored. Check at least one layer below the screen.',
      },
      {
        id: 'qa208-d2',
        type: 'single',
        prompt: 'The New task form refuses an empty title. How do you check that the server enforces the rule too?',
        options: [
          'Try the form again with a single space as the title',
          'Send POST /api/tasks with an empty title in the API console and check for a 400 response',
          'Read the form\'s error message carefully',
          'Assume it does: the form already blocks it',
        ],
        answer: 1,
        explanation:
          'Anyone can call the API without the form (another app, a script, a curious user). Send the request the form would never send, and expect the server to refuse it with 400 Bad Request.',
      },
      {
        id: 'qa208-d3',
        type: 'single',
        prompt: 'GET /api/tasks/9999 asks for a task that does not exist. Which status code should the server answer with?',
        options: ['200 OK', '201 Created', '400 Bad Request', '404 Not Found', '500 Internal Server Error'],
        answer: 3,
        explanation:
          '404 Not Found means "there is nothing at this address". 200 would claim success, 400 means the request itself was malformed, and 500 means the server broke. Code that calls the API relies on the status code, not the wording of the body.',
      },
      {
        id: 'qa208-d4',
        type: 'single',
        prompt: 'Which query shows the status stored for task 12?',
        options: ['SELECT status FROM tasks WHERE id = 12;', "UPDATE tasks SET status = 'done' WHERE id = 12;", 'SELECT * FROM tasks ORDER BY id;', 'DELETE FROM tasks WHERE id = 12;'],
        answer: 0,
        explanation:
          'SELECT ... WHERE reads exactly the row you need. ORDER BY without a WHERE shows every task, and UPDATE or DELETE change the data: a tester checks what was saved, and never changes it to investigate.',
      },
      {
        id: 'qa208-d5',
        type: 'multi',
        prompt: 'You set a due date of the 15th and the card shows the 15th. Where else should you check the date?',
        options: ['The dueDate in the API response', 'The due_date column in the tasks table', 'The card again after editing and saving without changes', 'Nowhere: the card is what the customer sees'],
        answer: [0, 1, 2],
        explanation:
          'Dates are a classic place for layer mismatches (time zones, formats). The response and the stored value show what the server really saved, and saving again without changes shows whether the value drifts.',
      },
    ],
    environment: ENV,
    build: 'TaskBoard 1.9.0-rc1',
    priority: 'P2',
    bugFlags: ['TB1', 'TB2', 'TB5', 'TB7', 'TB8'],
    snapshot: 'taskboard-explore',
    hints: [
      'Give a new task a specific due date, then compare the card, the API response and the tasks.due_date column.',
      'Move a task to Done, then reload. Does the PATCH response agree with what you see?',
      'In the API console, try POST /api/tasks with an empty title, and GET a task id that does not exist.',
    ],
    requiredModule: 7,
    answerKey: {
      hasBug: true,
      verdict: 'fail',
      bugs: [bug('TB1'), bug('TB2'), bug('TB5'), bug('TB7'), bug('TB8')],
      explanation:
        'Five bugs were planted, each hiding below the screen: due dates saved a day early (visible in the response and the database), tasks due today counted as overdue (the API filter), moves to Done not saved (the PATCH never writes), an empty title accepted by the API, and 200 instead of 404 for a missing task.',
      howToFind: 'For every action, look one layer down: the Network response, the API console and the tasks table. Send the requests the form never sends, and read every status code.',
      lessonLink: '7.4',
    },
  },
]
