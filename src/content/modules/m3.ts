import type { Module } from '../../types'
import { q } from '../helpers'

export const m3: Module = {
  id: 'm3',
  order: 3,
  title: 'Test design',
  summary: 'Happy paths and edge cases, boundaries, decision tables and writing test cases.',
  unlocksText: 'Junior "test a new feature" tickets',
  unlocksTickets: ['QA-101', 'QA-104', 'QA-106', 'QA-108', 'QA-201'],
  lessons: [
    {
      id: '3.1',
      title: 'Happy path, negative and edge cases',
      minutes: 6,
      sections: [
        {
          heading: 'The happy path',
          body: `The **happy path** is the normal flow where the user does everything right: valid email, strong password, click Register, see the profile. Always test it first. If the happy path is broken, nothing else matters yet.`,
        },
        {
          heading: 'Negative tests',
          body: `**Negative tests** use invalid input or wrong actions, and check the system rejects them *politely*: a clear message, next to the right field, and nothing saved. Examples: an email without "@", a password that's too short, a transfer bigger than the balance, letters in a quantity field.`,
        },
        {
          heading: 'Edge cases',
          body: `**Edge cases** are unusual but legal situations, often at the limits:

- Empty values, very long values, exactly the maximum length
- The first and last item; zero items; one item
- Exactly the full balance; a date of today; midnight
- Double-clicking, pressing Back, refreshing mid-action
- Copy-pasting text with spaces at the start or end

Bugs cluster at edges because that's where developers write \`<\` when they meant \`<=\`.`,
        },
      ],
      whyItMatters: 'Many Lab bugs only show up off the happy path: quantity 0, sending the full balance, tasks due today. You\'ll find them only if you go looking.',
      example:
        'Testing TaskBoard\'s "Overdue" filter: the happy path (a task due last week shows) passes. The edge case (a task due *today*) shows as overdue too, even though it isn\'t late yet.',
      checks: [
        q('3.1-c1', 'single', 'Which is a negative test for a registration form?', [
          'Register with a valid email and strong password',
          'Register with the email "anna@" and check it is rejected',
          'Check the page title',
          'Log in after registering',
        ], 1, 'Invalid input that should be rejected is a negative test.'),
        q('3.1-c2', 'single', 'Which is an edge case for a bank transfer?', [
          'Sending $10 from $1,000',
          'Sending exactly your full balance',
          'Logging in',
          'Viewing your accounts',
        ], 1, 'Exactly at the limit is a classic edge case.'),
      ],
      keyTerms: ['happy-path', 'negative-test', 'edge-case'],
    },
    {
      id: '3.2',
      title: 'Equivalence partitioning and boundary value analysis',
      minutes: 8,
      sections: [
        {
          heading: 'You can\'t test every value',
          body: `A field that accepts ages 18 to 65 has endless possible inputs. **Equivalence partitioning** groups inputs that should behave the same, so you test one value per group:

| Partition | Example | Expected |
|---|---|---|
| Below range | 10 | Rejected |
| In range | 40 | Accepted |
| Above range | 80 | Rejected |
| Not a number | "abc" | Rejected |`,
        },
        {
          heading: 'Boundaries are where bugs live',
          body: `**Boundary value analysis** tests at and just beyond each edge of the range, because off-by-one mistakes (\`>\` instead of \`>=\`) happen exactly there. For 18–65, test **17, 18, 65, 66**. Some testers add the values just inside too (19, 64).

The same idea works for money and dates: for "free shipping from $100", test $99.99, $100.00 and $100.01. For "transfer up to your balance of $1,250", test $1,249.99, $1,250.00 and $1,250.01.`,
        },
      ],
      whyItMatters:
        'Boundary bugs are among the most common real bugs, and the Lab has several (full balance rejected, free shipping threshold, quantity 0). The "Boundary Hunter" badge rewards finding them.',
      example:
        'BankLite\'s rule: "you can send up to your full balance". Testing $10 and $5,000 both behave correctly. Only testing exactly $1,250.00 (the full balance) reveals that it\'s wrongly rejected.',
      widget: {
        kind: 'pick',
        id: 'w-boundary',
        title: 'Choose the boundary values',
        instructions: 'An "Age" field accepts 18 to 65 inclusive. Select the values you would test for boundary value analysis.',
        options: [
          { text: '17', correct: true, why: 'Just below the lower boundary: should be rejected.' },
          { text: '18', correct: true, why: 'The lower boundary itself: should be accepted.' },
          { text: '30', correct: false, why: 'A fine in-range value for partitioning, but not a boundary.' },
          { text: '65', correct: true, why: 'The upper boundary itself: should be accepted.' },
          { text: '66', correct: true, why: 'Just above the upper boundary: should be rejected.' },
          { text: '100', correct: false, why: 'Far outside the range. It tests the same partition as 66 but not the edge.' },
        ],
      },
      checks: [
        q('3.2-c1', 'multi', 'A field accepts 1–100. Which values are boundary tests? (Choose all that apply.)', ['0', '1', '50', '100', '101'], [0, 1, 3, 4],
          '0, 1, 100 and 101 sit at or just outside the edges. 50 is a mid-range partition value.'),
        q('3.2-c2', 'single', 'Why test at boundaries?', [
          'They are easiest to type',
          'Off-by-one mistakes like > instead of >= happen exactly there',
          'Users only ever enter boundary values',
          'It is required by Scrum',
        ], 1, 'Comparison mistakes show up only at the edge.'),
      ],
      keyTerms: ['equivalence-partitioning', 'boundary-value'],
    },
    {
      id: '3.3',
      title: 'Decision tables for rules with several conditions',
      minutes: 6,
      sections: [
        {
          heading: 'When conditions combine',
          body: `Some rules depend on several conditions at once. "Free shipping if the order is $100 or more, **or** the customer is a member, **unless** the item is oversized." It's easy to miss a combination. A **decision table** lists every combination and the expected result:

| Order ≥ $100 | Member | Oversized | Free shipping? |
|---|---|---|---|
| Yes | Yes | No | Yes |
| Yes | No | No | Yes |
| No | Yes | No | Yes |
| No | No | No | No |
| any | any | Yes | No |`,
        },
        {
          heading: 'Using the table',
          body: `Each row becomes a test case. Writing the table often exposes gaps in the requirement itself: "What if a member orders an oversized item over $100?" If the product owner can't answer, you have found a problem before any code is written.`,
        },
      ],
      whyItMatters: 'Business rules (discounts, permissions, fees) are where expensive bugs hide. Decision tables make sure no combination is forgotten.',
      example:
        'Writing a decision table for BankLite transfers (amount valid? recipient exists? same account? enough balance?) shows a row nobody covered: sending to your own same account. That row is exactly the BL4 bug.',
      checks: [
        q('3.3-c1', 'single', 'A rule has 3 yes/no conditions. How many combinations are there at most?', ['3', '6', '8', '9'], 2, '2 × 2 × 2 = 8.'),
        q('3.3-c2', 'single', 'Besides test cases, what else does a decision table often reveal?', [
          'The code\'s structure',
          'Gaps and contradictions in the requirement',
          'The build number',
          'Performance problems',
        ], 1, 'Combinations nobody decided on are requirement gaps.'),
      ],
      keyTerms: ['decision-table'],
    },
    {
      id: '3.4',
      title: 'Writing test cases',
      minutes: 7,
      sections: [
        {
          heading: 'Anatomy of a test case',
          body: `A **test case** is a written test that anyone on the team can run and get the same result:

- **ID and title**: TC-014 Login rejects wrong password
- **Preconditions**: what must be true first. *A user anna@shoplite.test exists; you are logged out.*
- **Steps**: numbered, one action each.
- **Expected result**: exact and checkable. *An error "Email or password is incorrect" appears; you stay on the login page.*`,
        },
        {
          heading: 'Good vs weak',
          body: `Weak: *"Test login. It should work."*

Good:
1. Open the login page.
2. Enter anna@shoplite.test and the password "wrong".
3. Press Log in.

**Expected:** The message "Email or password is incorrect" appears and you are not logged in.

Keep each test case focused on one thing. If it fails, you should know exactly what broke.`,
        },
        {
          heading: 'From acceptance criteria to test cases',
          body: `Each acceptance criterion usually becomes one or more test cases: a happy path, plus negative and boundary cases. In the Lab, feature tickets give you a checklist of acceptance criteria. Mark each one **Pass** or **Fail** after testing it, and never leave one untested.`,
        },
      ],
      whyItMatters: 'Test cases are how teams share and repeat testing. Interviewers often ask you to write test cases for a login form on the spot.',
      example:
        'AC: "Titles are limited to 50 characters." Test cases: type 50 characters (accepted), try to type a 51st (blocked), paste 80 characters (cut to 50), save exactly 50 (saved).',
      widget: {
        kind: 'testCaseWriter',
        id: 'w-testcases',
        title: 'Write 3 test cases for a login form',
        instructions:
          'The login form has Email, Password and a "Log in" button. Write three test cases: include one happy path and at least one negative test. Each is checked against a checklist.',
      },
      checks: [
        q('3.4-c1', 'single', 'Which is the best expected result?', [
          'It works',
          'Login is fine',
          'The message "Email or password is incorrect" appears and the user stays on the login page',
          'No bugs',
        ], 2, 'Expected results must be exact enough to check.'),
        q('3.4-c2', 'single', 'What are preconditions?', [
          'The steps of the test',
          'What must be true before the test starts',
          'The bugs found',
          'The expected result',
        ], 1, 'For example: "user is logged in and the cart is empty".'),
      ],
      keyTerms: ['test-case', 'precondition'],
    },
  ],
  quiz: {
    id: 'quiz-m3',
    passMark: 70,
    questions: [
      q('m3-q1', 'multi', 'Which set of values best tests a field that accepts 1–100? (Choose all that apply.)', ['0', '1', '50', '100', '101'], [0, 1, 3, 4],
        'Boundary values: just outside and exactly at each edge.'),
      q('m3-q2', 'single', 'Free shipping applies from $100. Which value is the most important single test?', ['$20', '$100.00', '$500', '$1'], 1,
        'Exactly at the threshold is where a wrong comparison shows.'),
      q('m3-q3', 'single', 'What is the happy path?', [
        'Testing with invalid data',
        'The normal flow where the user does everything right',
        'The fastest test',
        'A test that always passes',
      ], 1, 'Valid input, expected flow.'),
      q('m3-q4', 'scenario', 'A quantity field accepts 1–20. A developer wrote "quantity > 1" instead of "quantity >= 1". Which test catches this?', [
        'Quantity 10', 'Quantity 1', 'Quantity 15', 'Quantity 5',
      ], 1, 'Only the boundary value 1 behaves differently under the mistake.'),
      q('m3-q5', 'single', 'Equivalence partitioning means...', [
        'Testing every possible value',
        'Grouping inputs that should behave the same and testing one from each group',
        'Splitting the team in two',
        'Testing only valid inputs',
      ], 1, 'One representative per partition saves time without losing coverage.'),
      q('m3-q6', 'single', 'When is a decision table most useful?', [
        'For a single yes/no field',
        'When several conditions combine to decide an outcome',
        'For checking colours',
        'For speed tests',
      ], 1, 'Decision tables cover combinations of conditions.'),
      q('m3-q7', 'order', 'Order the parts of a test case as usually written.', ['Expected result', 'Steps', 'ID and title', 'Preconditions'], [2, 3, 1, 0],
        'ID/title → Preconditions → Steps → Expected result.'),
      q('m3-q8', 'scenario', 'A feature ticket has 5 acceptance criteria. You tested 4 and ran out of time. What should you do?', [
        'Mark the fifth as Pass',
        'Leave it blank and say nothing',
        'Mark it "Not tested" and say so in your update',
        'Delete it',
      ], 2, 'Honest reporting: an untested criterion must be visible as untested.'),
    ],
  },
}
