import type { Module } from '../../types'
import { q } from '../helpers'

export const m10: Module = {
  id: 'm10',
  order: 10,
  title: 'Beyond functional testing',
  summary: 'Awareness of accessibility, performance and security testing.',
  unlocksText: 'Senior tickets (with an average of 70+ on 6 Mid tickets)',
  unlocksTickets: ['QA-306'],
  lessons: [
    {
      id: '10.1',
      title: 'Accessibility basics',
      minutes: 7,
      sections: [
        {
          heading: 'Who it is for',
          body: `**Accessibility (a11y)** means people can use your software however they interact with it: screen readers for blind users, keyboard only for people who can't use a mouse, zoom and high contrast for low vision. Around one in six people has a disability, and in many countries accessibility is a legal requirement.`,
        },
        {
          heading: 'Three quick checks anyone can do',
          body: `1. **Labels**: every input has a visible label that's connected to it (clicking the label focuses the field). Placeholder text is not a label: it disappears when you type.
2. **Contrast**: text must stand out from its background. Light grey on white often fails. The standard (WCAG AA) asks for a contrast ratio of at least 4.5:1 for normal text.
3. **Keyboard**: unplug the mouse. Can you reach every button with **Tab**, see where focus is, and activate it with **Enter** or **Space**? Can you close a dialog with **Esc**?`,
        },
      ],
      whyItMatters: 'Accessibility is a bug category in the Lab\'s report form, and it\'s one of the most common gaps in real products.',
      example: 'A sign-up form uses placeholders instead of labels and a "Submit" div instead of a button. A screen reader announces "edit text, edit text, clickable", and a keyboard user can\'t submit at all.',
      widget: {
        kind: 'a11yFinder',
        id: 'w-a11y',
        title: 'Find 3 accessibility problems',
        instructions: 'Inspect this sample newsletter form. Click each part you think has an accessibility problem. There are three.',
      },
      checks: [
        q('10.1-c1', 'single', 'Why is placeholder text not enough as a label?', ['It is too long', 'It disappears when you type and is often not read as a label', 'It is always red', 'It is fine'], 1,
          'Use a real, visible label.'),
        q('10.1-c2', 'single', 'Which is a quick keyboard check?', ['Use Tab to reach every control and Enter/Space to use it', 'Press F5', 'Use the mouse faster', 'Zoom out'], 0,
          'Keyboard-only users depend on this.'),
      ],
      keyTerms: ['accessibility'],
    },
    {
      id: '10.2',
      title: 'Performance: slow responses and what to report',
      minutes: 6,
      sections: [
        {
          heading: 'What to notice',
          body: `You don't need load-testing tools to spot performance problems:

- A request in the Network panel that takes **seconds** instead of milliseconds.
- Pages that get slower as data grows (an account with 1,000 transactions).
- No loading indicator, so users click again and create duplicates.
- The page freezing while typing or scrolling.`,
        },
        {
          heading: 'Reporting it well',
          body: `Performance reports need numbers and conditions: *"GET /api/orders takes 6.2 s for a user with 500 orders (120 ms for a user with 5). Staging, build 2.4.0, measured 3 times."* Without numbers, "it feels slow" can't be acted on.

Dedicated **performance testing** (load and stress tests with many simulated users) is usually done by specialists with tools like k6 or JMeter.`,
        },
      ],
      whyItMatters: 'The Network panel shows timing for every call. Spotting a slow call and reporting it with numbers is a valuable junior skill.',
      example: 'Transfers take 4 seconds with no spinner. Testers notice users double-clicking "Send" in recordings, and that creates duplicate transfers. That\'s a performance problem causing a data problem.',
      checks: [
        q('10.2-c1', 'single', 'What makes a performance report useful?', ['"It feels slow"', 'Timings, data size and conditions', 'A long paragraph of opinions', 'Screenshots of the logo'], 1, 'Numbers make it actionable.'),
        q('10.2-c2', 'single', 'Why does a missing loading indicator matter?', ['It doesn\'t', 'Users click again, which can create duplicate actions', 'It uses more memory', 'It breaks CSS'], 1,
          'Feedback prevents repeat clicks.'),
      ],
      keyTerms: ['performance-testing'],
    },
    {
      id: '10.3',
      title: 'Security awareness for testers',
      minutes: 7,
      sections: [
        {
          heading: 'You\'re not a pen tester, but you are the first line of defence',
          body: `Testers find many security bugs simply by being curious. Three things to always try:

1. **Can I see data I shouldn't?** Change IDs in URLs (\`/orders/41\` → \`/orders/42\`). Use the Back button after logging out. Open a link meant for someone else.
2. **Does the server enforce the rules?** If the UI blocks negative amounts, try sending one to the API directly. Validation that exists only in the browser is no protection.
3. **Do one-time things stay one-time?** Password reset links, invite codes, coupon codes limited to one use.`,
        },
        {
          heading: 'Report responsibly',
          body: `Security bugs are usually **Critical**. Report them privately through your team's process (not in a public channel), include exact steps, and don't go further than needed to prove the problem. Never test against real users' data.`,
        },
      ],
      whyItMatters: 'Several Lab bugs are Security/Permissions bugs: reusable reset links, logged-out pages still visible, the API trusting the UI.',
      example: 'A tester requests a password reset, uses the link, then clicks the same link again from the inbox. It works a second time. Anyone who later gets hold of that email could take over the account.',
      checks: [
        q('10.3-c1', 'single', 'You change /orders/41 to /orders/42 and see another user\'s order. What kind of bug is this?', ['UI/Layout', 'Security/Permissions', 'Performance', 'Calculation'], 1,
          'Seeing data you shouldn\'t is an access-control (security) bug.'),
        q('10.3-c2', 'single', 'Where should you report a serious security bug?', ['A public chat channel', 'Privately, through the team\'s process', 'Social media', 'Nowhere'], 1,
          'Limit exposure until it\'s fixed.'),
      ],
      keyTerms: ['input-validation'],
    },
  ],
  quiz: {
    id: 'quiz-m10',
    passMark: 70,
    questions: [
      q('m10-q1', 'scenario', 'You can change the URL from /orders/41 to /orders/42 and see another user\'s order. What kind of bug is this?', [
        'Performance', 'Security/Permissions', 'UI/Layout', 'Works as designed',
      ], 1, 'Access control failure.'),
      q('m10-q2', 'multi', 'Which are quick accessibility checks? (Choose all that apply.)', ['Every input has a label', 'Text has enough contrast', 'Everything works with the keyboard', 'The logo is large'], [0, 1, 2],
        'Logo size is not an accessibility check.'),
      q('m10-q3', 'single', 'A password reset link works twice. Severity?', ['Trivial', 'Minor', 'Critical or Major', 'Not a bug'], 2, 'It allows account takeover: security issues are serious.'),
      q('m10-q4', 'single', 'The UI blocks negative amounts. What should you still test?', ['Nothing', 'Sending a negative amount directly to the API', 'The colour of the error', 'The font'], 1,
        'Servers must enforce rules too.'),
      q('m10-q5', 'single', 'Which performance report is best?', ['"Slow"', '"Orders page takes 6 s with 500 orders, 0.1 s with 5; staging 2.4.0"', '"Please speed up"', '"Feels laggy"'], 1, 'Numbers and conditions.'),
      q('m10-q6', 'single', 'After logout, pressing Back shows the profile page with personal data. Category?', ['Security/Permissions', 'Calculation', 'Search/Filter', 'Data/Dates'], 0,
        'Private data visible after logout is a security problem.'),
      q('m10-q7', 'single', 'What contrast ratio does WCAG AA require for normal text?', ['1:1', '2:1', '4.5:1', '10:1'], 2, '4.5:1 for normal-size text.'),
      q('m10-q8', 'single', 'How should a keyboard user close a dialog?', ['Esc key', 'Unplug the keyboard', 'Refresh the page', 'They can\'t'], 0, 'Esc should close dialogs.'),
    ],
  },
}
