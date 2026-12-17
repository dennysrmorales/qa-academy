import type { GlossaryTerm } from '../types'
import { CATEGORIES } from '../types'
import { CATEGORY_HELP } from './categories'

const t = (id: string, term: string, lessonId: string, definition: string): GlossaryTerm => ({ id, term, lessonId, definition })

export const GLOSSARY: GlossaryTerm[] = [
  // Module 1
  t('qa', 'Quality assurance (QA)', '1.1', 'The work of preventing and finding problems in software so that what ships does what users need. Testing is one part of QA.'),
  t('testing', 'Testing', '1.1', 'Checking software against what it should do, to find differences between expected and actual behaviour.'),
  t('sdlc', 'Software development life cycle (SDLC)', '1.2', 'The stages software goes through: plan, design, build, test, release and maintain.'),
  t('requirement', 'Requirement', '1.2', 'A statement of what the software must do or how well it must do it.'),
  t('agile', 'Agile', '1.3', 'A way of building software in small pieces, with frequent feedback, instead of one big plan delivered at the end.'),
  t('scrum', 'Scrum', '1.3', 'A popular Agile framework built around short sprints, a backlog, and regular meetings such as the daily stand-up.'),
  t('sprint', 'Sprint', '1.3', 'A fixed period, usually 1 to 2 weeks, in which a team builds and tests an agreed set of work.'),
  t('standup', 'Stand-up', '1.3', 'A short daily team meeting: what I did, what I will do, what is blocking me.'),
  t('user-story', 'User story', '1.3', 'A short description of a feature from the user\'s point of view: "As a ..., I want ..., so that ...".'),
  t('acceptance-criteria', 'Acceptance criteria', '1.3', 'The specific, testable conditions a story must meet to be accepted as done.'),
  t('environment', 'Environment', '1.4', 'A separate copy of the system (dev, staging, production) with its own servers and data.'),
  t('staging', 'Staging', '1.4', 'An environment set up like production, where QA tests a build before release. Uses test data.'),
  t('production', 'Production', '1.4', 'The live environment that real users use. Bugs found here are the most expensive.'),
  t('build', 'Build', '1.4', 'A specific, numbered version of the software, such as 2.3.1, produced from the code at one moment.'),
  // Module 2
  t('functional-testing', 'Functional testing', '2.1', 'Testing what the software does: features, rules, inputs and outputs.'),
  t('non-functional-testing', 'Non-functional testing', '2.1', 'Testing how well the software works: speed, security, accessibility, reliability.'),
  t('smoke-test', 'Smoke test', '2.2', 'A quick check that the most important features work at all, before deeper testing of a new build.'),
  t('sanity-test', 'Sanity test', '2.2', 'A quick, narrow check that a specific fix or change works, before spending more time on it.'),
  t('regression-testing', 'Regression testing', '2.2', 'Re-testing existing features after a change, to catch things that used to work and now do not.'),
  t('exploratory-testing', 'Exploratory testing', '2.2', 'Testing without a script: learning the product, designing and running tests at the same time, within a time box.'),
  t('unit-test', 'Unit test', '2.3', 'An automated test of one small piece of code, such as a single function, in isolation.'),
  t('integration-test', 'Integration test', '2.3', 'A test that checks that two or more parts work together, such as the API and the database.'),
  t('e2e-test', 'End-to-end (E2E) test', '2.3', 'A test that drives the whole system as a user would, from the UI through to the database.'),
  t('test-pyramid', 'Test pyramid', '2.3', 'A guideline: many fast unit tests, fewer integration tests, and a small number of slow end-to-end tests.'),
  // Module 3
  t('happy-path', 'Happy path', '3.1', 'The normal flow where the user does everything right and the system works as intended.'),
  t('negative-test', 'Negative test', '3.1', 'A test with invalid input or wrong actions, checking that the system rejects them politely.'),
  t('edge-case', 'Edge case', '3.1', 'An unusual but possible situation, often at the limits: empty input, very long text, the last item.'),
  t('equivalence-partitioning', 'Equivalence partitioning', '3.2', 'Splitting inputs into groups that should behave the same, and testing one value from each group.'),
  t('boundary-value', 'Boundary value analysis', '3.2', 'Testing at and just beyond the edges of a valid range, where bugs often hide (e.g. 17, 18, 65, 66).'),
  t('decision-table', 'Decision table', '3.3', 'A table listing every combination of conditions and the expected outcome for each.'),
  t('test-case', 'Test case', '3.4', 'A written test: ID, preconditions, steps and expected result.'),
  t('precondition', 'Precondition', '3.4', 'What must be true before a test starts, such as "user is logged in with an empty cart".'),
  // Module 4
  t('bug-life-cycle', 'Bug life cycle', '4.1', 'The states a bug moves through: New, Assigned, Fixed, Verified, Closed, and Reopened if the fix fails.'),
  t('severity', 'Severity', '4.2', 'How badly a bug affects the user or system. Usually Critical, Major, Minor or Trivial.'),
  t('priority', 'Priority', '4.2', 'How soon the bug should be fixed, P1 (now) to P4 (some day). Set with the product team.'),
  t('bug-report', 'Bug report', '4.3', 'A written description of a bug that lets someone else reproduce it: title, environment, steps, expected, actual, evidence.'),
  t('steps-to-reproduce', 'Steps to reproduce', '4.3', 'The exact numbered actions that make a bug appear.'),
  t('expected-result', 'Expected result', '4.3', 'What should happen, according to the requirements or reasonable user expectation.'),
  t('actual-result', 'Actual result', '4.3', 'What really happened when you followed the steps.'),
  t('cannot-reproduce', 'Cannot reproduce', '4.4', 'The outcome when a tester follows the reported steps and the problem does not happen.'),
  t('works-as-designed', 'Works as designed', '4.4', 'The behaviour is intended and documented, even if a user did not expect it. Not a bug.'),
  t('duplicate', 'Duplicate', '4.4', 'A bug report about a problem that has already been reported.'),
  // Module 5
  t('client', 'Client', '5.1', 'The program the user interacts with, such as a web page in a browser, which sends requests to a server.'),
  t('server', 'Server', '5.1', 'A program that receives requests, applies business rules, talks to the database and sends responses.'),
  t('database', 'Database', '5.1', 'Where the system stores its data permanently, usually as tables of rows and columns.'),
  t('http', 'HTTP', '5.2', 'The protocol browsers and servers use to talk: a request (method, URL, headers, body) and a response (status, headers, body).'),
  t('cookie', 'Cookie', '5.2', 'A small piece of data the server asks the browser to store and send back with later requests.'),
  t('session', 'Session', '5.2', 'The server\'s memory that you are logged in, usually linked to a cookie or token.'),
  t('devtools', 'DevTools', '5.3', 'Tools built into the browser for inspecting pages, network traffic and errors. Testers use Console, Network and Elements.'),
  // Module 6
  t('api', 'API', '6.1', 'Application Programming Interface: a defined way for programs to ask another program for data or actions.'),
  t('endpoint', 'Endpoint', '6.1', 'One address on an API, such as POST /api/transfers, that does one job.'),
  t('rest', 'REST', '6.1', 'A common style of web API that uses URLs for things (resources) and HTTP methods for actions.'),
  t('http-method', 'HTTP method', '6.2', 'The verb of a request: GET reads, POST creates, PUT/PATCH update, DELETE removes.'),
  t('status-code', 'Status code', '6.2', 'A number in every response: 2xx success, 4xx the client sent something wrong, 5xx the server failed.'),
  t('json', 'JSON', '6.3', 'A text format for data, made of { "key": value } objects and [lists]. Most APIs send and receive JSON.'),
  t('auth-token', 'Auth token', '6.3', 'A secret string sent with requests (often in an Authorization header) to prove who you are.'),
  // Module 7
  t('table', 'Table', '7.1', 'A set of rows with the same columns, like a spreadsheet tab. For example, an orders table.'),
  t('primary-key', 'Primary key', '7.1', 'A column (usually id) whose value is unique for every row in a table.'),
  t('foreign-key', 'Foreign key', '7.1', 'A column that points to the primary key of another table, such as orders.user_id pointing to users.id.'),
  t('sql', 'SQL', '7.2', 'Structured Query Language, used to read and change data in a relational database.'),
  t('join', 'JOIN', '7.3', 'Part of a SQL query that combines rows from two tables using a matching column.'),
  // Module 8
  t('git', 'Git', '8.1', 'A version control system that records every change to the code and lets people work on branches.'),
  t('pull-request', 'Pull request (PR)', '8.1', 'A request to merge a branch\'s changes into the main code, where others review it first.'),
  t('ci-cd', 'CI/CD', '8.2', 'Continuous integration and delivery: automatically building, testing and deploying every change.'),
  t('release-notes', 'Release notes', '8.3', 'A list of what changed in a release. QA uses it to decide what to test.'),
  // Module 9
  t('test-automation', 'Test automation', '9.1', 'Using code to run tests and check results automatically, instead of by hand.'),
  t('selector', 'Selector', '9.2', 'The way an automated test finds an element on the page, such as a label, role or test ID.'),
  t('assertion', 'Assertion', '9.2', 'The line in a test that checks a result, such as expect(total).toBe("$18.00").'),
  t('flaky-test', 'Flaky test', '9.3', 'A test that sometimes passes and sometimes fails without any change to the code.'),
  // Module 10
  t('accessibility', 'Accessibility (a11y)', '10.1', 'Making software usable by everyone, including people using screen readers, keyboards or zoom.'),
  t('performance-testing', 'Performance testing', '10.2', 'Checking how fast and stable the system is, especially under load.'),
  t('input-validation', 'Input validation', '10.3', 'Checking that data sent to the system is allowed, on the server as well as in the UI.'),
]

// Bug categories, generated from the same definitions shown in the bug report form.
GLOSSARY.push(
  t('bug-category', 'Bug category', '4.3', 'The kind of problem a bug report describes, such as Validation, Calculation or Data display. Teams use it to route bugs to the right people and to spot patterns. Name the first thing that went wrong, not the visible result.'),
  ...CATEGORIES.map((c) => {
    const h = CATEGORY_HELP[c]
    const slug = c.toLowerCase().replace(/[^a-z]+/g, '-').replace(/-$/, '')
    return t(`category-${slug}`, `Bug category: ${c}`, '4.3', [h.definition, h.example && `Example: ${h.example}`, h.notTo].filter(Boolean).join(' '))
  }),
)

export const GLOSSARY_BY_ID: Record<string, GlossaryTerm> = Object.fromEntries(GLOSSARY.map((g) => [g.id, g]))
