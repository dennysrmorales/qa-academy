import type { Module } from '../../types'
import { q } from '../helpers'

export const m5: Module = {
  id: 'm5',
  order: 5,
  title: 'How the web works',
  summary: 'Client, server and database; HTTP requests and responses; DevTools for testers.',
  unlocksText: 'The skills behind the Lab\'s Network panel',
  unlocksTickets: [],
  lessons: [
    {
      id: '5.1',
      title: 'Client, server and database',
      minutes: 6,
      sections: [
        {
          heading: 'Three layers',
          body: `Almost every web app has three layers:

- **Client**: what the user sees, a web page running in the browser. It shows data and sends requests.
- **Server** (backend/API): receives requests, applies business rules ("is there enough money?"), and talks to the database.
- **Database**: stores data permanently: users, orders, balances.

When you click **Send** in a banking app: the client sends a request → the server checks the rules and updates the database → the server sends back a response → the client shows "Sent!".`,
        },
        {
          heading: 'Why testers care about layers',
          body: `A bug can live in any layer, and each one looks different:

- **UI bug**: the data is right but displayed wrong (wrong label, stale total).
- **API bug**: wrong rule, wrong status code, missing validation.
- **Data bug**: the server says "saved" but the database didn't change.

The screen alone can't tell you which. That's why the Lab gives you a Network panel (to see requests) and a DB viewer (to see stored data).`,
        },
      ],
      whyItMatters: 'Saying "the UI shows success, but the API returned 500 and the DB row is unchanged" makes you look senior, and it saves developers hours.',
      example:
        'SignUp\'s profile page says "Saved" after you change your city. Reload: the old city is back. The DB viewer shows users.city unchanged. It\'s a data-layer bug, and your report can say so.',
      checks: [
        q('5.1-c1', 'single', 'Which layer applies business rules like "enough balance"?', ['Client', 'Server', 'Database', 'Browser cache'], 1,
          'The server enforces rules. The client can check too, but the server must.'),
        q('5.1-c2', 'single', 'The page shows the right number, but the database has the wrong one. Where is the bug most likely?', ['UI', 'Server or data layer', 'The monitor', 'Nowhere'], 1,
          'Wrong stored data points to the server or data layer.'),
      ],
      keyTerms: ['client', 'server', 'database'],
    },
    {
      id: '5.2',
      title: 'HTTP requests and responses',
      minutes: 8,
      sections: [
        {
          heading: 'A request',
          body: `The client and server talk using **HTTP**. A request has:

- a **method**: GET (read), POST (create), PUT/PATCH (update), DELETE
- a **URL**: \`https://staging.banklite.test/api/transfers\`
- **headers**: extra information, such as who you are (cookie or token)
- an optional **body**: the data, usually JSON

\`\`\`
POST /api/transfers
{ "fromAccountId": 1, "toAccountNumber": "4402-2001", "amount": 50 }
\`\`\``,
        },
        {
          heading: 'A response',
          body: `The server answers with:

- a **status code**: 200 OK, 201 Created, 400 Bad Request, 401 Not signed in, 404 Not Found, 500 Server Error
- headers
- a body, usually JSON: \`{ "status": "completed", "newBalance": 120000 }\``,
        },
        {
          heading: 'Cookies and sessions',
          body: `HTTP doesn't remember anything between requests. To stay logged in, the server creates a **session** and gives the browser a **cookie** (e.g. \`sid=abc123\`). The browser sends the cookie with every request, so the server knows it's you. When you log out, the server should delete the session. If it doesn't, or the page is shown from cache, logged-out users may still see private data.`,
        },
      ],
      whyItMatters: 'Every Lab app action appears as an HTTP request in the Network panel. Reading them is how you find API-layer bugs.',
      example: 'A transfer form says "Sent!" but the request to POST /api/transfers shows status 500. The UI ignored the error. That\'s two bugs: the failure and the misleading message.',
      widget: {
        kind: 'requestStepper',
        id: 'w-request',
        title: 'Follow a request',
        instructions: 'Step through what happens when you press "Send" in BankLite: browser → server → database → response.',
      },
      checks: [
        q('5.2-c1', 'single', 'Which method is used to read data?', ['GET', 'POST', 'DELETE', 'PATCH'], 0, 'GET reads without changing anything.'),
        q('5.2-c2', 'single', 'What keeps you logged in between requests?', ['The URL', 'A session cookie or token sent with each request', 'The page title', 'Nothing'], 1,
          'The cookie or token links each request to your session.'),
      ],
      keyTerms: ['http', 'cookie', 'session'],
    },
    {
      id: '5.3',
      title: 'Browser DevTools for testers',
      minutes: 7,
      sections: [
        {
          heading: 'Opening DevTools',
          body: `Every browser has built-in **DevTools** (F12, or right-click → Inspect). Three tabs matter most for testers:`,
        },
        {
          heading: 'Console, Network, Elements',
          body: `- **Console**: shows JavaScript errors. A red error when you click a button is great evidence for a bug report.
- **Network**: lists every request the page makes: method, URL, status, timing, request and response bodies. Use it to check that "Saved!" really got a 200, or that the right data was sent.
- **Elements**: the page's HTML and CSS. Useful for checking labels, hidden fields, and why something looks wrong.

The Lab's **Network panel** works like the real Network tab, and you can attach any request to a bug report as evidence with one click.`,
        },
        {
          heading: 'A tester\'s habit',
          body: `Keep the Network panel open while you test. After every important action, glance at the newest request: right method? right data sent? 2xx status? response matches the screen? It takes a second and finds bugs nobody else will.`,
        },
      ],
      whyItMatters: 'Attaching network evidence earns a bonus in Lab report scoring. In real jobs it turns "it didn\'t work" into a bug a developer can fix in minutes.',
      example: 'In ShopLite, the cart total looks wrong after applying SAVE10. The Network panel shows GET /api/cart returning two discount entries, which shows exactly where the double discount comes from.',
      checks: [
        q('5.3-c1', 'single', 'Where would you check what status code a request returned?', ['Console', 'Network', 'Elements', 'Settings'], 1, 'The Network tab lists every request with its status.'),
        q('5.3-c2', 'single', 'A button does nothing when clicked. Which tab might show a JavaScript error?', ['Console', 'Network', 'Elements', 'None'], 0,
          'JavaScript errors appear in the Console.'),
      ],
      keyTerms: ['devtools'],
    },
  ],
  quiz: {
    id: 'quiz-m5',
    passMark: 70,
    questions: [
      q('m5-q1', 'scenario', 'The page shows "Saved!" but the Network panel shows a 500 response. What does that tell you?', [
        'Everything is fine',
        'The save failed on the server, and the UI wrongly shows success',
        'The network is slow',
        'The database is full',
      ], 1, 'A 5xx means the server failed. The UI should not claim success.'),
      q('m5-q2', 'order', 'Order what happens when you press "Send".', ['Server updates the database', 'Client shows the result', 'Browser sends the request', 'Server sends the response'], [2, 0, 3, 1],
        'Request → server/database → response → UI.'),
      q('m5-q3', 'single', 'Which status code means "created successfully"?', ['200', '201', '404', '500'], 1, '201 Created is common after a POST.'),
      q('m5-q4', 'single', 'What is a cookie used for in login?', [
        'Storing the page\'s colours',
        'Letting the browser send a session ID with each request so the server knows who you are',
        'Speeding up the network',
        'Encrypting the database',
      ], 1, 'The session cookie identifies you to the server.'),
      q('m5-q5', 'single', 'Which tab lets you inspect a button\'s HTML label?', ['Elements', 'Network', 'Console', 'Sources'], 0, 'Elements shows the HTML and CSS.'),
      q('m5-q6', 'multi', 'Which can a tester see in the Network tab? (Choose all that apply.)', ['Request method and URL', 'Status code', 'Response body', 'The developer\'s source code comments'], [0, 1, 2],
        'Source comments are not in network traffic.'),
      q('m5-q7', 'single', 'A request returns 401. What does that usually mean?', ['Not found', 'Not signed in / not authenticated', 'Server crashed', 'Success'], 1, '401 = authentication required.'),
      q('m5-q8', 'scenario', 'You change your city on the profile page and see "Saved". After a reload, the old city is back. Where should you look next?', [
        'The Elements tab for colours',
        'The Network response and the database row for that user',
        'The browser version',
        'Nowhere: it is fine',
      ], 1, 'Check whether the server said it saved, and whether the database actually changed.'),
    ],
  },
}
