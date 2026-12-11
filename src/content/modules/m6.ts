import type { Module } from '../../types'
import { q } from '../helpers'

export const m6: Module = {
  id: 'm6',
  order: 6,
  title: 'APIs',
  summary: 'REST endpoints, methods, status codes, JSON and testing an API without a UI.',
  unlocksText: 'API tickets on BankLite and ShopLite',
  unlocksTickets: ['QA-202', 'QA-205', 'QA-305'],
  lessons: [
    {
      id: '6.1',
      title: 'What an API is; REST and endpoints',
      minutes: 6,
      sections: [
        {
          heading: 'A menu for programs',
          body: `An **API** (Application Programming Interface) is how one program asks another for data or actions. A restaurant menu is a good comparison: it lists what you can order and what you get back, without showing you the kitchen.

Web apps are usually a front end (the page) calling an API (the server). Mobile apps often call the *same* API. So a bug in the API affects every client.`,
        },
        {
          heading: 'REST and endpoints',
          body: `Most web APIs follow a style called **REST**: URLs name *things* (resources) and HTTP methods say what to *do* with them. Each method + URL pair is an **endpoint**:

| Endpoint | Meaning |
|---|---|
| GET /api/accounts | List my accounts |
| GET /api/accounts/1/transactions | History for account 1 |
| POST /api/transfers | Create a transfer |
| DELETE /api/tasks/7 | Delete task 7 |`,
        },
      ],
      whyItMatters: 'API docs list endpoints like this table. Being able to read them is expected of junior QA engineers in most companies.',
      example: 'The ShopLite mobile app and website both call GET /api/orders. A pagination bug in that endpoint hides the newest order on both, so testing the API once covers both.',
      checks: [
        q('6.1-c1', 'single', 'What is an endpoint?', ['A database table', 'One method + URL on an API that does one job', 'The last page of a website', 'A type of bug'], 1,
          'E.g. POST /api/transfers.'),
        q('6.1-c2', 'single', 'Why can one API bug affect the website and the mobile app?', ['It can\'t', 'Both clients call the same API', 'Phones copy websites', 'Because of cookies'], 1,
          'Shared backend, shared bugs.'),
      ],
      keyTerms: ['api', 'endpoint', 'rest'],
    },
    {
      id: '6.2',
      title: 'Methods and status codes',
      minutes: 8,
      sections: [
        {
          heading: 'Methods',
          body: `- **GET**: read. Should never change data.
- **POST**: create something new (a transfer, an order).
- **PUT**: replace something. **PATCH**: change part of it.
- **DELETE**: remove it.`,
        },
        {
          heading: 'Status code families',
          body: `| Family | Meaning | Common codes |
|---|---|---|
| **2xx** | Success | 200 OK, 201 Created, 204 No Content |
| **4xx** | The *client* sent something wrong | 400 Bad Request, 401 Not signed in, 403 Forbidden, 404 Not Found, 409 Conflict |
| **5xx** | The *server* failed | 500 Internal Server Error, 503 Unavailable |

The rule that matters most for testers: **invalid input should get a 4xx, never a 5xx.** A 500 for a missing field means the server crashed instead of validating, which is a bug even if nothing else breaks.`,
        },
      ],
      whyItMatters: 'Wrong status codes are a whole bug category in the Lab. Clients rely on them: a 500 might trigger retries or a scary error page instead of "please enter an amount".',
      example: 'Sending a transfer with no amount should return 400 "amount is required". If it returns 500 Internal Server Error, file it as "Wrong status code".',
      checks: [
        q('6.2-c1', 'single', 'A request is missing a required field. Which family should the status be in?', ['2xx', '3xx', '4xx', '5xx'], 2, 'The client made the mistake: 4xx.'),
        q('6.2-c2', 'single', 'Which method should never change data?', ['GET', 'POST', 'DELETE', 'PATCH'], 0, 'GET is read-only.'),
      ],
      keyTerms: ['http-method', 'status-code'],
    },
    {
      id: '6.3',
      title: 'JSON, headers and auth tokens',
      minutes: 6,
      sections: [
        {
          heading: 'JSON',
          body: `**JSON** is the text format most APIs use:

\`\`\`json
{
  "id": 42,
  "name": "Ceramic Mug",
  "price": 2000,
  "tags": ["kitchen", "gift"],
  "inStock": true
}
\`\`\`

Objects use \`{ }\` with \`"key": value\` pairs; lists use \`[ ]\`. Values can be text (in quotes), numbers, true/false, null, objects or lists. Note that ShopLite stores money in **cents** (2000 = $20.00), which is a common and sensible design.`,
        },
        {
          heading: 'Headers and tokens',
          body: `**Headers** carry information *about* the request. The one you'll use most is authentication:

\`\`\`
Authorization: Bearer sess_bank_ben_4d81
\`\`\`

An **auth token** proves who you are. Without it, protected endpoints return **401**. With someone else's token you would act as them, so tokens are secrets. Never paste real ones into tickets. (Test tokens on staging are fine.)`,
        },
      ],
      whyItMatters: 'To test APIs in the Lab console, you\'ll read JSON responses and set an Authorization header.',
      example: 'An API returns "price": "20.00" (text) on one endpoint and "price": 2000 (number of cents) on another. The mobile app shows $0.20. Comparing JSON shapes across endpoints is a quick way to find this.',
      checks: [
        q('6.3-c1', 'single', 'In JSON, what does [ ] contain?', ['An object', 'A list', 'A comment', 'A header'], 1, 'Square brackets are lists (arrays).'),
        q('6.3-c2', 'single', 'What happens when you call a protected endpoint without a token?', ['200 OK', '401 Not signed in', '500', 'The data is shown anyway'], 1,
          'Missing authentication should give 401.'),
      ],
      keyTerms: ['json', 'auth-token'],
    },
    {
      id: '6.4',
      title: 'Testing an API without a UI',
      minutes: 9,
      sections: [
        {
          heading: 'Why bypass the UI?',
          body: `The UI often *hides* API problems. A form might stop you typing a negative amount, but the API behind it may happily accept one. Attackers and other clients don't use your form. They call the API directly. So testers call it directly too, with tools like **Postman**, **curl**, or the Lab's API console.`,
        },
        {
          heading: 'What to check for each endpoint',
          body: `1. **Happy path**: correct request → 2xx and the right JSON.
2. **Validation**: missing fields, wrong types, negative or huge numbers → 4xx with a helpful message.
3. **Auth**: no token → 401; someone else's resource → 403 or 404.
4. **Data**: after a successful POST/PATCH, does a GET (or the database) show the change?
5. **Consistency**: does the API return the same values the UI shows and the database holds?`,
        },
        {
          heading: 'A quick API test plan',
          body: `For **POST /api/transfers**:

| Body | Expected |
|---|---|
| valid amount 50 | 201, balance down $50 |
| no amount | 400 |
| amount "abc" | 400 |
| amount -50 | 400 |
| amount = full balance | 201 |
| amount > balance | 400 "Insufficient funds" |
| toAccountNumber = own source account | 400 |`,
        },
      ],
      whyItMatters: 'API tickets in the Lab have no UI at all. You get the console and the endpoint, as in many real QA jobs.',
      example: 'Using the API console, a tester sends {"amount": -50} to POST /api/transfers. It returns 201, and money moves from the recipient to the sender. The UI blocked negative numbers, so nobody had noticed.',
      widget: {
        kind: 'apiConsole',
        id: 'w-api-console',
        title: 'Mini API console',
        instructions: 'Send real requests to the practice apps\' mock API. Try GET /api/products?q=mug on ShopLite, then POST /api/transfers on BankLite with and without an amount.',
      },
      checks: [
        q('6.4-c1', 'single', 'Why test an API directly when the UI already blocks bad input?', [
          'You shouldn\'t',
          'Other clients and attackers can call the API without the UI, so the server must enforce the rules too',
          'It is faster to type',
          'The UI is always wrong',
        ], 1, 'UI validation is a convenience; server validation is the protection.'),
        q('6.4-c2', 'single', 'After a POST returns 201, how do you confirm the data really changed?', [
          'Trust the 201',
          'Read it back with a GET, or check the database',
          'Look at the page colour',
          'Send the POST again',
        ], 1, 'Verify the effect, not just the status.'),
      ],
      keyTerms: [],
    },
  ],
  quiz: {
    id: 'quiz-m6',
    passMark: 70,
    questions: [
      q('m6-q1', 'scenario', 'Sending a transfer with a missing amount should return which status code family?', ['2xx', '3xx', '4xx', '5xx'], 2,
        'The client sent bad input: 4xx (usually 400).'),
      q('m6-q2', 'single', 'Which method creates a new resource?', ['GET', 'POST', 'DELETE', 'HEAD'], 1, 'POST creates.'),
      q('m6-q3', 'single', 'What does a 500 status mean?', ['Success', 'The client sent bad data', 'The server failed', 'Not found'], 2, '5xx = server error.'),
      q('m6-q4', 'multi', 'For POST /api/transfers, which are good negative tests? (Choose all that apply.)', [
        'Amount missing', 'Amount -50', 'Amount "abc"', 'A valid $20 transfer',
      ], [0, 1, 2], 'The valid transfer is the happy path.'),
      q('m6-q5', 'single', 'Which header usually carries an auth token?', ['Content-Type', 'Authorization', 'Accept', 'User-Agent'], 1, 'Authorization: Bearer <token>.'),
      q('m6-q6', 'scenario', 'The UI blocks negative amounts, but POST /api/transfers with amount -50 returns 201. Which category fits best?', [
        'UI/Layout', 'Security/Permissions (server-side validation missing)', 'Performance', 'Accessibility',
      ], 1, 'Anyone can call the API directly, so missing server validation is a security problem.'),
      q('m6-q7', 'single', 'In {"price": 2000}, what type is the value?', ['Text', 'Number', 'List', 'Boolean'], 1, 'No quotes: it\'s a number.'),
      q('m6-q8', 'single', 'A GET request changed data in the database. Is that OK?', ['Yes', 'No: GET should only read', 'Only on Mondays', 'Only for admins'], 1,
        'GET must be safe to repeat without side effects.'),
    ],
  },
}
