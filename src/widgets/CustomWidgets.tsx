// Widgets with their own logic: test case writer, bug rater, request stepper, a11y finder.
import { useState } from 'react'
import { Button } from '../components/ui'

type Done = { onDone(): void }

// ---------- 3.4 Test case writer ----------

type TC = { title: string; pre: string; steps: string; expected: string }
const emptyTc = (): TC => ({ title: '', pre: '', steps: '', expected: '' })

function tcChecks(tc: TC) {
  const steps = tc.steps.split('\n').map((s) => s.trim()).filter(Boolean)
  const exp = tc.expected.trim()
  return [
    { label: 'Specific title (4+ words)', ok: tc.title.trim().split(/\s+/).filter(Boolean).length >= 4 },
    { label: 'Preconditions filled in', ok: tc.pre.trim().length >= 5 },
    { label: 'At least 2 steps, one per line', ok: steps.length >= 2 },
    { label: 'Expected result is specific (not "it works")', ok: exp.split(/\s+/).length >= 5 && !/^(it )?(works|should work|is fine|ok|passes)\.?$/i.test(exp) },
  ]
}

const NEGATIVE_WORDS = /(wrong|invalid|incorrect|empty|blank|missing|without|locked|error|bad|unknown|no password|not registered)/i

export function TestCaseWriter({ onDone }: Done) {
  const [cases, setCases] = useState<TC[]>([emptyTc(), emptyTc(), emptyTc()])
  const [checked, setChecked] = useState(false)
  const set = (i: number, patch: Partial<TC>) => {
    setCases((cs) => cs.map((c, j) => (j === i ? { ...c, ...patch } : c)))
    setChecked(false)
  }
  const results = cases.map(tcChecks)
  const allOk = results.every((r) => r.every((c) => c.ok))
  const hasNegative = cases.some((c) => NEGATIVE_WORDS.test(`${c.title} ${c.steps} ${c.expected}`))
  const hasHappy = cases.some((c) => !NEGATIVE_WORDS.test(`${c.title} ${c.steps}`) && /(log(ged)? ?in|success|dashboard|welcome|profile)/i.test(`${c.title} ${c.expected}`))
  const ok = allOk && hasNegative && hasHappy

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-200 bg-white p-3 text-sm">
        <p className="font-medium text-slate-900">The form under test</p>
        <div className="mt-2 grid max-w-xs gap-2 rounded-md border border-slate-200 p-3">
          <span className="text-xs text-slate-600">Email</span>
          <span className="h-7 rounded border border-slate-300" />
          <span className="text-xs text-slate-600">Password</span>
          <span className="h-7 rounded border border-slate-300" />
          <span className="rounded bg-slate-800 py-1 text-center text-xs text-white">Log in</span>
        </div>
        <p className="mt-2 text-xs text-slate-500">Valid user: anna@shoplite.test / Password1. Wrong details show "Email or password is incorrect".</p>
      </div>
      {cases.map((c, i) => (
        <fieldset key={i} className="rounded-lg border border-slate-200 bg-white p-3">
          <legend className="px-1 text-sm font-semibold text-slate-800">Test case TC-{String(i + 1).padStart(2, '0')}</legend>
          <div className="grid gap-2 md:grid-cols-2">
            <label className="text-xs font-medium text-slate-600">
              Title
              <input value={c.title} onChange={(e) => set(i, { title: e.target.value })} className="mt-1 w-full rounded border border-slate-300 px-2 py-1 text-sm" />
            </label>
            <label className="text-xs font-medium text-slate-600">
              Preconditions
              <input value={c.pre} onChange={(e) => set(i, { pre: e.target.value })} className="mt-1 w-full rounded border border-slate-300 px-2 py-1 text-sm" />
            </label>
            <label className="text-xs font-medium text-slate-600">
              Steps (one per line)
              <textarea rows={3} value={c.steps} onChange={(e) => set(i, { steps: e.target.value })} className="mt-1 w-full rounded border border-slate-300 px-2 py-1 text-sm" />
            </label>
            <label className="text-xs font-medium text-slate-600">
              Expected result
              <textarea rows={3} value={c.expected} onChange={(e) => set(i, { expected: e.target.value })} className="mt-1 w-full rounded border border-slate-300 px-2 py-1 text-sm" />
            </label>
          </div>
          {checked && (
            <ul className="mt-2 grid gap-1 text-xs sm:grid-cols-2">
              {results[i].map((r) => (
                <li key={r.label} className={r.ok ? 'text-emerald-700' : 'text-rose-700'}>
                  {r.ok ? '✓' : '✗'} {r.label}
                </li>
              ))}
            </ul>
          )}
        </fieldset>
      ))}
      <Button onClick={() => { setChecked(true); if (ok) onDone() }}>Check my test cases</Button>
      {checked && (
        <div role="status" className={`rounded-lg p-3 text-sm ${ok ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-900'}`}>
          {ok ? (
            '✓ Three solid test cases, with a happy path and a negative test.'
          ) : (
            <ul className="list-disc pl-5">
              {!allOk && <li>Fix the ✗ items above.</li>}
              {!hasHappy && <li>Include a happy path: valid details, and the user ends up logged in.</li>}
              {!hasNegative && <li>Include at least one negative test, e.g. a wrong password or an empty email.</li>}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

// ---------- 4.3 Bug rater ----------

const SAMPLE_REPORTS = [
  {
    title: 'Coupon broken',
    body: 'The coupon doesn\'t work. Please fix ASAP!!!',
    score: 1,
    why: 'No steps, no expected/actual, no environment, and "doesn\'t work" could mean anything.',
  },
  {
    title: 'SAVE10 coupon takes 20% off instead of 10% in the cart',
    body: 'Env: ShopLite staging, build 2.3.1, Chrome.\n1. Add Ceramic Mug ($20.00) to the cart\n2. Open the cart\n3. Enter SAVE10, press Apply\nExpected: discount $2.00\nActual: discount $4.00, total $16.00 + tax\nSeverity: Major · Evidence: GET /api/cart response attached',
    score: 5,
    why: 'Specific title, environment, numbered steps, exact numbers, severity and evidence.',
  },
  {
    title: 'Free shipping wrong',
    body: 'I got free shipping on a small order. Expected: no free shipping. Actual: free shipping.',
    score: 2,
    why: 'Has expected/actual, but no steps, no amounts ("small" how small?) and no environment.',
  },
  {
    title: 'Order history does not show the newest order (page 1)',
    body: 'Steps: place an order, open Order history.\nExpected: new order at the top.\nActual: it is missing; the header says 8 orders but only 7 are listed.',
    score: 4,
    why: 'Clear and reproducible. Missing the environment/build and any evidence.',
  },
]

export function BugRater({ onDone }: Done) {
  const [ratings, setRatings] = useState<Record<number, number>>({})
  const [revealed, setRevealed] = useState(false)
  const [rewrite, setRewrite] = useState('')
  const rewriteOk = rewrite.split('\n').filter((l) => l.trim()).length >= 4 && /expected/i.test(rewrite) && /actual/i.test(rewrite)
  return (
    <div className="space-y-4">
      {SAMPLE_REPORTS.map((r, i) => (
        <div key={i} className="rounded-lg border border-slate-200 bg-white p-3">
          <p className="text-sm font-semibold text-slate-900">Report {String.fromCharCode(65 + i)}: {r.title}</p>
          <pre className="mt-1 font-sans text-sm whitespace-pre-wrap text-slate-700">{r.body}</pre>
          <div className="mt-2 flex items-center gap-1" role="radiogroup" aria-label={`Rate report ${String.fromCharCode(65 + i)}`}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={ratings[i] === n}
                onClick={() => setRatings((x) => ({ ...x, [i]: n }))}
                className={`h-8 w-8 rounded-full border text-sm ${ratings[i] === n ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 hover:bg-slate-50'}`}
              >
                {n}
              </button>
            ))}
            {revealed && (
              <span className={`ml-3 text-xs ${Math.abs((ratings[i] ?? 0) - r.score) <= 1 ? 'text-emerald-700' : 'text-amber-800'}`}>
                Our rating: {r.score}/5. {r.why}
              </span>
            )}
          </div>
        </div>
      ))}
      <Button disabled={Object.keys(ratings).length < SAMPLE_REPORTS.length} onClick={() => setRevealed(true)}>
        Compare with our ratings
      </Button>
      {revealed && (
        <div className="space-y-2">
          <label htmlFor="rewrite" className="block text-sm font-medium text-slate-800">
            Now rewrite Report A (the weakest) as a good report. Include steps, Expected and Actual.
          </label>
          <textarea
            id="rewrite"
            rows={7}
            value={rewrite}
            onChange={(e) => setRewrite(e.target.value)}
            placeholder={'Title: …\nEnvironment: …\n1. …\n2. …\nExpected: …\nActual: …'}
            className="w-full rounded-lg border border-slate-300 p-2 text-sm"
          />
          <Button variant="success" disabled={!rewriteOk} onClick={onDone}>
            Done
          </Button>
          {!rewriteOk && <p className="text-xs text-slate-500">Needs at least 4 lines, including "Expected" and "Actual".</p>}
        </div>
      )}
    </div>
  )
}

// ---------- 5.2 Request stepper ----------

const STEPS = [
  { who: 'Browser', title: 'You press Send', detail: 'The BankLite page collects the form: from account 1, to 4402-2001, $50.00, memo "Dinner".' },
  {
    who: 'Browser → Server',
    title: 'The request',
    detail: 'POST https://staging.banklite.test/api/transfers\nCookie: sid=sess_…\n{ "fromAccountId": 1, "toAccountNumber": "4402-2001", "amount": 50, "memo": "Dinner" }',
  },
  { who: 'Server', title: 'Checking the rules', detail: 'Are you logged in? (session cookie) Is account 1 yours? Does 4402-2001 exist? Is $50 more than zero and no more than your balance?' },
  {
    who: 'Server → Database',
    title: 'Saving',
    detail: "UPDATE accounts SET balance_cents = balance_cents - 5000 WHERE id = 1;\nUPDATE accounts SET balance_cents = balance_cents + 5000 WHERE number = '4402-2001';\nINSERT INTO transactions … (two rows)",
  },
  { who: 'Server → Browser', title: 'The response', detail: '201 Created\n{ "status": "completed", "amount": 5000, "newBalance": 120000 }' },
  { who: 'Browser', title: 'The page updates', detail: 'The page reads the response and shows "Sent $50.00. New balance: $1,200.00". Every one of these steps can hide a bug, and the Network panel shows steps 2 and 5.' },
]

export function RequestStepper({ onDone }: Done) {
  const [i, setI] = useState(0)
  const lanes = ['Browser', 'Server', 'Database']
  const active = STEPS[i].who
  return (
    <div>
      <div className="mb-4 grid grid-cols-3 gap-2 text-center text-sm font-medium" aria-hidden>
        {lanes.map((l) => (
          <div key={l} className={`rounded-lg border p-3 transition ${active.includes(l) ? 'border-brand-500 bg-brand-50 text-brand-800' : 'border-slate-200 bg-white text-slate-500'}`}>
            {l === 'Browser' ? '🖥️' : l === 'Server' ? '⚙️' : '🗄️'} {l}
          </div>
        ))}
      </div>
      <div className="rounded-lg border border-slate-200 bg-white p-4" aria-live="polite">
        <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
          Step {i + 1} of {STEPS.length} · {STEPS[i].who}
        </p>
        <p className="mt-1 font-semibold text-slate-900">{STEPS[i].title}</p>
        <pre className="mt-2 font-mono text-xs whitespace-pre-wrap text-slate-700">{STEPS[i].detail}</pre>
      </div>
      <div className="mt-3 flex gap-2">
        <Button variant="secondary" disabled={i === 0} onClick={() => setI(i - 1)}>
          ← Back
        </Button>
        {i < STEPS.length - 1 ? (
          <Button onClick={() => { const n = i + 1; setI(n); if (n === STEPS.length - 1) onDone() }}>Next step →</Button>
        ) : (
          <Button variant="secondary" onClick={() => setI(0)}>
            Start again
          </Button>
        )}
      </div>
    </div>
  )
}

// ---------- 10.1 Accessibility finder ----------

const A11Y_PARTS = [
  { id: 'heading', problem: false, why: 'A real heading: fine.' },
  { id: 'email', problem: true, why: 'The email field only has placeholder text, no label. Screen readers may announce just "edit text", and the hint disappears as you type.' },
  { id: 'hint', problem: true, why: 'Light grey (#b8b8b8) on white has a contrast ratio of about 2:1. It needs at least 4.5:1.' },
  { id: 'checkbox', problem: false, why: 'A checkbox with a connected label: fine.' },
  { id: 'submit', problem: true, why: 'The "button" is a div with a click handler. It can\'t be reached with Tab or pressed with Enter/Space. Use a real <button>.' },
]

export function A11yFinder({ onDone }: Done) {
  const [picked, setPicked] = useState<string[]>([])
  const [checked, setChecked] = useState(false)
  const toggle = (id: string) => {
    setChecked(false)
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  }
  const ok = A11Y_PARTS.every((p) => p.problem === picked.includes(p.id))
  const ring = (id: string) => (picked.includes(id) ? 'ring-2 ring-amber-500 ring-offset-2' : 'hover:ring-2 hover:ring-slate-300 hover:ring-offset-2')
  const part = (id: string, label: string, el: React.ReactNode) => (
    <button type="button" onClick={() => toggle(id)} aria-pressed={picked.includes(id)} aria-label={`Inspect: ${label}`} className={`block w-full rounded text-left ${ring(id)}`}>
      {el}
    </button>
  )
  return (
    <div>
      <div className="max-w-sm space-y-3 rounded-xl border border-slate-300 bg-white p-5" aria-label="Sample form (not a real form)">
        {part('heading', 'heading', <h4 className="text-lg font-bold text-slate-900">Join our newsletter</h4>)}
        {part('email', 'email field', <span className="block rounded border border-slate-300 px-3 py-2 text-sm text-slate-400">Your email address</span>)}
        {part('hint', 'hint text', <span className="block text-xs" style={{ color: '#b8b8b8' }}>We send one email a week. Unsubscribe any time.</span>)}
        {part(
          'checkbox',
          'consent checkbox',
          <span className="flex items-center gap-2 text-sm text-slate-700">
            <span className="h-4 w-4 rounded border border-slate-400" /> I agree to the privacy policy
          </span>,
        )}
        {part('submit', 'subscribe button', <span className="block rounded bg-emerald-600 py-2 text-center text-sm font-medium text-white">Subscribe</span>)}
      </div>
      <p className="mt-2 text-xs text-slate-500">Selected: {picked.length} part{picked.length === 1 ? '' : 's'}</p>
      <Button className="mt-3" onClick={() => { setChecked(true); if (ok) onDone() }}>Check</Button>
      {checked && (
        <ul className="mt-3 space-y-1 text-sm">
          {A11Y_PARTS.map((p) => {
            const right = p.problem === picked.includes(p.id)
            return (
              <li key={p.id} className={right ? 'text-emerald-800' : 'text-rose-800'}>
                {right ? '✓' : '✗'} <strong>{p.id}</strong>: {p.problem ? (picked.includes(p.id) ? 'Problem found. ' : 'Missed problem. ') : picked.includes(p.id) ? 'Not a problem. ' : ''}
                {p.why}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
