// SignUp / Login: the account service. SU3 (errors under the wrong field) and SU4 (Back after logout) live here.
import { useEffect, useState } from 'react'
import { AppLink, useBrowser } from '../../lab/browser/BrowserFrame'
import { useApi, useRuntime } from '../../lab/LabContext'
import { formatDateTime } from '../../lab/clock'
import { errorOf, fieldErrorsOf, NotFound, Spinner, useLoad } from '../common'
import { MAX_AVATAR_BYTES, PASSWORD_RULE_TEXT } from './flags'

type Profile = { id: number; email: string; fullName: string; phone: string; city: string; avatar: string | null; memberSince: string }

const btn = 'w-full rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:bg-teal-300'
const input = (err?: string) => `w-full rounded-lg border px-3 py-2 text-sm ${err ? 'border-red-500 bg-red-50' : 'border-gray-300'}`

export function SignUpApp() {
  const { pathname } = useBrowser()
  let page: React.ReactNode
  if (pathname === '/') page = <Landing />
  else if (pathname === '/register') page = <Register />
  else if (pathname === '/login') page = <Login />
  else if (pathname === '/profile') page = <ProfilePage />
  else if (pathname === '/forgot') page = <Forgot />
  else if (pathname === '/reset') page = <Reset />
  else if (pathname === '/mailbox') page = <Mailbox />
  else page = <NotFound />
  return (
    <div className="flex min-h-full flex-col bg-gradient-to-b from-teal-50 to-white font-sans text-gray-800">
      <header className="flex items-center justify-between px-5 py-3">
        <AppLink to="/" className="flex items-center gap-2 text-lg font-bold text-teal-800">
          <span className="grid h-7 w-7 place-items-center rounded-md bg-teal-700 text-sm text-white" aria-hidden>
            ✦
          </span>
          SignUp
        </AppLink>
        <span className="text-xs text-gray-500">One account for every Lite app</span>
      </header>
      <main className="flex flex-1 justify-center px-4 py-6">
        <div className="w-full max-w-md">{page}</div>
      </main>
      <footer className="flex justify-center gap-4 border-t border-gray-200 p-3 text-[11px] text-gray-400">
        <span>SignUp · staging</span>
        <AppLink to="/mailbox" className="underline hover:text-gray-600">
          Staging mailbox
        </AppLink>
      </footer>
    </div>
  )
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-gray-200">{children}</div>
}

function Landing() {
  return (
    <Card>
      <h1 className="text-2xl font-bold">Welcome to SignUp</h1>
      <p className="mt-1 text-sm text-gray-600">Create one account and use it in ShopLite, TaskBoard and BankLite.</p>
      <div className="mt-6 space-y-2">
        <AppLink to="/register" className={`${btn} block text-center`}>
          Create account
        </AppLink>
        <AppLink to="/login" className="block w-full rounded-lg border border-gray-300 px-4 py-2 text-center text-sm font-medium hover:bg-gray-50">
          Log in
        </AppLink>
      </div>
    </Card>
  )
}

const REG_FIELDS = ['fullName', 'email', 'password', 'confirmPassword'] as const

