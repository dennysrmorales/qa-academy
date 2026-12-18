# QA Academy

An interactive app that teaches junior QA engineering. It has two halves:

- **Learn**: 10 modules and 35 lessons. Each lesson has check questions and many have a hands-on widget. Every module has a quiz. There are also 8 SQL challenges and a glossary.
- **Lab**: a QA job simulator. It has 24 tickets for four practice apps: ShopLite, SignUp, TaskBoard and BankLite. The apps run on a fake "staging" environment with known bugs switched on. For each ticket you test the app, give a verdict and file bug reports, then get graded straight away.

The course and the practice apps run in the browser. Your progress is saved by a small local server (`server/`, Python + FastAPI) in a SQLite database at `data/qa-academy.db`, with a copy in the browser. If the server isn't running, the app keeps working and saves to the server when it's back. You can also export or import progress as JSON from Settings.

## Running it

```bash
npm install
npm run setup:server   # once: creates server/.venv and installs the Python packages (needs Python 3.11+)
npm run dev            # the app and the server together: http://localhost:5173
npm test               # app tests: API flags, UI flags, grading, server sync, page smoke tests, a full Lab flow
npm run test:server    # server tests (pytest)
npm run check:content  # validates the course content (also runs before every build)
npm run build          # content check + typecheck + production build into dist/
npm start              # build, then serve the app and the API from one server: http://127.0.0.1:8200
```

`npm run dev:web` runs only the app (progress then stays in the browser).

## The local server

- **Database:** `data/qa-academy.db` (not in Git). Back it up by copying the `data/` folder. Override the folder with `QA_DATA_DIR`.
- **Tables:** `profile`, `lessons_done`, `quiz_attempts`, `ticket_attempts`, `bug_reports`, `report_steps`, `evidence`, `badges`, `sql_challenges_done`, `widgets_done`, `drafts`. Schema changes go in `server/qa_server/db.py` as a new numbered migration.
- **API** (interactive docs at `/docs`):
  - `GET /api/progress`: your progress, built from the tables, with its `version`.
  - `PUT /api/progress`: save it, with `baseVersion` = the version your copy came from. A stale copy gets `409`, so an old tab can't overwrite newer progress.
  - `GET /api/attempts?ticket_id=QA-106`, `GET /api/stats`: read-only views, handy for API-testing practice.
  - `GET /api/health`.
- **First run:** if the server is empty and the browser has progress, the app moves it to the server once.
- **Sync logic:** `src/store/serverSync.ts`. A build without a server: set `VITE_SERVER_SYNC=off`.

## How it works

```
Practice app UI (React)  ──►  mock API (in memory, logged to the Network panel)  ──►  sql.js database
        ▲                                 ▲
  UI-layer bug flags              API/data-layer bug flags
```

- **`src/lab/db/seed.ts`**: the schema, the base seed data and named *snapshots* (extra data a ticket needs).
- **`src/lab/api/server.ts`**: a tiny router with cookies, Bearer tokens, simulated latency and a network log.
- **`src/lab/runtime.ts`**: one runtime per ticket attempt, made of the database, the API and the ticket's flags. *Reset app* rebuilds the database from the snapshot.
- **`src/apps/<app>/`**: each practice app has three files:
  - `flags.ts`: its bugs and "affected areas"
  - `api.ts`: its routes
  - `<App>App.tsx`: its UI
- **`src/lab/browser/BrowserFrame.tsx`**: the fake browser: URL bar, Back/Forward/Reload, and history state per page.
- **`src/lab/grading/grade.ts`**: grading. It always gives the same score for the same answer.
  - Standard tickets: verdict 40, identification 30, report quality 30.
  - Penalties: −10 per false positive, −5 per hint, −5 per wrong or unmarked acceptance criterion.
  - Exploratory tickets: recall × 70 + precision × 30.
- **`src/store/`**: the saved progress store, plus values worked out from it (unlocks, XP, level, badges).

## Adding content

All course content is plain TypeScript under `src/content/`. Run `npm run check:content` after any change. It checks ids, counts, question answers, the links between tickets, flags and modules, and more, and tells you exactly what is wrong.

### A lesson

Add it to the `lessons` array of its module in `src/content/modules/mN.ts`:

```ts
{
  id: '4.5',                      // "<module order>.<n>", unique
  title: 'Exploratory charters',
  minutes: 8,
  whyItMatters: 'One sentence.',
  sections: [{ heading: 'Why', body: 'Markdown text…' }],
  example: 'A short worked example.',
  checks: [q('4-5.1', 'single', 'Question?', ['A', 'B', 'C'], 1, 'Why B is right.')],
  keyTerms: ['exploratory-testing'],              // ids from glossary.ts
  widget: { kind: 'pick', id: 'w-charter', … },  // optional, see WidgetConfig in src/types.ts
}
```

Question types:
- `single` and `scenario`: the answer is one index.
- `multi`: the answer is an array of indices.
- `order`: the answer is the indices in the correct order.

A new widget *kind* needs its type added to `WidgetConfig`, and must be rendered in `src/widgets/WidgetHost.tsx`.

### A bug flag

1. Add it to the app's `flags.ts` with a category, an affected area from that app's `*_AREAS` list, and `layer: 'api' | 'ui'`.
2. Implement it behind `flags.has('XX9')`. API and data bugs go in the app's `api.ts`; UI bugs go in its UI component, using `useRuntime().flags`. With the flag off, the app must behave correctly.
3. Add an answer entry to `src/content/tickets/bugKeys.ts`: category, area, acceptable severities, keywords, explanation, and how to find it.
4. Add a test for flag on and flag off, in `src/apps/flags.api.test.ts` or `src/apps/flags.ui.test.tsx`.

### A ticket

Add it to `junior.ts`, `mid.ts` or `senior.ts` in `src/content/tickets/`. QA-102 in `junior.ts` is a full example. The key fields are:

- `appIds`, `type` (`verify | feature | customer | regression | exploratory | api | db`), `tier`, `priority`
- `bugFlags`: the flags switched on for this ticket (empty for a no-bug ticket), and `snapshot`
- `requiredModule`: the module whose quiz unlocks it. Senior tickets also need a 70+ average on 6 Mid tickets.
- `acceptanceCriteria` (feature tickets), `timeLimitMin` (exploratory), `hints` (none on Senior)
- `answerKey`:
  - `hasBug`, `verdict`
  - `bugs`, for example `[bug('SL1')]`
  - `criteria`: the expected pass or fail for each acceptance criterion
  - `explanation`, `howToFind`, `lessonLink`

Also add the ticket id to its module's `unlocksTickets` list, so the module page can show what it unlocks.

## Where this differs from the plan

- **+50 XP per badge.** Without it the maximum XP (2050) is below the Senior QA level (2200).
- **A "Data" bug category.** TB3 (deleting the wrong task) needs it, and the plan's list of categories didn't include it.
- **The Network panel is never locked.** Module 5 recommends it but doesn't require it.
- **TB1 uses a fixed simulated time zone**, so the date bug behaves the same on every machine.
