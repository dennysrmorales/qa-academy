import type { Module } from '../../types'
import { q } from '../helpers'

export const m2: Module = {
  id: 'm2',
  order: 2,
  title: 'Types of testing',
  summary: 'Functional vs non-functional, smoke to exploratory, and the test pyramid.',
  unlocksText: 'Regression tickets (together with Module 8)',
  unlocksTickets: [],
  lessons: [
    {
      id: '2.1',
      title: 'Functional vs non-functional testing',
      minutes: 6,
      sections: [
        {
          heading: 'What it does vs how well it does it',
          body: `**Functional testing** checks *what* the software does: does the coupon reduce the price? Does an invalid email get rejected? Does the transfer move money? These tests compare behaviour with requirements.

**Non-functional testing** checks *how well* it does it:

- **Performance**: is the order history fast enough with 500 orders?
- **Security**: can I see another user's data?
- **Accessibility**: can I use the form with only a keyboard?
- **Usability**: do people understand the error messages?
- **Reliability**: does it keep working under load or after a restart?`,
        },
        {
          heading: 'Where juniors start',
          body: `As a junior you will spend most of your time on functional testing. That's where most tickets are. But keep non-functional problems in mind: if a page takes 8 seconds to load, or a button can't be reached with the Tab key, that is worth reporting even if the ticket didn't ask about it.`,
        },
      ],
      whyItMatters:
        'Bug report categories in the Lab include Performance, Accessibility and Security/Permissions next to functional ones like Validation and Calculation. Knowing the difference helps you file bugs in the right place.',
      example:
        'A transfer form correctly moves $50 (functional pass) but takes 12 seconds and gives no loading indicator, so users click Send three times (non-functional problem that causes a functional one: three transfers).',
      checks: [
        q('2.1-c1', 'single', 'Which is a non-functional test?', [
          'An invalid email is rejected',
          'A coupon gives 10% off',
          'The orders page loads in under 2 seconds with 500 orders',
          'Deleting a task removes it',
        ], 2, 'Speed is about how well the system works, not what it does.'),
        q('2.1-c2', 'single', '"A logged-out user cannot see the profile page" is mainly a test of...', ['Performance', 'Security', 'Usability', 'Calculation'], 1,
          'Controlling who can see what is a security concern.'),
      ],
      keyTerms: ['functional-testing', 'non-functional-testing'],
    },
    {
      id: '2.2',
      title: 'Smoke, sanity, regression and exploratory testing',
      minutes: 8,
      sections: [
        {
          heading: 'Smoke testing',
          body: `A **smoke test** is a quick check that a new build is worth testing at all: does it start, can I log in, do the main pages load, can I reach checkout? If the smoke test fails, you reject the build instead of spending hours finding twenty bugs caused by one broken deploy.

The name comes from hardware: switch it on and see if smoke comes out.`,
        },
        {
          heading: 'Sanity testing',
          body: `A **sanity test** is a narrow, quick check that a *specific* change or fix is roughly working before you test it properly. "The fix for coupon codes is in: does applying SAVE10 do something sensible?" Teams use the words smoke and sanity loosely; the key idea for both is *quick and shallow before deep*.`,
        },
        {
          heading: 'Regression testing',
          body: `A **regression** is something that used to work and now doesn't. Every change can break something elsewhere, often far from the change itself. **Regression testing** means re-checking existing features after a change.

Teams can't re-test everything by hand each release, so they choose a **regression scope** (Module 8) and automate the most important checks (Module 9).`,
        },
        {
          heading: 'Exploratory testing',
          body: `**Exploratory testing** means learning the product while designing and running tests at the same time, without a fixed script. It is not random clicking. It is guided by a goal (a **charter**: "Explore the cart, looking for calculation errors") and a **time box** (e.g. 20 minutes). Take notes as you go. Exploratory testing finds the bugs nobody thought to write a test case for.`,
        },
      ],
      whyItMatters:
        'Ticket types in the Lab map straight onto these: regression tickets give you release notes, exploratory tickets give you a time box and a charter.',
      example:
        'A release only changed the avatar upload. The regression check of login and logout found that after logging out, the Back button showed the profile page again. The bug was in an area the release notes never mentioned.',
      widget: {
        kind: 'sort',
        id: 'w-test-types',
        title: 'Which test type is this?',
        instructions: 'Put each scenario in the bucket that describes it best.',
        buckets: ['Smoke', 'Sanity', 'Regression', 'Exploratory', 'Performance', 'Security'],
        cards: [
          { text: 'New build arrives. You check the app opens, login works and checkout loads.', bucket: 0, why: 'A quick check that the build is testable at all.' },
          { text: 'The login page is blank on the new build, so you reject it before testing further.', bucket: 0, why: 'A failed smoke test: no point testing deeper.' },
          { text: 'A fix for the coupon bug is in. You quickly try SAVE10 before planning deeper tests.', bucket: 1, why: 'A narrow, quick check of one specific change.' },
          { text: 'The date picker was fixed. You check it opens and picks a date before writing full test cases.', bucket: 1, why: 'Quick sanity check of one fix.' },
          { text: 'After a tax change, you re-check cart totals, checkout and order history.', bucket: 2, why: 'Re-checking existing features after a change.' },
          { text: 'Every release, you re-run the same 30 checks on login, cart and payment.', bucket: 2, why: 'A standing regression suite.' },
          { text: '20 minutes with the charter "find ways to break the cart", taking notes as you go.', bucket: 3, why: 'Time-boxed, charter-guided, unscripted.' },
          { text: 'You try odd things in the transfer form, like pasting text and pressing Back mid-transfer.', bucket: 3, why: 'Learning and testing at the same time.' },
          { text: 'You time how long order history takes to load with 1,000 orders.', bucket: 4, why: 'Speed under load is performance.' },
          { text: 'You check the page stays usable when 200 people check out at once.', bucket: 4, why: 'Behaviour under load.' },
          { text: 'You change /orders/41 to /orders/42 in the URL to see if another user\'s order appears.', bucket: 5, why: 'Checking access control.' },
          { text: 'You try sending a negative amount straight to the transfer API.', bucket: 5, why: 'Checking the server enforces its rules, not just the UI.' },
        ],
      },
      checks: [
        q('2.2-c1', 'single', 'What is regression?', [
          'A new feature',
          'Something that used to work and is now broken',
          'A slow page',
          'A test that has not been run',
        ], 1, 'Regressions are breakages in previously working features.'),
        q('2.2-c2', 'single', 'What makes exploratory testing different from random clicking?', [
          'Nothing',
          'It has a goal (charter), a time box and notes',
          'It is always automated',
          'It only happens in production',
        ], 1, 'A charter and time box keep exploration focused and repeatable.'),
      ],
      keyTerms: ['smoke-test', 'sanity-test', 'regression-testing', 'exploratory-testing'],
    },
    {
      id: '2.3',
      title: 'Unit, integration and end-to-end tests; the test pyramid',
      minutes: 7,
      sections: [
        {
          heading: 'Three levels of tests',
          body: `- **Unit tests** check one small piece of code in isolation, such as "calculateTax(100) returns 8". Developers write them. They're fast: thousands run in seconds.
- **Integration tests** check that parts work together: does the API actually save the profile to the database?
- **End-to-end (E2E) tests** drive the whole system like a user: open the browser, add to cart, check out, check the order appears. They're realistic but slow and fragile.`,
        },
        {
          heading: 'The test pyramid',
          body: `The **test pyramid** is a guideline for balance: **many** unit tests at the bottom, **some** integration tests in the middle, **a few** E2E tests at the top. Plus manual and exploratory testing by humans, for things automation is bad at: judgement, usability, surprises.

If a team has hundreds of slow E2E tests and few unit tests (an "ice-cream cone"), the test suite becomes slow and flaky.`,
        },
        {
          heading: 'Manual vs automated',
          body: `**Automated** tests are code that checks results, so they're perfect for repetitive regression checks. **Manual** testing is a human using the product, which suits new features, exploratory work and anything that needs judgement ("does this error message make sense?"). Junior QA roles are often mostly manual, with growing exposure to reading and writing automation (Module 9).`,
        },
      ],
      whyItMatters:
        'You will hear "is this covered by unit tests?" in every team. Knowing the levels helps you avoid re-testing by hand what is already automated, and focus on what isn\'t.',
      example:
        'BankLite\'s unit tests checked the "amount must be positive" rule in the UI form. No integration test called the API directly, so nobody noticed that the API accepted -$50. A tester using the API console found it in two minutes.',
      checks: [
        q('2.3-c1', 'single', 'Which level should have the most tests in the pyramid?', ['End-to-end', 'Integration', 'Unit', 'Manual'], 2,
          'Unit tests are fast and cheap, so the pyramid has the most of them at its base.'),
        q('2.3-c2', 'single', 'Which is best done manually rather than automated?', [
          'Re-checking login on every build',
          'Judging whether an error message is clear to a new user',
          'Checking tax is 8% for 50 prices',
          'Running the same checkout flow every night',
        ], 1, 'Judgement and usability need a human.'),
      ],
      keyTerms: ['unit-test', 'integration-test', 'e2e-test', 'test-pyramid'],
    },
  ],
  quiz: {
    id: 'quiz-m2',
    passMark: 70,
    questions: [
      q('m2-q1', 'scenario', 'A new build arrives and you check that login and checkout load before deeper testing. What is this called?', [
        'Regression testing', 'Smoke testing', 'Exploratory testing', 'Unit testing',
      ], 1, 'A quick check that the build is worth testing is a smoke test.'),
      q('m2-q2', 'single', 'Which is functional testing?', [
        'Measuring page load time',
        'Checking a coupon reduces the price by the right amount',
        'Checking colour contrast',
        'Trying to see another user\'s data',
      ], 1, 'It checks what the feature does against its rule.'),
      q('m2-q3', 'multi', 'Which are non-functional qualities? (Choose all that apply.)', ['Performance', 'Accessibility', 'Coupon calculation', 'Security'], [0, 1, 3],
        'Coupon calculation is functional behaviour.'),
      q('m2-q4', 'scenario', 'A release changed tax rules. You re-check cart totals, checkout and invoices. This is...', [
        'Smoke testing', 'Regression testing', 'Unit testing', 'Load testing',
      ], 1, 'Re-checking existing features after a change is regression testing.'),
      q('m2-q5', 'order', 'Order the test pyramid from bottom (most tests) to top (fewest).', ['End-to-end', 'Unit', 'Integration'], [1, 2, 0],
        'Unit → Integration → End-to-end.'),
      q('m2-q6', 'single', 'Which test checks that the API really saves data to the database?', ['Unit test', 'Integration test', 'Smoke test', 'Usability test'], 1,
        'Checking that two parts work together is an integration test.'),
      q('m2-q7', 'single', 'Which of these is part of good exploratory testing?', [
        'A charter and a time box',
        'A fixed script followed word for word',
        'Never taking notes',
        'Only testing the happy path',
      ], 0, 'A charter gives direction; a time box keeps it focused.'),
      q('m2-q8', 'scenario', 'A fix arrives for the date picker. Before writing full test cases, you quickly check it opens and picks a date. This is a...', [
        'Sanity test', 'Performance test', 'Regression suite', 'Security test',
      ], 0, 'A narrow, quick check of one change is a sanity test.'),
    ],
  },
}