function Register() {
  const api = useApi('signup')
  const { flags } = useRuntime()
  const { navigate } = useBrowser()
  const [form, setForm] = useState({ fullName: '', email: '', password: '', confirmPassword: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  // SU3: each error is drawn under the field *above* the one it belongs to.
  const errorFor = (field: (typeof REG_FIELDS)[number]) => {
    if (!flags.has('SU3')) return errors[field]
    const i = REG_FIELDS.indexOf(field)
    return errors[REG_FIELDS[(i + 1) % REG_FIELDS.length]]
  }

  const submit = async () => {
    setBusy(true)
    const r = await api('POST', '/api/register', form)
    setBusy(false)
    if (r.status < 300) navigate('/profile?welcome=1')
    else setErrors(fieldErrorsOf(r))
  }
  const row = (k: (typeof REG_FIELDS)[number], label: string, type = 'text', help?: string) => {
    const err = errorFor(k)
    return (
      <div>
        <label htmlFor={`reg-${k}`} className="mb-1 block text-sm font-medium">
          {label}
        </label>
        {help && <p className="mb-1 text-xs text-gray-500">{help}</p>}
        <input
          id={`reg-${k}`}
          type={type}
          value={form[k]}
          onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))}
          aria-invalid={!!err}
          aria-describedby={err ? `reg-${k}-err` : undefined}
          className={input(err)}
          autoComplete="off"
        />
        {err && (
          <p id={`reg-${k}-err`} className="mt-1 text-xs text-red-700">
            {err}
          </p>
        )}
      </div>
    )
  }
  return (
    <Card>
      <h1 className="mb-4 text-xl font-bold">Create your account</h1>
      <form
        noValidate
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        {row('fullName', 'Full name')}
        {row('email', 'Email', 'email')}
        {row('password', 'Password', 'password', PASSWORD_RULE_TEXT)}
        {row('confirmPassword', 'Confirm password', 'password')}
        <button type="submit" className={btn} disabled={busy}>
          {busy ? 'Creating…' : 'Create account'}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-gray-600">
        Already have an account?{' '}
        <AppLink to="/login" className="font-medium text-teal-700 underline">
          Log in
        </AppLink>
      </p>
    </Card>
  )
}

function Login() {
  const api = useApi('signup')
  const { navigate, query } = useBrowser()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const submit = async () => {
    const r = await api('POST', '/api/login', { email, password })
    if (r.status < 300) navigate('/profile')
    else setError(errorOf(r))
  }
  return (
    <Card>
      <h1 className="mb-4 text-xl font-bold">Log in</h1>
      {query.get('expired') && <p className="mb-3 rounded-lg bg-amber-50 p-2 text-sm text-amber-900">Please log in to continue.</p>}
      {query.get('reset') && <p className="mb-3 rounded-lg bg-teal-50 p-2 text-sm text-teal-900">Password changed. Log in with your new password.</p>}
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <div>
          <label htmlFor="login-email" className="mb-1 block text-sm font-medium">
            Email
          </label>
          <input id="login-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={input()} />
        </div>
        <div>
          <label htmlFor="login-pw" className="mb-1 block text-sm font-medium">
            Password
          </label>
          <input id="login-pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} className={input()} />
        </div>
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        <button type="submit" className={btn}>
          Log in
        </button>
      </form>
      <div className="mt-4 flex justify-between text-sm">
        <AppLink to="/forgot" className="text-teal-700 underline">
          Forgot password?
        </AppLink>
        <AppLink to="/register" className="text-teal-700 underline">
          Create account
        </AppLink>
      </div>
    </Card>
  )
}

