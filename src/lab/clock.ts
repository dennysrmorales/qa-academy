// A small clock abstraction so practice apps and tests agree on "today".

export type Clock = { now(): Date }

export const realClock: Clock = { now: () => new Date() }

export function fixedClock(iso: string): Clock {
  const d = new Date(iso)
  return { now: () => new Date(d) }
}

const pad = (n: number) => String(n).padStart(2, '0')

/** Local calendar date as YYYY-MM-DD. */
export function dateOnly(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function today(clock: Clock): string {
  return dateOnly(clock.now())
}

/** Calendar date `days` away from today (negative = past). */
export function daysFromToday(clock: Clock, days: number): string {
  const d = clock.now()
  d.setDate(d.getDate() + days)
  return dateOnly(d)
}

/** ISO timestamp `days` (and optional hours) away from now. */
export function isoFromNow(clock: Clock, days: number, hours = 0): string {
  const d = clock.now()
  d.setTime(d.getTime() + days * 86_400_000 + hours * 3_600_000)
  return d.toISOString()
}

/** Add days to a YYYY-MM-DD date. */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + days))
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`
}

export function formatDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function money(cents: number): string {
  const sign = cents < 0 ? '-' : ''
  return `${sign}$${(Math.abs(cents) / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`
}
