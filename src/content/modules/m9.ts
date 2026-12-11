import type { Module } from '../../types'
import { q } from '../helpers'

export const m9: Module = {
  id: 'm9',
  order: 9,
  title: 'Intro to test automation',
  summary: 'What to automate, how to read a Playwright or Cypress test, and why tests become flaky.',
  unlocksText: "The 'Automation Reader' badge (pass with 90%+)",
  unlocksTickets: [],
  lessons: [
    {
      id: '9.1',
      title: 'What is worth automating',
      minutes: 6,
      sections: [
        {
          heading: 'Good candidates',
          body: `Automate checks that are:

- **Repeated often**: regression checks on every build.
- **Stable**: the feature doesn't change every week.
- **Important**: login, checkout, money movement.
- **Tedious or precise**: 50 tax calculations, every boundary value.`,
        },
        {
          heading: 'Poor candidates',
          body: `Keep these manual:

- **New, changing features**: the test would need rewriting constantly.
- **One-off checks**.
- **Judgement**: "Is this message clear?", "Does the layout look right?"
- **Exploration**: finding the bugs nobody thought of.

Automation doesn't replace testers. It frees them from repetition so they can explore.`,
        },
      ],
      whyItMatters: 'In interviews you\'ll be asked "what would you automate first?". The answer: stable, important, repetitive checks.',
      example: 'A team automates "log in, add a mug, apply SAVE10, check the discount is $2.00". It runs on every build, so the coupon bug can never silently come back.',
      checks: [
        q('9.1-c1', 'single', 'Which is the best first candidate for automation?', ['A feature still being designed', 'Login on every build', 'Judging a new logo', 'A one-time data fix'], 1,
          'Stable, important and repeated.'),
        q('9.1-c2', 'single', 'Which is best left manual?', ['Checking 40 boundary values', 'Re-running checkout nightly', 'Deciding if an error message is understandable', 'Login smoke test'], 2,
          'Needs human judgement.'),
      ],
      keyTerms: ['test-automation'],
    },
    {
      id: '9.2',
      title: 'Reading a test: selectors and assertions',
      minutes: 8,
      sections: [
        {
          heading: 'A Playwright test',
          body: `You don't need to write automation yet, but you should be able to **read** it:

\`\`\`ts
test('SAVE10 takes 10% off', async ({ page }) => {
  await page.goto('/cart')                                    // 1. open the cart
  await page.getByLabel('Coupon code').fill('SAVE10')         // 2. type the code
  await page.getByRole('button', { name: 'Apply' }).click()  // 3. click Apply
  await expect(page.getByTestId('discount')).toHaveText('-$2.00') // 4. check
})
\`\`\``,
        },
        {
          heading: 'Selectors and assertions',
          body: `- A **selector** finds an element: \`getByLabel('Coupon code')\`, \`getByRole('button', { name: 'Apply' })\`, \`getByTestId('discount')\`. Selectors based on what users see (labels, roles) are more robust than ones based on page structure (\`div > div:nth-child(3)\`).
- An **assertion** checks a result: \`expect(...).toHaveText('-$2.00')\`. A test without an assertion checks nothing!

Cypress looks similar: \`cy.get('[data-testid=discount]').should('have.text', '-$2.00')\`.`,
        },
      ],
      whyItMatters: 'Reading tests lets you check what is already automated and spot tests that don\'t actually verify anything.',
      example: 'A test clicks "Send" in BankLite and then only checks that the page shows "Sent!". It never checks the balance. That\'s why BL3 (balance not saved) passed CI.',
      widget: {
        kind: 'match',
        id: 'w-test-reader',
        title: 'What does each line do?',
        instructions: 'Match each line of the Playwright test to what it does.',
        pairs: [
          { left: "await page.goto('/cart')", right: 'Opens the cart page' },
          { left: "page.getByLabel('Coupon code').fill('SAVE10')", right: 'Finds the coupon field by its label and types SAVE10' },
          { left: "page.getByRole('button', { name: 'Apply' }).click()", right: 'Clicks the Apply button' },
          { left: "expect(page.getByTestId('discount')).toHaveText('-$2.00')", right: 'Checks the discount shows -$2.00 (the assertion)' },
        ],
        explanation: 'goto navigates, getBy… are selectors, fill and click are actions, and expect is the assertion.',
      },
      checks: [
        q('9.2-c1', 'single', 'Which line is the assertion?', ["page.goto('/cart')", "getByLabel('Coupon code')", "expect(total).toHaveText('$18.00')", 'click()'], 2,
          'expect(...) checks a result.'),
        q('9.2-c2', 'single', 'Which selector is most robust?', ["getByRole('button', { name: 'Apply' })", 'div > div:nth-child(3) > button', '#btn-42', '//html/body/div[2]/span'], 0,
          'Based on what users see, not page structure.'),
      ],
      keyTerms: ['selector', 'assertion'],
    },
    {
      id: '9.3',
      title: 'Flaky tests and why they happen',
      minutes: 7,
      sections: [
        {
          heading: 'What flaky means',
          body: `A **flaky test** sometimes passes and sometimes fails with no code change. Flaky tests are dangerous: people start ignoring red builds, and real failures slip through.`,
        },
        {
          heading: 'Common causes',
          body: `- **Timing**: the test checks before the page has finished loading. Fixed sleeps (\`wait 2 seconds\`) make it worse. Use waits that check for a condition.
- **Shared test data**: two tests use the same account at the same time.
- **Order dependence**: test B only passes if test A ran first.
- **Dates and time zones**: "due today" means different things at 11pm in another time zone.
- **External services**: a real email or payment provider is slow or down.`,
        },
      ],
      whyItMatters: 'When a test fails 1 run in 5, QA engineers are often asked to investigate. Knowing the usual causes speeds that up.',
      example: 'A test for TaskBoard\'s overdue filter passes in the morning and fails after 7pm. The cause: the CI server runs in UTC, so "today" changes earlier than in the team\'s time zone.',
      widget: {
        kind: 'pick',
        id: 'w-flaky',
        title: 'Spot why this test is flaky',
        instructions: 'This test fails about 1 run in 5 in CI. Select every line that could cause flakiness.',
        context:
          "1  await page.goto('/transfer')\n2  await page.fill('#amount', '50')\n3  await page.click('text=Send')\n4  await page.waitForTimeout(1000)\n5  const balance = await page.textContent('.balance')\n6  expect(balance).toBe('$1,200.00')",
        options: [
          { text: "Line 4: waitForTimeout(1000), a fixed 1-second sleep", correct: true, why: 'If the API takes longer than 1 second, line 5 reads the old balance. Wait for the success message instead.' },
          { text: "Line 6: expects an exact balance from shared test data", correct: true, why: 'If another test changed this account\'s balance, the expected value is wrong. Use data set up by this test.' },
          { text: "Line 1: page.goto('/transfer')", correct: false, why: 'Navigating is fine. Playwright waits for the page to load.' },
          { text: "Line 3: clicking the Send button by its text", correct: false, why: 'A text-based selector is fine here.' },
        ],
      },
      checks: [
        q('9.3-c1', 'single', 'A test passes on your machine but fails 1 in 5 runs in CI. Most likely cause?', ['A typo in the test name', 'A timing or test-data problem', 'The test is correct', 'CI is broken forever'], 1,
          'Intermittent = timing, shared data, order or environment.'),
        q('9.3-c2', 'single', 'Why are fixed sleeps a problem?', ['They are too short or too long depending on load', 'They are illegal', 'They use too much memory', 'They never wait'], 0,
          'Wait for a condition instead.'),
      ],
      keyTerms: ['flaky-test'],
    },
  ],
  quiz: {
    id: 'quiz-m9',
    passMark: 70,
    questions: [
      q('m9-q1', 'scenario', 'A test passes on your machine but fails 1 in 5 runs in CI. What is the most likely cause?', [
        'The assertion is spelled wrong',
        'Timing, shared test data, or test order',
        'The feature is perfect',
        'The CI server is out of disk',
      ], 1, 'Intermittent failures point to timing, data or order dependencies.'),
      q('m9-q2', 'single', 'What does expect(x).toBe(y) do?', ['Navigates', 'Asserts that x equals y', 'Clicks', 'Waits'], 1, 'It\'s an assertion.'),
      q('m9-q3', 'single', 'Which is the best candidate for automation?', ['A feature that changes weekly', 'A stable, important flow run every build', 'A one-off check', 'Judging colours'], 1,
        'Stable, important, repeated.'),
      q('m9-q4', 'single', "What is getByLabel('Email')?", ['An assertion', 'A selector', 'A database query', 'A status code'], 1, 'It finds an element.'),
      q('m9-q5', 'multi', 'Which make tests flaky? (Choose all that apply.)', ['Fixed sleeps', 'Shared test accounts', 'Depending on another test running first', 'Clear assertions'], [0, 1, 2],
        'Clear assertions are good.'),
      q('m9-q6', 'single', 'A test clicks Send and checks only for "Sent!". What is the risk?', [
        'None',
        'It won\'t catch bugs where the balance doesn\'t change',
        'It is too slow',
        'It is flaky',
      ], 1, 'Weak assertions let data bugs through.'),
      q('m9-q7', 'single', 'Why do teams prefer role- or label-based selectors?', ['They\'re shorter', 'They match what users see and break less when layout changes', 'They\'re required', 'They\'re faster to run'], 1,
        'Robust to structural changes.'),
      q('m9-q8', 'single', 'What happens to a team that ignores flaky tests?', ['Nothing', 'They start ignoring red builds and miss real failures', 'Tests get faster', 'Bugs disappear'], 1,
        'Flaky tests erode trust in the whole suite.'),
    ],
  },
}