function ProfilePage() {
  const api = useApi('signup')
  const { flags } = useRuntime()
  const { navigate, navType, entryState, setEntryState, query } = useBrowser()
  const cached = entryState.profile as Profile | undefined
  // SU4: when you come Back to this page, the cached copy is shown without asking the server.
  const useCache = flags.has('SU4') && navType === 'back' && !!cached
  const [profile, setProfile] = useState<Profile | null>(useCache ? cached! : null)
  const [form, setForm] = useState({ fullName: cached?.fullName ?? '', phone: cached?.phone ?? '', city: cached?.city ?? '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saved, setSaved] = useState(false)
  const [avatarMsg, setAvatarMsg] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => {
    if (useCache) return
    void api('GET', '/api/account/me').then((r) => {
      if (r.status === 401) {
        navigate('/login?expired=1', { replace: true })
        return
      }
      const p = r.body as Profile
      setProfile(p)
      setForm({ fullName: p.fullName, phone: p.phone, city: p.city })
      setEntryState({ profile: p })
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!profile) return <Spinner />

  const save = async () => {
    setSaved(false)
    const r = await api('PUT', '/api/account/profile', form)
    if (r.status < 300) {
      const p = (r.body as { profile: Profile }).profile
      setProfile(p)
      setEntryState({ profile: p })
      setErrors({})
      setSaved(true)
    } else setErrors(fieldErrorsOf(r))
  }

  const upload = async (file: File | undefined) => {
    if (!file) return
    setAvatarMsg(null)
    if (file.size > MAX_AVATAR_BYTES) {
      setAvatarMsg({ ok: false, text: 'Images must be 1 MB or smaller' })
      return
    }
    const dataUrl = await new Promise<string>((res, rej) => {
      const fr = new FileReader()
      fr.onload = () => res(String(fr.result))
      fr.onerror = () => rej(fr.error)
      fr.readAsDataURL(file)
    })
    const r = await api('POST', '/api/account/avatar', { dataUrl, size: file.size, type: file.type, fileName: file.name })
    if (r.status < 300) {
      const p = (r.body as { profile: Profile }).profile
      setProfile(p)
      setEntryState({ profile: p })
      setAvatarMsg({ ok: true, text: 'Photo updated.' })
    } else setAvatarMsg({ ok: false, text: errorOf(r) })
  }

  const logout = async () => {
    await api('POST', '/api/logout')
    navigate('/login')
  }

  const initials = profile.fullName
    .split(' ')
    .map((s) => s[0])
    .join('')
    .slice(0, 2)
  return (
    <Card>
      {query.get('welcome') && <p className="mb-4 rounded-lg bg-teal-50 p-2 text-sm text-teal-900">🎉 Account created. Welcome!</p>}
      <div className="flex items-center gap-4">
        {profile.avatar ? (
          <img src={profile.avatar} alt="Your profile photo" className="h-16 w-16 rounded-full object-cover ring-2 ring-teal-100" />
        ) : (
          <span className="grid h-16 w-16 place-items-center rounded-full bg-teal-100 text-xl font-bold text-teal-800" aria-hidden>
            {initials}
          </span>
        )}
        <div className="flex-1">
          <h1 className="text-xl font-bold">{profile.fullName}</h1>
          <p className="text-sm text-gray-600">{profile.email}</p>
          <p className="text-xs text-gray-400">Member since {formatDateTime(profile.memberSince)}</p>
        </div>
        <button type="button" onClick={logout} className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-50">
          Log out
        </button>
      </div>

      <div className="mt-5 rounded-lg bg-gray-50 p-3">
        <label htmlFor="avatar" className="block text-sm font-medium">
          Profile photo
        </label>
        <p className="mb-2 text-xs text-gray-500">PNG or JPG, up to 1 MB.</p>
        <input id="avatar" type="file" accept="image/png,image/jpeg" onChange={(e) => upload(e.target.files?.[0])} className="text-xs" />
        {profile.avatar && (
          <button
            type="button"
            className="ml-2 text-xs text-gray-500 underline"
            onClick={async () => {
              const r = await api('DELETE', '/api/account/avatar')
              if (r.status < 300) setProfile((r.body as { profile: Profile }).profile)
            }}
          >
            Remove photo
          </button>
        )}
        {avatarMsg && <p className={`mt-1 text-xs ${avatarMsg.ok ? 'text-teal-700' : 'text-red-700'}`}>{avatarMsg.text}</p>}
      </div>

      <form
        className="mt-5 space-y-3"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <h2 className="font-semibold">Your details</h2>
        {(
          [
            ['fullName', 'Full name'],
            ['phone', 'Phone'],
            ['city', 'City'],
          ] as const
        ).map(([k, label]) => (
          <div key={k}>
            <label htmlFor={`pf-${k}`} className="mb-1 block text-sm font-medium">
              {label}
            </label>
            <input
              id={`pf-${k}`}
              value={form[k]}
              onChange={(e) => {
                setForm((f) => ({ ...f, [k]: e.target.value }))
                setSaved(false)
              }}
              className={input(errors[k])}
            />
            {errors[k] && <p className="mt-1 text-xs text-red-700">{errors[k]}</p>}
          </div>
        ))}
        <div className="flex items-center gap-3">
          <button type="submit" className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800">
            Save changes
          </button>
          {saved && (
            <span role="status" className="text-sm font-medium text-teal-700">
              ✓ Saved
            </span>
          )}
        </div>
      </form>
    </Card>
  )
}

function Forgot() {
  const api = useApi('signup')
  const [email, setEmail] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  return (
    <Card>
      <h1 className="mb-2 text-xl font-bold">Reset your password</h1>
      <p className="mb-4 text-sm text-gray-600">We'll email you a link that works once and expires in 1 hour.</p>
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault()
          const r = await api('POST', '/api/password/forgot', { email })
          setMsg(r.status < 300 ? { ok: true, text: (r.body as { message: string }).message } : { ok: false, text: errorOf(r) })
        }}
      >
        <label htmlFor="forgot-email" className="block text-sm font-medium">
          Email
        </label>
        <input id="forgot-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={input()} />
        <button type="submit" className={btn}>
          Send reset link
        </button>
      </form>
      {msg && (
        <p role="status" className={`mt-3 text-sm ${msg.ok ? 'text-teal-800' : 'text-red-700'}`}>
          {msg.text}{' '}
          {msg.ok && (
            <AppLink to="/mailbox" className="underline">
              Open the staging mailbox
            </AppLink>
          )}
        </p>
      )}
    </Card>
  )
}

function Reset() {
  const api = useApi('signup')
  const { query, navigate } = useBrowser()
  const token = query.get('token') ?? ''
  const check = useLoad<{ email: string }>('signup', token ? `/api/password/reset/${encodeURIComponent(token)}` : null)
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [error, setError] = useState('')
  if (!token) return <Card>This reset link is incomplete.</Card>
  if (check.loading) return <Spinner />
  if (!check.data)
    return (
      <Card>
        <h1 className="text-xl font-bold">Link not valid</h1>
        <p className="mt-2 text-sm text-gray-600">This reset link has expired or was already used.</p>
        <AppLink to="/forgot" className="mt-3 inline-block text-sm text-teal-700 underline">
          Request a new link
        </AppLink>
      </Card>
    )
  return (
    <Card>
      <h1 className="mb-1 text-xl font-bold">Choose a new password</h1>
      <p className="mb-4 text-sm text-gray-600">For {check.data.email}</p>
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault()
          if (pw !== pw2) {
            setError('Passwords do not match')
            return
          }
          const r = await api('POST', '/api/password/reset', { token, password: pw })
          if (r.status < 300) navigate('/login?reset=1')
          else setError(errorOf(r))
        }}
      >
        <div>
          <label htmlFor="new-pw" className="mb-1 block text-sm font-medium">
            New password
          </label>
          <p className="mb-1 text-xs text-gray-500">{PASSWORD_RULE_TEXT}</p>
          <input id="new-pw" type="password" value={pw} onChange={(e) => setPw(e.target.value)} className={input()} />
        </div>
        <div>
          <label htmlFor="new-pw2" className="mb-1 block text-sm font-medium">
            Confirm new password
          </label>
          <input id="new-pw2" type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} className={input()} />
        </div>
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        <button type="submit" className={btn}>
          Change password
        </button>
      </form>
    </Card>
  )
}

function Mailbox() {
  const { data } = useLoad<{ emails: { id: number; to: string; subject: string; body: string; link: string | null; sentAt: string }[] }>('signup', '/api/mailbox')
  if (!data) return <Spinner />
  return (
    <div>
      <h1 className="mb-1 text-xl font-bold">📬 Staging mailbox</h1>
      <p className="mb-4 text-xs text-gray-500">Every email the staging environment sends lands here instead of a real inbox.</p>
      {data.emails.length === 0 ? (
        <Card>
          <p className="text-sm text-gray-500">No emails yet.</p>
        </Card>
      ) : (
        <ul className="space-y-3">
          {data.emails.map((e) => (
            <li key={e.id} className="rounded-xl bg-white p-4 text-sm ring-1 ring-gray-200">
              <p className="text-xs text-gray-500">
                To {e.to} · {formatDateTime(e.sentAt)}
              </p>
              <p className="font-semibold">{e.subject}</p>
              <p className="mt-1 text-gray-600">{e.body}</p>
              {e.link && (
                <AppLink to={e.link} className="mt-2 inline-block font-medium text-teal-700 underline">
                  Reset my password
                </AppLink>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
