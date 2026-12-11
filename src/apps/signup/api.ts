// SignUp / Login mock API: the shared account service. SU1, SU2, SU5, SU6 live here; SU3 and SU4 are UI bugs.
import type { Db } from '../../lab/db/sql'
import { all, one, run } from '../../lab/db/sql'
import type { FlagSet, Route } from '../../lab/api/server'
import { badRequest, created, json, ok } from '../../lab/api/server'
import { fakeHash } from '../../lab/db/seed'
import { MAX_AVATAR_BYTES } from './flags'

export function isValidEmail(email: string, flags: FlagSet): boolean {
  // SU1: the regex was replaced by a "not empty" check.
  if (flags.has('SU1')) return email.trim().length > 0
  return /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(email.trim())
}

/** Returns an error message, or null when the password is acceptable. */
export function passwordProblem(pw: string, flags: FlagSet): string | null {
  // SU2: the server only checks for 6+ characters, although the form promises 8+ and a number.
  if (flags.has('SU2')) return pw.length >= 6 ? null : 'Password must be at least 6 characters'
  if (pw.length < 8) return 'Password must be at least 8 characters'
  if (!/\d/.test(pw)) return 'Password must include at least one number'
  return null
}

let tokenCounter = 0
export function newToken(prefix: string) {
  tokenCounter++
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}${tokenCounter.toString(36)}`
}

export function startSession(db: Db, userId: number, app: string, now: Date) {
  const token = newToken('sess')
  run(db, 'INSERT INTO sessions (token, user_id, app, created_at) VALUES (?,?,?,?)', [token, userId, app, now.toISOString()])
  return token
}

export function profileOf(db: Db, userId: number) {
  const u = one(db, 'SELECT id, email, full_name, phone, city, avatar, created_at FROM users WHERE id = ?', [userId])
  if (!u) return null
  return { id: Number(u.id), email: u.email, fullName: u.full_name, phone: u.phone ?? '', city: u.city ?? '', avatar: u.avatar, memberSince: u.created_at }
}

export function loginRoute(app: string): Route {
  return {
    method: 'POST',
    pattern: '/api/login',
    auth: false,
    handler: ({ db, body, clock, setSession }) => {
      const email = String(body.email ?? '').trim().toLowerCase()
      const password = String(body.password ?? '')
      if (!email || !password) return badRequest('Enter your email and password')
      const u = one(db, 'SELECT id, password_hash FROM users WHERE lower(email) = ?', [email])
      if (!u || u.password_hash !== fakeHash(password)) return json(401, { error: 'Email or password is incorrect' })
      const token = startSession(db, Number(u.id), app, clock.now())
      setSession(token)
      return ok({ ok: true, userId: Number(u.id) })
    },
  }
}

export const logoutRoute: Route = {
  method: 'POST',
  pattern: '/api/logout',
  handler: ({ db, token, setSession }) => {
    run(db, 'DELETE FROM sessions WHERE token = ?', [token!])
    setSession(null)
    return ok({ ok: true })
  },
}

export const SIGNUP_ROUTES: Route[] = [
  {
    method: 'POST',
    pattern: '/api/register',
    auth: false,
    handler: ({ db, flags, body, clock, setSession }) => {
      const fullName = String(body.fullName ?? '').trim()
      const email = String(body.email ?? '').trim()
      const password = String(body.password ?? '')
      const confirm = String(body.confirmPassword ?? '')
      const errors: Record<string, string> = {}
      if (!fullName) errors.fullName = 'Enter your full name'
      if (!email) errors.email = 'Enter your email address'
      else if (!isValidEmail(email, flags)) errors.email = 'Enter a valid email address, like name@example.com'
      else if (one(db, 'SELECT id FROM users WHERE lower(email) = lower(?)', [email])) errors.email = 'An account with this email already exists'
      const pwProblem = passwordProblem(password, flags)
      if (pwProblem) errors.password = pwProblem
      if (!errors.password && password !== confirm) errors.confirmPassword = 'Passwords do not match'
      if (Object.keys(errors).length) return badRequest('Please fix the highlighted fields', { errors })
      const id = run(db, 'INSERT INTO users (email, password_hash, full_name, phone, city, avatar, created_at) VALUES (?,?,?,?,?,NULL,?)', [
        email,
        fakeHash(password),
        fullName,
        '',
        '',
        clock.now().toISOString(),
      ])
      setSession(startSession(db, id, 'signup', clock.now()))
      return created({ user: profileOf(db, id) })
    },
  },
  loginRoute('signup'),
  logoutRoute,
  {
    method: 'GET',
    pattern: '/api/account/me',
    handler: ({ db, userId }) => ok(profileOf(db, userId!)),
  },
  {
    method: 'PUT',
    pattern: '/api/account/profile',
    handler: ({ db, flags, userId, body }) => {
      const fullName = String(body.fullName ?? '').trim()
      const phone = String(body.phone ?? '').trim()
      const city = String(body.city ?? '').trim()
      const errors: Record<string, string> = {}
      if (!fullName) errors.fullName = 'Full name is required'
      if (phone && !/^[\d\s()+-]{7,20}$/.test(phone)) errors.phone = 'Enter a valid phone number'
      if (Object.keys(errors).length) return badRequest('Please fix the highlighted fields', { errors })
      // SU5: the UPDATE was lost in a refactor; the handler still answers as if it saved.
      if (!flags.has('SU5')) {
        run(db, 'UPDATE users SET full_name = ?, phone = ?, city = ? WHERE id = ?', [fullName, phone, city, userId!])
        return ok({ saved: true, profile: profileOf(db, userId!) })
      }
      const current = profileOf(db, userId!)
      return ok({ saved: true, profile: { ...current, fullName, phone, city } })
    },
  },
  {
    method: 'POST',
    pattern: '/api/account/avatar',
    handler: ({ db, userId, body }) => {
      const dataUrl = String(body.dataUrl ?? '')
      const size = Number(body.size ?? 0)
      const type = String(body.type ?? '')
      if (!['image/png', 'image/jpeg'].includes(type) || !dataUrl.startsWith('data:image/')) {
        return badRequest('Upload a PNG or JPG image')
      }
      if (size > MAX_AVATAR_BYTES) return badRequest('Images must be 1 MB or smaller')
      run(db, 'UPDATE users SET avatar = ? WHERE id = ?', [dataUrl, userId!])
      return ok({ saved: true, profile: profileOf(db, userId!) })
    },
  },
  {
    method: 'DELETE',
    pattern: '/api/account/avatar',
    handler: ({ db, userId }) => {
      run(db, 'UPDATE users SET avatar = NULL WHERE id = ?', [userId!])
      return ok({ saved: true, profile: profileOf(db, userId!) })
    },
  },
  {
    method: 'POST',
    pattern: '/api/password/forgot',
    auth: false,
    handler: ({ db, body, clock }) => {
      const email = String(body.email ?? '').trim()
      if (!email) return badRequest('Enter your email address')
      const u = one(db, 'SELECT id, email FROM users WHERE lower(email) = lower(?)', [email])
      if (u) {
        const token = newToken('rst')
        const now = clock.now().toISOString()
        run(db, 'INSERT INTO reset_tokens (token, user_id, created_at, used_at) VALUES (?,?,?,NULL)', [token, Number(u.id), now])
        run(db, 'INSERT INTO emails (to_email, subject, body, link, sent_at) VALUES (?,?,?,?,?)', [
          String(u.email),
          'Reset your SignUp password',
          'Someone asked to reset the password for your account. The link works once and expires in 1 hour. If this was not you, ignore this email.',
          `/reset?token=${token}`,
          now,
        ])
      }
      // Same answer whether or not the account exists, so attackers can't discover emails.
      return ok({ message: 'If an account exists for that email, we sent a reset link.' })
    },
  },
  {
    method: 'GET',
    pattern: '/api/password/reset/:token',
    auth: false,
    handler: ({ db, params, clock }) => {
      const t = one(db, 'SELECT r.token, r.created_at, r.used_at, u.email FROM reset_tokens r JOIN users u ON u.id = r.user_id WHERE token = ?', [
        params.token,
      ])
      if (!t || !tokenUsable(t, clock.now())) return badRequest('This reset link has expired or was already used')
      return ok({ email: t.email })
    },
  },
  {
    method: 'POST',
    pattern: '/api/password/reset',
    auth: false,
    handler: ({ db, flags, body, clock }) => {
      const token = String(body.token ?? '')
      const password = String(body.password ?? '')
      const t = one(db, 'SELECT token, user_id, created_at, used_at FROM reset_tokens WHERE token = ?', [token])
      if (!t || !tokenUsable(t, clock.now())) return badRequest('This reset link has expired or was already used')
      const problem = passwordProblem(password, flags)
      if (problem) return badRequest(problem, { errors: { password: problem } })
      run(db, 'UPDATE users SET password_hash = ? WHERE id = ?', [fakeHash(password), Number(t.user_id)])
      // SU6: the token is never marked as used, so the link keeps working.
      if (!flags.has('SU6')) run(db, 'UPDATE reset_tokens SET used_at = ? WHERE token = ?', [clock.now().toISOString(), token])
      // Changing the password signs out every session for that user.
      run(db, 'DELETE FROM sessions WHERE user_id = ?', [Number(t.user_id)])
      return ok({ message: 'Password changed. You can now log in.' })
    },
  },
  {
    method: 'GET',
    pattern: '/api/mailbox',
    auth: false,
    handler: ({ db }) =>
      ok({
        emails: all(db, 'SELECT id, to_email, subject, body, link, sent_at FROM emails ORDER BY id DESC').map((e) => ({
          id: Number(e.id),
          to: e.to_email,
          subject: e.subject,
          body: e.body,
          link: e.link,
          sentAt: e.sent_at,
        })),
      }),
  },
]

function tokenUsable(t: Record<string, unknown>, now: Date) {
  if (t.used_at) return false
  return now.getTime() - new Date(String(t.created_at)).getTime() < 3_600_000
}
