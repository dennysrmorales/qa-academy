import type { Module } from '../../types'
import { q } from '../helpers'

export const m1: Module = {
  id: 'm1',
  order: 1,
  title: 'What QA does',
  summary: 'The QA role, how software gets made, Agile teams, and the environments you will test in.',
  unlocksText: 'Junior "verify a fix" tickets',
  unlocksTickets: ['QA-102', 'QA-103', 'QA-105', 'QA-107'],
  lessons: [
    {
      id: '1.1',
      title: 'The QA role and the quality mindset',
      minutes: 6,
      sections: [
        {
          heading: 'QA is more than testing',
          body: `**Testing** means checking software and comparing what it does with what it *should* do. **Quality assurance (QA)** is the bigger job: helping the team ship software that works for its users. Testing is the main tool, but QA engineers also ask questions early, point out unclear requirements, and help decide when something is ready to ship.

You do not need to write the code to be good at QA. You need to understand what the software is *for*, notice when it doesn't do that, and explain clearly what you saw.`,
        },
        {
          heading: 'What a QA engineer does all day',
          body: `A typical day mixes several kinds of work:

- **Reading tickets**: user stories for new features, and bugs that developers say are fixed.
- **Testing**: following steps, trying unusual inputs, checking data and network calls.
- **Writing bug reports** that a developer can act on without asking you anything.
- **Verifying fixes** and closing or reopening bugs.
- **Talking**: stand-ups, asking a product manager what a rule really means, pairing with a developer.`,
        },
        {
          heading: 'The quality mindset',
          body: `Good testers share a few habits:

- **Curiosity.** "What happens if I...?" is your favourite question.
- **Healthy doubt.** "Dev says it's fixed" is a claim to check, not a fact.
- **Thinking like a user.** Real people double-click, use the Back button and type their email with a space at the end.
- **Accuracy.** You report exactly what happened, including when nothing is wrong. Raising a false alarm wastes the team's time just like missing a bug does.`,
        },
      ],
      whyItMatters:
        'Interviewers for junior QA roles care less about tools and more about mindset: do you question claims, think about users, and communicate precisely? Everything else in this course builds on that.',
      example:
        'A developer marks "Coupon applied twice" as fixed. A tester who just clicks Apply and sees a discount would close it. A tester with the quality mindset works out the expected discount first (10% of $20.00 = $2.00), sees $4.00, and reopens the bug with the numbers.',
      checks: [
        q('1.1-c1', 'single', 'Which statement best describes the difference between QA and testing?', [
          'They are exactly the same thing',
          'Testing is one activity within QA, which is about the overall quality of what ships',
          'QA is done by developers, testing by testers',
          'Testing happens before QA',
        ], 1, 'QA covers the whole effort to ship quality software. Testing is its most visible activity.'),
        q('1.1-c2', 'single', 'A developer says a bug is fixed. What should a tester do?', [
          'Close the ticket: the developer knows the code best',
          'Check the fix by following the steps and comparing against the expected result',
          'Ask another developer to check',
          'Wait for a customer to complain',
        ], 1, '"Fixed" is a claim to verify. Re-run the steps and compare against the expected result.'),
      ],
      keyTerms: ['qa', 'testing'],
    },
    {
      id: '1.2',
      title: 'The software development life cycle (SDLC)',
      minutes: 7,
      sections: [
        {
          heading: 'How software gets made',
          body: `The **software development life cycle (SDLC)** is the series of stages every feature passes through:

1. **Plan**: decide what to build and why (requirements).
2. **Design**: decide how it will look and work.
3. **Build**: developers write the code.
4. **Test**: check that it works and meets the requirements.
5. **Release**: ship it to users.
6. **Maintain**: fix bugs, watch how it is used, improve it.

Then it starts again with the next feature.`,
        },
        {
          heading: 'Where testing fits (hint: everywhere)',
          body: `Testing is a stage, but QA work starts much earlier. Reviewing a **requirement** before any code exists can catch a problem for the cost of a conversation. The same problem found in production can cost an emergency fix, unhappy customers and lost money.

This idea is often called **shift left**: move testing activities earlier (to the left on the timeline). As a junior you will mostly test built features, but asking "how would I test this?" in planning meetings is one of the quickest ways to add value.`,
        },
        {
          heading: 'The cost of a late bug',
          body: `A rough rule many teams use: the later a bug is found, the more it costs to fix.

| Found during | Typical cost |
|---|---|
| Requirements review | A conversation |
| Development | A few minutes of a developer's time |
| QA on staging | A bug report, a fix and a re-test |
| Production | Support tickets, a hotfix, lost trust |`,
        },
      ],
      whyItMatters:
        'You will be asked where QA fits in your team\'s process. Knowing the SDLC lets you join planning conversations and explain why early testing saves money.',
      example:
        'While reading a story for a password reset, a tester asks: "How long should the reset link stay valid, and can it be used twice?" Nobody had decided. Answering that in planning took five minutes. Finding a reusable reset link in production would have been a security incident.',
      widget: {
        kind: 'order',
        id: 'w-sdlc',
        title: 'Put the SDLC in order',
        instructions: 'Drag the stages (or use the arrow buttons) into the order a feature goes through them.',
        items: ['Plan', 'Design', 'Build', 'Test', 'Release', 'Maintain'],
        explanation: 'Plan → Design → Build → Test → Release → Maintain. In practice the stages overlap, and QA thinking belongs in all of them.',
      },
      checks: [
        q('1.2-c1', 'single', 'When is it cheapest to find a problem?', ['In production', 'During QA on staging', 'While reviewing requirements', 'After release, from user feedback'], 2,
          'A problem caught while the requirement is still being written costs a conversation to fix.'),
        q('1.2-c2', 'single', 'What does "shift left" mean?', [
          'Moving the QA team to another office',
          'Starting testing activities earlier in the life cycle',
          'Testing only after release',
          'Writing tests from right to left',
        ], 1, 'On a left-to-right timeline, earlier means further left.'),
      ],
      keyTerms: ['sdlc', 'requirement'],
    },
    {
      id: '1.3',
      title: 'Agile and Scrum: sprints, stand-ups, stories',
      minutes: 8,
      sections: [
        {
          heading: 'Agile in one paragraph',
          body: `Most teams you'll join work in an **Agile** way: build in small pieces, show them early, adjust based on feedback. Instead of a year-long plan, the team delivers working software every few weeks. **Scrum** is the most common Agile framework.`,
        },
        {
          heading: 'How a Scrum team works',
          body: `- **Sprint**: a fixed period, usually 2 weeks. The team commits to a set of work and aims to finish it, tested, by the end.
- **Backlog**: the ordered to-do list of stories and bugs.
- **Sprint planning**: the team picks what fits in the sprint. Ask testing questions here!
- **Daily stand-up**: 15 minutes. What I did, what I'll do, what's blocking me. ("Blocked: the staging build is broken" is a typical QA update.)
- **Review and retrospective**: show the work, then discuss how to work better.`,
        },
        {
          heading: 'User stories and acceptance criteria',
          body: `A **user story** describes a feature from the user's point of view:

> As a **shopper**, I want **to apply a coupon code**, so that **I pay less**.

The story is deliberately short. The detail lives in **acceptance criteria (AC)**, which are specific and *testable* conditions:

- A valid code reduces the subtotal by the coupon's percentage.
- An invalid code shows "That coupon code is not valid".
- Only one coupon can be used per order.

Acceptance criteria are your starting test plan. If one is vague ("the coupon should work well"), ask for it to be made testable *before* development starts.`,
        },
      ],
      whyItMatters:
        'Feature tickets in the Lab give you a story and acceptance criteria, exactly as a real team would. Turning AC into tests is a core junior QA skill.',
      example:
        '"User can reset password via email" is a story, not a test. Testable AC turns it into checks: "The reset email arrives within 1 minute", "The link expires after 1 hour", "The link works only once", "The new password must follow the password rules".',
      widget: {
        kind: 'match',
        id: 'w-ac-match',
        title: 'Match the acceptance criterion to its story',
        instructions: 'For each acceptance criterion, choose the user story it belongs to.',
        pairs: [
          { left: 'A code entered in lower case still works', right: 'Apply a coupon at checkout' },
          { left: 'The link expires after 1 hour', right: 'Reset my password by email' },
          { left: 'Tasks due before today show a red "Overdue" label', right: 'See which tasks are late' },
          { left: 'Sending more than the balance shows "Insufficient funds"', right: 'Send money to another account' },
        ],
        explanation: 'Each criterion is a specific, testable detail of one story. Good AC says exactly what "done" means.',
      },
      checks: [
        q('1.3-c1', 'single', 'Which of these is a testable acceptance criterion?', [
          'The checkout should be fast',
          'Users should like the new design',
          'An invalid coupon shows the message "That coupon code is not valid"',
          'Coupons should work properly',
        ], 2, 'It describes an exact input and an exact, checkable result.'),
        q('1.3-c2', 'single', 'What is a sprint?', [
          'A race between testers',
          'A fixed period (often 2 weeks) in which the team builds and tests an agreed set of work',
          'An urgent bug fix',
          'The daily meeting',
        ], 1, 'Sprints are short, fixed time boxes in Scrum.'),
      ],
      keyTerms: ['agile', 'scrum', 'sprint', 'standup', 'user-story', 'acceptance-criteria'],
    },
    {
      id: '1.4',
      title: 'Environments and builds',
      minutes: 6,
      sections: [
        {
          heading: 'Dev, staging, production',
          body: `Software runs in several separate copies called **environments**:

- **Dev (development)**: where developers try their changes. Often unstable.
- **Staging (or QA/test)**: set up like production, with test data. **This is where you test.**
- **Production ("prod")**: the live system real users use, with real data and real money.

Each environment has its own servers and its own database. Creating a test order on staging never charges a real card. Doing the same in production would.`,
        },
        {
          heading: 'Builds and build numbers',
          body: `A **build** is one specific version of the software, produced from the code at a moment in time and usually numbered, e.g. **2.3.1**. When a developer says "fixed in 2.3.1", you must check that staging is actually running 2.3.1 before you test. Testing an old build is one of the most common junior mistakes.

Always write the environment and build in your bug reports: *"ShopLite, staging, build 2.3.1"*.`,
        },
        {
          heading: 'Test data',
          body: `Staging uses **test data**: fake users like \`anna@shoplite.test\`, fake card numbers like \`4242 4242 4242 4242\`, and accounts you can reset. Never use real customer data for testing, and never test destructive actions in production.`,
        },
      ],
      whyItMatters:
        'Every Lab ticket lists an environment and build, just like a real tracker. Bug reports without them often bounce back with "which build was this on?".',
      example:
        'A tester reopens a "fixed" bug, but the developer replies that staging is still on 2.3.0 and the fix is in 2.3.1. The re-test was wasted. Checking the build number shown in the app\'s footer first would have saved a day.',
      checks: [
        q('1.4-c1', 'single', 'Where should QA normally test a new build?', ['Production', 'Staging', 'The developer\'s laptop', 'Any of them'], 1,
          'Staging is set up like production but uses test data, so testing is safe.'),
        q('1.4-c2', 'single', 'Why does the build number matter in a bug report?', [
          'It doesn\'t matter',
          'It tells the developer exactly which version of the code showed the bug',
          'It is required by law',
          'It shows how long you tested',
        ], 1, 'Bugs are fixed in specific builds. Without the number, no one knows whether your result is current.'),
      ],
      keyTerms: ['environment', 'staging', 'production', 'build'],
    },
  ],
  quiz: {
    id: 'quiz-m1',
    passMark: 70,
    questions: [
      q('m1-q1', 'scenario', 'A story says "User can reset password via email". Which is a valid acceptance criterion?', [
        'Password reset should be user-friendly',
        'The reset link in the email expires after 1 hour and can be used only once',
        'Developers should test the reset feature',
        'The email should look nice',
      ], 1, 'It is specific and testable: you can check expiry and single use.'),
      q('m1-q2', 'single', 'Which environment do real customers use?', ['Dev', 'Staging', 'Production', 'Test'], 2, 'Production is the live system.'),
      q('m1-q3', 'order', 'Put these SDLC stages in order.', ['Test', 'Plan', 'Release', 'Build', 'Design'], [1, 4, 3, 0, 2],
        'Plan → Design → Build → Test → Release.'),
      q('m1-q4', 'multi', 'Which of these are part of a QA engineer\'s normal work? (Choose all that apply.)', [
        'Verifying bug fixes',
        'Asking questions about unclear requirements',
        'Writing clear bug reports',
        'Approving the company budget',
      ], [0, 1, 2], 'Budgets are not QA work. The other three are daily tasks.'),
      q('m1-q5', 'scenario', 'At stand-up, you cannot test because staging is down. What do you say?', [
        'Nothing; it is not your problem',
        '"I\'m blocked: staging is down, so I can\'t test the coupon story. Who can look at it?"',
        '"Everything is fine"',
        'You test in production instead',
      ], 1, 'Stand-up is the place to raise blockers clearly so someone can help.'),
      q('m1-q6', 'single', 'A developer says "fixed in 2.3.1". Staging shows build 2.3.0. What should you do first?', [
        'Test anyway and close the bug if it looks fine',
        'Reopen the bug',
        'Wait for (or ask for) 2.3.1 to be deployed to staging, then test',
        'Test in production',
      ], 2, 'Testing the wrong build gives a meaningless result.'),
      q('m1-q7', 'single', 'Which best describes "shift left"?', [
        'Testing earlier in the process, such as reviewing requirements',
        'Testing only on the left side of the screen',
        'Moving bugs to the next sprint',
        'Skipping testing to release faster',
      ], 0, 'Earlier QA involvement catches problems when they are cheapest to fix.'),
      q('m1-q8', 'single', 'What is the main job of acceptance criteria?', [
        'To describe the code structure',
        'To define, in testable terms, when a story is done',
        'To list the developers on the team',
        'To estimate how long the work takes',
      ], 1, 'Acceptance criteria are the testable definition of done for a story.'),
    ],
  },
}
