// BankLite: accounts, transfers, history and statements. All of its planted bugs are in the API.
import { useEffect, useState } from 'react'
import { AppLink, useBrowser } from '../../lab/browser/BrowserFrame'
import { useApi, useRuntime } from '../../lab/LabContext'
import { dateOnly, formatDateTime, money } from '../../lab/clock'
import { errorOf, NotFound, Spinner, useLoad } from '../common'

type Account = { id: number; name: string; number: string; balance: number }
type Txn = { id: number; amount: number; counterparty: string; memo: string; createdAt: string; balanceAfter: number }

const btn = 'rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:bg-emerald-300'
const btnGhost = 'rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm hover:bg-slate-50'

export function BankLiteApp() {
  const { pathname } = useBrowser()
  let page: React.ReactNode
  let m: RegExpMatchArray | null
  if (pathname === '/login') page = <Login />
  else if (pathname === '/') page = <Overview />
  else if ((m = pathname.match(/^\/accounts\/(\d+)$/))) page = <AccountPage id={Number(m[1])} />
  else if (pathname === '/transfer') page = <Transfer />
  else page = <NotFound />
  return (
    <div className="min-h-full bg-slate-100 font-sans text-slate-800">
      {pathname !== '/login' && <Header />}
      <div className="mx-auto max-w-3xl p-4">{page}</div>
    </div>
  )
}

function Logo() {
  return (
    <span className="flex items-center gap-2 font-bold text-white">
      <span className="grid h-7 w-7 place-items-center rounded-full bg-emerald-400 text-sm text-slate-900" aria-hidden>
        $
      </span>
      BankLite
    </span>
  )
}

function Header() {
  const api = useApi('banklite')
  const { navigate } = useBrowser()
  const me = useLoad<{ name: string }>('banklite', '/api/me')
  useEffect(() => {
    if (me.status === 401) navigate('/login', { replace: true })
  }, [me.status, navigate])
  return (
    <header className="flex items-center gap-4 bg-slate-900 px-4 py-3 text-sm">
      <AppLink to="/">
        <Logo />
      </AppLink>
      <nav className="flex gap-3 text-slate-300">
        <AppLink to="/" className="hover:text-white">
          Accounts
        </AppLink>
        <AppLink to="/transfer" className="hover:text-white">
          Send money
        </AppLink>
      </nav>
      <span className="ml-auto text-slate-400">{me.data?.name}</span>
      <button
        type="button"
        className="rounded border border-slate-600 px-2 py-1 text-xs text-slate-200 hover:bg-slate-800"
        onClick={async () => {
          await api('POST', '/api/logout')
          navigate('/login')
        }}
      >
        Log out
      </button>
    </header>
  )
}

function Login() {
  const api = useApi('banklite')
  const { navigate } = useBrowser()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  return (
    <div className="mx-auto mt-6 max-w-sm overflow-hidden rounded-2xl bg-white shadow ring-1 ring-slate-200">
      <div className="bg-slate-900 px-6 py-5">
        <Logo />
        <p className="mt-1 text-xs text-slate-400">Sign in with your SignUp account</p>
      </div>
      <form
        className="space-y-3 p-6"
        onSubmit={async (e) => {
          e.preventDefault()
          const r = await api('POST', '/api/login', { email, password })
          if (r.status < 300) navigate('/')
          else setError(errorOf(r))
        }}
      >
        <div>
          <label htmlFor="bl-email" className="mb-1 block text-sm font-medium">
            Email
          </label>
          <input id="bl-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label htmlFor="bl-pw" className="mb-1 block text-sm font-medium">
            Password
          </label>
          <input id="bl-pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        <button type="submit" className={`${btn} w-full`}>
          Sign in
        </button>
      </form>
    </div>
  )
}

function Overview() {
  const { data } = useLoad<{ accounts: Account[] }>('banklite', '/api/accounts')
  if (!data) return <Spinner />
  const total = data.accounts.reduce((s, a) => s + a.balance, 0)
  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between">
        <div>
          <p className="text-sm text-slate-500">Total balance</p>
          <p className="text-3xl font-bold">{money(total)}</p>
        </div>
        <AppLink to="/transfer" className={btn}>
          Send money
        </AppLink>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {data.accounts.map((a) => (
          <li key={a.id}>
            <AppLink to={`/accounts/${a.id}`} className="block rounded-xl bg-white p-4 ring-1 ring-slate-200 hover:ring-emerald-400">
              <p className="text-sm font-medium">{a.name}</p>
              <p className="font-mono text-xs text-slate-500">{a.number}</p>
              <p className="mt-3 text-2xl font-semibold">{money(a.balance)}</p>
            </AppLink>
          </li>
        ))}
      </ul>
    </div>
  )
}

function lastMonths(n: number) {
  const out: string[] = []
  const d = new Date()
  d.setDate(1)
  for (let i = 0; i < n; i++) {
    out.push(dateOnly(d).slice(0, 7))
    d.setMonth(d.getMonth() - 1)
  }
  return out
}

