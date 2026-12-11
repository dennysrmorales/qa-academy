import type { Module } from '../../types'
import { q } from '../helpers'

export const m8: Module = {
  id: 'm8',
  order: 8,
  title: 'Version control, CI/CD and releases',
  summary: 'Git and pull requests, CI pipelines and build numbers, release notes and regression scope.',
  unlocksText: 'Regression tickets',
  unlocksTickets: ['QA-206', 'QA-302', 'QA-303'],
  lessons: [
    {
      id: '8.1',
      title: 'Git, branches and pull requests',
      minutes: 6,
      sections: [
        {
          heading: 'Git in one minute',
          body: `**Git** records every change to the code, like an unlimited undo history that the whole team shares. Developers work on **branches**: separate copies where they can build a feature without disturbing the main code (\`main\`).`,
        },
        {
          heading: 'Pull requests',
          body: `When a feature is ready, the developer opens a **pull request (PR)**: "please merge my branch into main". Teammates review the code, automated checks run, and then it's merged.

Where QA fits: some teams test a PR's build *before* merging (on a preview environment); others test after merge on staging. Either way, a ticket usually links to the PR, so you can see what changed, which is great for choosing what to test.`,
        },
      ],
      whyItMatters: 'You\'ll hear "which PR fixed this?" and "is it merged yet?" daily. You don\'t need to code to follow along.',
      example: 'The PR for "fix coupon applied twice" only changed the coupon endpoint, not the cart re-render. That\'s a hint the fix may be incomplete, so test the full flow including a cart reload.',
      checks: [
        q('8.1-c1', 'single', 'What is a branch?', ['A database', 'A separate line of work in the code', 'A type of test', 'A server'], 1, 'Branches let work happen without disturbing main.'),
        q('8.1-c2', 'single', 'What is a pull request?', ['A bug report', 'A request to merge a branch, where others review it', 'A GET request', 'A release note'], 1, 'PR = proposed change for review.'),
      ],
      keyTerms: ['git', 'pull-request'],
    },
    {
      id: '8.2',
      title: 'CI/CD pipelines and build numbers',
      minutes: 7,
      sections: [
        {
          heading: 'Continuous integration',
          body: `**CI (continuous integration)**: every time code is pushed, a server automatically builds it and runs the automated tests (unit, integration, some E2E). If anything fails, the build goes red and the change shouldn't be merged.

**CD (continuous delivery/deployment)**: passing builds are automatically deployed, often to staging first and to production later.`,
        },
        {
          heading: 'What CI catches and what it doesn\'t',
          body: `CI only catches what the automated tests check. A green build means "the tests we wrote pass", not "there are no bugs". New features, odd edge cases, usability and anything nobody automated still need a human, which is why QA exists alongside CI.

Each CI run produces a numbered **build** (e.g. 2.4.0 or #1873). Those numbers are what go into your bug reports and what developers mean by "fixed in 2.4.1".`,
        },
      ],
      whyItMatters: 'Knowing what CI covers helps you focus manual testing on what automation misses.',
      example: 'CI is green for ShopLite 2.4, but no test covered "the newest order appears on page 1 of order history". Manual regression testing finds the newest order missing.',
      checks: [
        q('8.2-c1', 'single', 'A CI build is green. What does that guarantee?', ['No bugs', 'The automated tests that exist all passed', 'Users will be happy', 'Nothing was changed'], 1,
          'Only what is tested is covered.'),
        q('8.2-c2', 'single', 'What does CD usually do with a passing build?', ['Deletes it', 'Deploys it automatically, often to staging first', 'Emails it', 'Prints it'], 1, 'Continuous delivery/deployment ships passing builds.'),
      ],
      keyTerms: ['ci-cd'],
    },
    {
      id: '8.3',
      title: 'Release notes and regression scope',
      minutes: 8,
      sections: [
        {
          heading: 'Reading release notes',
          body: `**Release notes** list what changed in a release: new features, fixes, and sometimes "internal" changes like library upgrades or refactors. QA reads them to decide what to test.`,
        },
        {
          heading: 'Deciding regression scope',
          body: `You can't re-test everything, so choose a **regression scope**:

1. **The changed areas themselves**, of course.
2. **Anything that depends on them.** If tax calculation changed, check cart totals, checkout, order confirmation, invoices and order history totals.
3. **Shared code.** "Refactored the session handling" can affect login, logout, every page behind login, and password reset, even though only "session" is mentioned.
4. **The core flows, always**: login, the main purchase or transfer flow. These are your smoke tests.

Bugs often appear in areas the release notes *don't* mention, because nobody expected them to break.`,
        },
      ],
      whyItMatters: 'Regression tickets in the Lab give you release notes. The bug may be outside the area the notes describe.',
      example: 'Release 3.1 notes: "New: profile photo upload. Internal: updated page caching." The tester checks avatar upload (fine) and, because of "caching", also logout. After logout, Back shows the profile page with private data.',
      widget: {
        kind: 'pick',
        id: 'w-regression-scope',
        title: 'Choose your regression scope',
        instructions: 'Read the release note, then select every area you would include in regression testing.',
        context:
          'ShopLite 2.5 release notes:\n• Changed: sales tax is now calculated per item instead of on the order subtotal.\n• Internal: moved price formatting into a shared helper used across the site.',
        options: [
          { text: 'Cart totals', correct: true, why: 'Tax is part of the cart total.' },
          { text: 'Checkout summary', correct: true, why: 'Shows tax and total.' },
          { text: 'Order history totals and order details', correct: true, why: 'Stored and displayed totals depend on tax.' },
          { text: 'Product prices on the product list', correct: true, why: 'The shared price-formatting helper is used there.' },
          { text: 'Coupons with discounts', correct: true, why: 'Tax on a discounted amount is a classic edge case.' },
          { text: 'Login and logout', correct: false, why: 'Unrelated to tax or price formatting. Covered by the normal smoke test, not this scope.' },
          { text: 'The "About us" page text', correct: false, why: 'Static text with no prices.' },
        ],
      },
      checks: [
        q('8.3-c1', 'single', 'Release notes mention only "updated session handling". Which areas belong in scope?', [
          'Only the settings page',
          'Login, logout, pages behind login and password reset',
          'Product images',
          'Nothing: it\'s internal',
        ], 1, 'Shared code touches every flow that uses it.'),
        q('8.3-c2', 'single', 'Why test areas not mentioned in release notes?', ['You shouldn\'t', 'Changes can break things nobody expected', 'To use up time', 'Notes are always wrong'], 1,
          'Regressions often appear far from the change.'),
      ],
      keyTerms: ['release-notes'],
    },
  ],
  quiz: {
    id: 'quiz-m8',
    passMark: 70,
    questions: [
      q('m8-q1', 'multi', 'A release changed the tax calculation. Which areas belong in your regression scope? (Choose all that apply.)', [
        'Cart total', 'Checkout summary', 'Order history totals', 'Password reset',
      ], [0, 1, 2], 'Everything that shows or stores tax. Password reset is unrelated.'),
      q('m8-q2', 'single', 'What runs in CI on every push?', ['Manual exploratory tests', 'Automated builds and tests', 'Customer interviews', 'Nothing'], 1, 'CI builds and runs automated tests.'),
      q('m8-q3', 'single', 'A developer says "fixed in build 2.4.1". What do you check first?', ['The weather', 'That staging runs 2.4.1', 'The PR description', 'Production'], 1, 'Make sure you test the right build.'),
      q('m8-q4', 'single', 'What is a pull request?', ['A bug', 'A proposed change for review before merging', 'A test case', 'A database query'], 1, 'Reviewed before merge.'),
      q('m8-q5', 'scenario', 'Release notes: "Internal: refactored the shared date utilities." Which areas should you test?', [
        'Nothing: internal changes don\'t need testing',
        'Anything showing or saving dates: due dates, filters, history, statements',
        'Only the login page',
        'Only the help page',
      ], 1, 'Shared utilities reach every feature that uses them.'),
      q('m8-q6', 'single', 'CI is green but a manual tester finds a bug. How is that possible?', ['It isn\'t', 'No automated test covered that behaviour', 'CI lied', 'The tester is wrong'], 1,
        'Green means the existing tests pass, nothing more.'),
      q('m8-q7', 'single', 'What should always be in every regression scope?', ['The core flows, like login and checkout', 'Only new features', 'Nothing', 'The About page'], 0,
        'Core flows are too important to skip.'),
      q('m8-q8', 'order', 'Order a typical change\'s path.', ['Merged to main', 'Pull request reviewed', 'Developer works on a branch', 'Deployed to staging and tested by QA'], [2, 1, 0, 3],
        'Branch → PR review → merge → staging.'),
    ],
  },
}
