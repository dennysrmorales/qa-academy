import type { Module } from '../../types'
import { q } from '../helpers'

export const m4: Module = {
  id: 'm4',
  order: 4,
  title: 'Bugs and bug reports',
  summary: 'The bug life cycle, severity vs priority, writing reports developers love, and when it isn\'t a bug.',
  unlocksText: 'Customer-report tickets, exploratory sessions, and (with other modules) Mid tickets',
  unlocksTickets: ['QA-109', 'QA-110', 'QA-204', 'QA-207', 'QA-208', 'QA-304'],
  lessons: [
    {
      id: '4.1',
      title: 'The bug life cycle',
      minutes: 6,
      sections: [
        {
          heading: 'From New to Closed',
          body: `A bug moves through states in the tracker:

1. **New**: you filed it.
2. **Assigned**: a developer owns it.
3. **Fixed** (or "Ready for QA"): the developer says it's fixed in a specific build.
4. **Verified**: you re-tested on that build and it's fixed.
5. **Closed**: done.

And one more: **Reopened**, when your re-test shows it's *not* fixed (or the fix broke something nearby). Reopening is normal and healthy. Just add what you saw this time.`,
        },
        {
          heading: 'Verifying a fix properly',
          body: `When a bug comes back as Fixed:

- Check you are on the **right build**.
- Follow the **original steps** exactly.
- Work out the **expected result yourself** before you look at the screen.
- Try a **close variation** (a different coupon, a different quantity), because fixes are often too narrow.
- If it works: mark it **Verified**. If not: **Reopen** with fresh evidence.`,
        },
      ],
      whyItMatters: '"Verify a fix" tickets in the Lab follow this exact flow. Some fixes really work and some don\'t. Your verdict is graded.',
      example: 'A fix for "search ignores capital letters" is marked Fixed in 2.3.1. You search "mug", "MUG" and "Mug" on 2.3.1: all three find the mugs. You mark it Verified.',
      checks: [
        q('4.1-c1', 'single', 'A "fixed" bug still happens when you follow the steps on the right build. What status should it get?', ['Closed', 'Verified', 'Reopened', 'New'], 2,
          'Reopen it, with what you saw this time.'),
        q('4.1-c2', 'single', 'What should you check before re-testing a fix?', ['The developer\'s mood', 'That you\'re on the build that contains the fix', 'The weather', 'Nothing'], 1,
          'Testing the wrong build makes the result meaningless.'),
      ],
      keyTerms: ['bug-life-cycle'],
    },
    {
      id: '4.2',
      title: 'Severity vs priority',
      minutes: 7,
      sections: [
        {
          heading: 'Two different questions',
          body: `**Severity** = how bad is the impact? (QA usually sets this.)

- **Critical**: data loss, security hole, money wrong, or a core flow completely blocked.
- **Major**: an important feature is broken or gives wrong results, but there's a workaround or it affects fewer users.
- **Minor**: a small functional problem or awkward behaviour.
- **Trivial**: cosmetic, such as a typo or misaligned icon in a quiet corner.

**Priority** = how soon should it be fixed? (Set with the product owner.) **P1** fix now, **P2** this sprint, **P3** soon, **P4** some day.`,
        },
        {
          heading: 'They don\'t always match',
          body: `- **High severity, low priority**: the app crashes when you import a 10 GB file. Severe, but almost no one does it.
- **Low severity, high priority**: the company name is misspelled on the homepage, or a typo on the checkout button. Cosmetic, but everyone sees it and it hurts trust.

In your reports, pick severity based on **user impact**, not on how hard the fix looks.`,
        },
      ],
      whyItMatters: 'Each Lab bug has a set of acceptable severities, and choosing a sensible one earns report-quality points.',
      example: 'Transfers report success but the balance never changes. That is Critical: money appears to move but doesn\'t, and users will make decisions based on wrong data.',
      widget: {
        kind: 'sort',
        id: 'w-sev-pri',
        title: 'Severity / priority grid',
        instructions: 'Place each bug in the grid cell that fits best.',
        buckets: ['High severity, high priority', 'High severity, low priority', 'Low severity, high priority', 'Low severity, low priority'],
        cards: [
          { text: 'Checkout charges customers twice.', bucket: 0, why: 'Money is wrong for everyone: fix immediately.' },
          { text: 'Anyone can view any order by changing the URL.', bucket: 0, why: 'Security hole affecting all users.' },
          { text: 'App crashes when importing a 10 GB CSV, which almost no one does.', bucket: 1, why: 'Severe impact, but rare.' },
          { text: 'Data export fails for accounts older than 15 years (none exist yet).', bucket: 1, why: 'Bad when it happens, but nobody is affected yet.' },
          { text: 'Typo in the company name on the homepage.', bucket: 2, why: 'Cosmetic, but visible to every visitor.' },
          { text: 'The "Buy now" button label reads "Buy nwo".', bucket: 2, why: 'Small, but on the most important button.' },
          { text: 'Tooltip on a settings page is misaligned by 2 pixels.', bucket: 3, why: 'Cosmetic and rarely seen.' },
          { text: 'An old help article has a broken image.', bucket: 3, why: 'Minor and low traffic.' },
        ],
      },
      checks: [
        q('4.2-c1', 'single', 'Who usually decides priority?', ['Only QA', 'The product owner, with the team', 'The customer', 'The database'], 1,
          'Priority is a business decision about what to fix first.'),
        q('4.2-c2', 'single', 'A transfer shows success but the money never moves. Severity?', ['Trivial', 'Minor', 'Major', 'Critical'], 3,
          'Wrong money data is critical.'),
      ],
      keyTerms: ['severity', 'priority'],
    },
    {
      id: '4.3',
      title: 'Anatomy of a good bug report',
      minutes: 9,
      sections: [
        {
          heading: 'The parts',
          body: `A good bug report lets a developer reproduce the bug **without talking to you**:

- **Title**: what's wrong and where. *"SAVE10 coupon takes 20% off instead of 10% in the cart"*. Not *"Coupon bug"*.
- **Environment**: app, environment, build, browser. *"ShopLite, staging, build 2.3.1, Chrome"*.
- **Steps to reproduce**: numbered, one action each, starting from a known state.
- **Expected result**: what should happen, with numbers. *"Discount $2.00"*.
- **Actual result**: what happened, with numbers. *"Discount $4.00, total $16.00"*.
- **Severity / priority**, **category** and **affected area**.
- **Evidence**: screenshot, network request, SQL result, console error.`,
        },
        {
          heading: 'Write facts, not feelings',
          body: `Avoid "the cart is totally broken!!!". Write what you observed. Avoid guessing at the cause in the title ("database bug"). You can add a short "notes" line if you have evidence for a cause, e.g. *"The POST /api/cart/coupon response shows two discount entries."*`,
        },
        {
          heading: 'One bug per report',
          body: `If you find two problems, file two reports. Each bug may be fixed by different people at different times, and one combined report can't be partly closed.`,
        },
      ],
      whyItMatters: 'In the Lab, report quality is 30% of each ticket\'s score, checked against this exact list. In a job, report quality is how developers judge you.',
      example:
        'Weak: "Coupon broken." Strong: "SAVE10 coupon takes 20% off instead of 10% in the cart" + 5 numbered steps + Expected "Discount $2.00" + Actual "Discount $4.00, total $16.00" + Major + Calculation + Cart total + the network response attached.',
      widget: {
        kind: 'bugRater',
        id: 'w-bug-rater',
        title: 'Rate the bug reports',
        instructions: 'Rate each report from 1 (useless) to 5 (excellent), then rewrite the weakest one.',
      },
      checks: [
        q('4.3-c1', 'single', 'Which title is best?', [
          'Bug in cart',
          'URGENT!!! broken',
          'Removing an item from the cart does not update the total until the page is refreshed',
          'Developer made a mistake',
        ], 2, 'Specific: what happens, where, and when.'),
        q('4.3-c2', 'single', 'Why include expected AND actual results?', [
          'To make the report longer',
          'The difference between them is the bug; without both, the developer can\'t tell what\'s wrong',
          'It is optional',
          'Only actual matters',
        ], 1, 'A bug is the gap between expected and actual.'),
      ],
      keyTerms: ['bug-report', 'steps-to-reproduce', 'expected-result', 'actual-result', 'bug-category'],
    },
    {
      id: '4.4',
      title: 'Cannot reproduce, works as designed, and duplicates',
      minutes: 6,
      sections: [
        {
          heading: 'Not every report is a bug',
          body: `Customers and colleagues report things that turn out not to be bugs. Closing them correctly is as important as finding real bugs. False alarms waste developer time.

- **Cannot reproduce**: you followed the steps carefully, in the right environment, tried reasonable variations, and it doesn't happen. Say what you tried.
- **Works as designed**: the behaviour is intentional and documented, even if the user didn't expect it. Point to the spec or help page.
- **Duplicate**: it's already reported. Link to the existing bug instead of filing a new one.`,
        },
        {
          heading: 'Customer reports are vague by design',
          body: `"My total doesn't go down when I remove things!" Your job is to turn this into exact steps, or to conclude honestly that it can't be reproduced or is intended. Check the help pages and specs before calling something a bug.`,
        },
      ],
      whyItMatters: 'About a third of Lab tickets have no bug. The "No False Alarms" badge rewards getting five in a row right.',
      example:
        'A customer says "my old finished tasks disappeared". TaskBoard\'s help page says Done tasks are archived after 30 days and can be found under Archive. They\'re all there. Verdict: Works as designed.',
      checks: [
        q('4.4-c1', 'single', 'A user says their tasks vanished. The help page says done tasks archive after 30 days, and they\'re in the Archive. Verdict?', [
          'Bug: Data not saved', 'Works as designed', 'Cannot reproduce', 'Duplicate',
        ], 1, 'Documented, intended behaviour is "works as designed".'),
        q('4.4-c2', 'single', 'What should a "cannot reproduce" note include?', [
          'Nothing',
          'What you tried: steps, environment, build and variations',
          'An apology',
          'A guess at the cause',
        ], 1, 'Show your work so others can trust (or extend) it.'),
      ],
      keyTerms: ['cannot-reproduce', 'works-as-designed', 'duplicate'],
    },
  ],
  quiz: {
    id: 'quiz-m4',
    passMark: 70,
    questions: [
      q('m4-q1', 'scenario', 'A typo on the checkout button of the main app: which severity and priority fit best?', [
        'Critical / P1', 'Trivial or Minor severity / high priority (P1–P2)', 'Major / P4', 'Trivial / P4',
      ], 1, 'Cosmetic impact, but on the most visible button, so it should be fixed soon.'),
      q('m4-q2', 'order', 'Order the normal bug life cycle.', ['Verified', 'New', 'Closed', 'Fixed', 'Assigned'], [1, 4, 3, 0, 2],
        'New → Assigned → Fixed → Verified → Closed.'),
      q('m4-q3', 'multi', 'Which belong in a bug report? (Choose all that apply.)', ['Steps to reproduce', 'Expected result', 'Actual result', 'Your opinion of the developer'], [0, 1, 2],
        'Facts and steps, never opinions about people.'),
      q('m4-q4', 'single', 'You find two unrelated problems on the same page. How many reports?', ['One combined report', 'Two reports', 'None', 'Three'], 1,
        'One bug per report, so each can be fixed and closed on its own.'),
      q('m4-q5', 'scenario', 'You follow a customer\'s steps on staging in two browsers with three accounts, and the problem never happens. Verdict?', [
        'Works as designed', 'Cannot reproduce', 'Fail: bug found', 'Duplicate',
      ], 1, 'Careful attempts that don\'t show the problem mean "cannot reproduce". Note what you tried.'),
      q('m4-q6', 'single', 'Which title is the strongest?', [
        'Shipping bug',
        'Free shipping applied to a $60 order (threshold should be $100)',
        'Checkout broken',
        'Please fix ASAP',
      ], 1, 'It names the symptom, the numbers and the rule.'),
      q('m4-q7', 'single', 'Severity describes...', ['How soon to fix', 'How bad the impact is', 'Who found it', 'How long the fix takes'], 1,
        'Severity is impact; priority is urgency.'),
      q('m4-q8', 'scenario', 'A bug you reopened last week comes back as Fixed. On the new build, the original steps pass, but a slightly different input still fails. What do you do?', [
        'Verify and close it',
        'Reopen it (or file a linked bug) with the new steps and evidence',
        'Ignore the variation',
        'Mark it a duplicate',
      ], 1, 'Fixes are often too narrow. Report the variation with evidence.'),
    ],
  },
}