function AccountPage({ id }: { id: number }) {
  const { data, status } = useLoad<{ account: Account; transactions: Txn[] }>('banklite', `/api/accounts/${id}/transactions`)
  if (status === 404) return <NotFound />
  if (!data) return <Spinner />
  const a = data.account
  return (
    <div className="space-y-4">
      <AppLink to="/" className="text-sm text-emerald-700 underline">
        ← Accounts
      </AppLink>
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl bg-white p-4 ring-1 ring-slate-200">
        <div>
          <h1 className="text-lg font-semibold">{a.name}</h1>
          <p className="font-mono text-xs text-slate-500">{a.number}</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-slate-500">Available balance</p>
          <p className="text-2xl font-bold">{money(a.balance)}</p>
        </div>
      </div>
      <section className="rounded-xl bg-white ring-1 ring-slate-200">
        <h2 className="border-b border-slate-200 px-4 py-3 font-semibold">Activity</h2>
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-slate-500">
            <tr>
              <th className="px-4 py-2 font-medium">Date</th>
              <th className="px-2 py-2 font-medium">Description</th>
              <th className="px-2 py-2 text-right font-medium">Amount</th>
              <th className="px-4 py-2 text-right font-medium">Balance</th>
            </tr>
          </thead>
          <tbody>
            {data.transactions.map((t) => (
              <tr key={t.id} className="border-t border-slate-100">
                <td className="px-4 py-2 text-xs whitespace-nowrap text-slate-500">{formatDateTime(t.createdAt)}</td>
                <td className="px-2 py-2">
                  {t.counterparty}
                  {t.memo && <span className="block text-xs text-slate-500">{t.memo}</span>}
                </td>
                <td className={`px-2 py-2 text-right font-medium tabular-nums ${t.amount < 0 ? 'text-slate-800' : 'text-emerald-700'}`}>
                  {t.amount > 0 ? '+' : ''}
                  {money(t.amount)}
                </td>
                <td className="px-4 py-2 text-right text-slate-500 tabular-nums">{money(t.balanceAfter)}</td>
              </tr>
            ))}
            {data.transactions.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-4 text-center text-slate-500">
                  No activity yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
      <Statement accountId={a.id} />
    </div>
  )
}

function Statement({ accountId }: { accountId: number }) {
  const api = useApi('banklite')
  const months = lastMonths(4)
  const [month, setMonth] = useState(months[1])
  const [stmt, setStmt] = useState<{ month: string; openingBalance: number; closingBalance: number; transactions: Txn[]; csv: string } | null>(null)
  const [error, setError] = useState('')
  const load = async () => {
    const r = await api('GET', `/api/accounts/${accountId}/statement?month=${month}`)
    if (r.status < 300) {
      setStmt(r.body as typeof stmt)
      setError('')
    } else setError(errorOf(r))
  }
  return (
    <section className="space-y-3 rounded-xl bg-white p-4 ring-1 ring-slate-200">
      <h2 className="font-semibold">
        Monthly statement <span className="ml-1 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">NEW</span>
      </h2>
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="stmt-month" className="text-sm">
          Month
        </label>
        <select id="stmt-month" value={month} onChange={(e) => setMonth(e.target.value)} className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm">
          {months.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
        <button type="button" className={btnGhost} onClick={load}>
          Preview statement
        </button>
        {stmt && (
          <a
            className={btn}
            href={`data:text/csv;charset=utf-8,${encodeURIComponent(stmt.csv)}`}
            download={`banklite-statement-${stmt.month}.csv`}
          >
            Download CSV
          </a>
        )}
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}
      {stmt && (
        <div className="text-sm">
          <p className="text-slate-600">
            Opening balance <strong>{money(stmt.openingBalance)}</strong> · Closing balance <strong>{money(stmt.closingBalance)}</strong> · {stmt.transactions.length}{' '}
            transaction{stmt.transactions.length === 1 ? '' : 's'}
          </p>
          <pre className="mt-2 max-h-48 overflow-auto rounded-lg bg-slate-50 p-3 font-mono text-xs ring-1 ring-slate-200">{stmt.csv}</pre>
        </div>
      )}
    </section>
  )
}

function Transfer() {
  const api = useApi('banklite')
  const { flags } = useRuntime()
  const { data } = useLoad<{ accounts: Account[] }>('banklite', '/api/accounts')
  const [step, setStep] = useState<'form' | 'review' | 'done'>('form')
  const [from, setFrom] = useState<number | null>(null)
  const [to, setTo] = useState('')
  const [amount, setAmount] = useState('')
  const [memo, setMemo] = useState('')
  const [formError, setFormError] = useState('')
  const [result, setResult] = useState<{ ok: boolean; text: string; newBalance?: number } | null>(null)
  const [busy, setBusy] = useState(false)
  if (!data) return <Spinner />
  const fromId = from ?? data.accounts[0]?.id
  const fromAcct = data.accounts.find((a) => a.id === fromId)

  const review = () => {
    const n = Number(amount)
    // The form blocks zero and negative amounts. (The API is supposed to check too.)
    if (!amount.trim() || Number.isNaN(n) || n <= 0) return setFormError('Enter an amount greater than $0.00')
    if (!/^\d+(\.\d{1,2})?$/.test(amount.trim())) return setFormError('Use at most 2 decimal places')
    if (!to.trim()) return setFormError('Enter the recipient account number')
    setFormError('')
    setStep('review')
  }

  // BL8: the busy state was dropped, so Send stays clickable and shows no "Sending…" while the slow request runs.
  const showBusy = busy && !flags.has('BL8')
  const send = async () => {
    setBusy(true)
    const r = await api('POST', '/api/transfers', { fromAccountId: fromId, toAccountNumber: to.trim(), amount: Number(amount), memo })
    setBusy(false)
    if (r.status < 300) {
      const b = r.body as { newBalance: number }
      setResult({ ok: true, text: `Sent ${money(Math.round(Number(amount) * 100))} to ${to.trim()}.`, newBalance: b.newBalance })
    } else {
      setResult({ ok: false, text: r.status >= 500 ? 'Something went wrong. Please try again later.' : errorOf(r) })
    }
    setStep('done')
  }

  if (step === 'done' && result) {
    return (
      <div className="mx-auto max-w-md rounded-2xl bg-white p-6 text-center ring-1 ring-slate-200">
        <p className="text-4xl" aria-hidden>
          {result.ok ? '✅' : '⚠️'}
        </p>
        <h1 className="mt-2 text-xl font-semibold">{result.ok ? 'Transfer complete' : 'Transfer failed'}</h1>
        <p className="mt-1 text-sm text-slate-600" role="status">
          {result.text}
        </p>
        {result.newBalance !== undefined && (
          <p className="mt-3 text-sm">
            New balance in {fromAcct?.name}: <strong>{money(result.newBalance)}</strong>
          </p>
        )}
        <div className="mt-5 flex justify-center gap-2">
          <AppLink to={`/accounts/${fromId}`} className={btnGhost}>
            View activity
          </AppLink>
          <button
            type="button"
            className={btn}
            onClick={() => {
              setStep('form')
              setResult(null)
              setAmount('')
              setMemo('')
            }}
          >
            New transfer
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-md rounded-2xl bg-white p-6 ring-1 ring-slate-200">
      <h1 className="mb-4 text-xl font-semibold">{step === 'form' ? 'Send money' : 'Check your transfer'}</h1>
      {step === 'form' ? (
        <form
          className="space-y-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            // BL7: with no real submit button, pressing Enter does not continue either.
            if (!flags.has('BL7')) review()
          }}
        >
          <div>
            <label htmlFor="tr-from" className="mb-1 block text-sm font-medium">
              From
            </label>
            <select id="tr-from" value={fromId} onChange={(e) => setFrom(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              {data.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.number}) · {money(a.balance)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="tr-to" className="mb-1 block text-sm font-medium">
              To account number
            </label>
            <input id="tr-to" value={to} onChange={(e) => setTo(e.target.value)} placeholder="4402-0000" className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm" />
          </div>
          <div>
            <label htmlFor="tr-amount" className="mb-1 block text-sm font-medium">
              Amount ($)
            </label>
            <input
              id="tr-amount"
              type="number"
              inputMode="decimal"
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <div className="mb-1 flex justify-between">
              <label htmlFor="tr-memo" className="text-sm font-medium">
                Memo <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <span className="text-xs text-slate-400 tabular-nums">{memo.length}/80</span>
            </div>
            <input id="tr-memo" value={memo} maxLength={80} onChange={(e) => setMemo(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          {formError && (
            <p role="alert" className="text-sm text-red-700">
              {formError}
            </p>
          )}
          {flags.has('BL7') ? (
            // BL7: a styled <div> instead of a <button>. It works with a mouse, but Tab skips it and Enter does nothing.
            <div className={`${btn} w-full cursor-pointer text-center`} onClick={review}>
              Review transfer
            </div>
          ) : (
            <button type="submit" className={`${btn} w-full`}>
              Review transfer
            </button>
          )}
        </form>
      ) : (
        <div className="space-y-4">
          <dl className="space-y-2 rounded-lg bg-slate-50 p-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">From</dt>
              <dd>
                {fromAcct?.name} ({fromAcct?.number})
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">To</dt>
              <dd className="font-mono">{to.trim()}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Amount</dt>
              <dd className="font-semibold">{money(Math.round(Number(amount) * 100))}</dd>
            </div>
            {memo && (
              <div className="flex justify-between">
                <dt className="text-slate-500">Memo</dt>
                <dd>{memo}</dd>
              </div>
            )}
          </dl>
          <div className="flex gap-2">
            <button type="button" className={btnGhost} onClick={() => setStep('form')}>
              Back
            </button>
            <button type="button" className={`${btn} flex-1`} onClick={send} disabled={showBusy}>
              {showBusy ? 'Sending…' : 'Send'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
