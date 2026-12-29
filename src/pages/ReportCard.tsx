// Feedback after submitting a ticket. The grade is recomputed from the stored attempt (grading is deterministic).
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import type { AnswerBug, Attempt, BugReport, Ticket } from '../types'
import { formatDateTime } from '../lab/clock'
import { LESSONS_BY_ID, TICKETS_BY_ID } from '../content'
import { acceptedCategories, grade, POINTS } from '../lab/grading/grade'
import type { GradeResult, ReportMatch } from '../lab/grading/grade'
import { pointsLost } from '../lab/grading/pointsLost'
import type { LostItem } from '../lab/grading/pointsLost'
import { verdictOptions } from '../lab/workspace/ReportsTab'
import { ScreenshotGallery } from '../lab/evidence/ScreenshotGallery'
import { bestTicket } from '../store/derive'
import { useProgress } from '../store/progress'
import { Button, Card, Pill, SectionTitle } from '../components/ui'
import { duration } from '../lab/session/session'
import { isCorrect } from '../components/QuestionView'
import { AnsweredQuestion, NotesList } from '../lab/session/SessionPanels'

const scoreColor = (s: number) => (s >= 85 ? 'text-emerald-600' : s >= 70 ? 'text-brand-600' : s >= 50 ? 'text-amber-600' : 'text-rose-600')

export function ReportCardPage() {
  const { ticketId = '', attempt = '' } = useParams()
  const ticket = TICKETS_BY_ID[ticketId]
  const attempts = useProgress((s) => s.ticketAttempts[ticketId])
  const p = useProgress()
  const navigate = useNavigate()
  const startTicket = useProgress((s) => s.startTicket)
  const hasDraft = useProgress((s) => !!s.drafts[ticketId])
  const n = Number(attempt)
  const a = attempts?.[n - 1]
  if (!ticket || !a) return <Navigate to="/lab" replace />

  const result = grade(ticket, a)
  const best = bestTicket(p, ticket.id) ?? a.score
  const first = attempts[0].score
  const lesson = LESSONS_BY_ID[ticket.answerKey.lessonLink]
  // Revise copies this attempt's answers into a new attempt; Retake starts blank. An attempt already
  // in progress is resumed instead, never overwritten.
  const begin = (revise?: number) => {
    if (!hasDraft) startTicket(ticket.id, revise)
    navigate(`/lab/${ticket.id}`)
  }

  return (
    <div className="space-y-6">
      <Link to="/lab" className="text-sm text-slate-600 hover:text-brand-700">
        ← Back to the Lab
      </Link>
      <Card className="flex flex-wrap items-center gap-6 p-6">
        <div className="text-center">
          <p className={`text-5xl font-bold tabular-nums ${scoreColor(a.score)}`}>{a.score}</p>
          <p className="text-xs text-slate-500">out of 100</p>
        </div>
        <div className="min-w-60 flex-1">
          <p className="font-mono text-sm text-slate-500">
            {ticket.id} · attempt {n} of {attempts.length}
          </p>
          <h1 className="text-xl font-bold text-slate-900">{ticket.title}</h1>
          <p className="mt-1 text-sm text-slate-600">
            First attempt <strong>{first}</strong> · Best <strong>{best}</strong>
            {a.timedOut && <Pill color="amber" className="ml-2">⏱ Submitted when time ran out</Pill>}
            {a.revisedFrom && <Pill className="ml-2">✎ Revised from attempt {a.revisedFrom}</Pill>}
          </p>
        </div>
        <div className="flex gap-2">
          {hasDraft ? (
            <Button variant="secondary" onClick={() => begin()}>
              Continue attempt in progress
            </Button>
          ) : (
            <>
              <Button variant="secondary" onClick={() => begin(n)} title="Start a new attempt with these answers filled in, to fix and resubmit.">
                ✎ Revise
              </Button>
              <Button variant="secondary" onClick={() => begin()} title="Start a new attempt from a blank slate.">
                ↺ Retake
              </Button>
            </>
          )}
          <Link to="/lab" className="inline-flex items-center rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">
            Next ticket
          </Link>
        </div>
      </Card>

      {attempts.length > 1 && <AttemptHistory ticketId={ticket.id} attempts={attempts} current={n} best={best} />}

      <Breakdown ticket={ticket} result={result} />

      {result.score < a.score && (
        <p role="note" className="-mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          The grading rules have been tightened since you submitted, so this breakdown adds up to <strong>{result.score}</strong>. You keep the <strong>{a.score}</strong> you were
          given: saved scores never go down. A retake is graded under the current rules.
        </p>
      )}

      <PointsLost items={pointsLost(ticket, a, result)} score={a.score} />

      {a.session && <SessionSection ticket={ticket} attempt={a} />}

      {ticket.type !== 'exploratory' && <VerdictSection ticket={ticket} verdict={a.verdict} correct={result.verdictCorrect} />}

      {ticket.answerKey.bugs.length > 0 && <BugsSection ticket={ticket} result={result} reports={a.reports} />}

      {a.reports.length > 0 && <ReportsSection ticket={ticket} result={result} reports={a.reports} />}

      {result.criteria.length > 0 && (
        <section>
          <SectionTitle>Acceptance criteria</SectionTitle>
          <ul className="space-y-2">
            {result.criteria.map((c) => (
              <li key={c.index} className={`rounded-lg border p-3 text-sm ${c.penalty ? 'border-rose-200 bg-rose-50' : 'border-emerald-200 bg-emerald-50'}`}>
                <p className="font-medium text-slate-900">
                  {c.penalty ? '✗' : '✓'} AC{c.index + 1}. {c.text}
                </p>
                <p className="mt-0.5 text-xs text-slate-600">
                  You marked <strong>{c.mark}</strong>; the right answer is <strong>{c.expected}</strong>. {c.penalty ? `−${c.penalty} points. ${c.reason}.` : ''}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <SectionTitle>What was going on</SectionTitle>
        <Card className="space-y-3 p-5 text-sm leading-relaxed text-slate-700">
          <p>{ticket.answerKey.explanation}</p>
          <p>
            <strong className="text-slate-900">How a senior QA would find it:</strong> {ticket.answerKey.howToFind}
          </p>
          {lesson && (
            <p>
              📘 Review:{' '}
              <Link to={`/lesson/${lesson.id}`} className="font-medium text-brand-700 underline">
                Lesson {lesson.id}: {lesson.title}
              </Link>
            </p>
          )}
        </Card>
      </section>
    </div>
  )
}

function Breakdown({ ticket, result }: { ticket: Ticket; result: GradeResult }) {
  const b = result.breakdown
  const rows: { label: string; value: number; max?: number }[] = result.exploratory
    ? [
        { label: `Bugs found (${Math.round(result.exploratory.recall * 100)}% of planted bugs)`, value: b.recallPoints, max: 70 },
        { label: `Accuracy (${Math.round(result.exploratory.precision * 100)}% of your reports were real, new bugs)`, value: b.precisionPoints, max: 30 },
      ]
    : [
        { label: 'Verdict', value: b.verdict, max: POINTS.verdict },
        { label: ticket.answerKey.hasBug ? 'Bug identification' : 'No false alarm', value: b.identification, max: POINTS.identification },
        { label: ticket.answerKey.hasBug ? 'Report quality' : 'Judgement', value: b.quality, max: POINTS.quality },
      ]
  if (b.criteria) rows.push({ label: 'Acceptance criteria', value: b.criteria })
  if (b.hints) rows.push({ label: 'Hints used', value: b.hints })
  return (
    <section>
      <SectionTitle>Score breakdown</SectionTitle>
      <Card className="divide-y divide-slate-100">
        {rows.map((r) => (
          <div key={r.label} className="flex items-center gap-3 px-5 py-2.5 text-sm">
            <span className="flex-1 text-slate-700">{r.label}</span>
            {r.max !== undefined && (
              <span className="h-2 w-32 overflow-hidden rounded-full bg-slate-100" aria-hidden>
                <span className="block h-full rounded-full bg-brand-500" style={{ width: `${Math.max(0, (r.value / r.max) * 100)}%` }} />
              </span>
            )}
            <span className={`w-20 text-right font-semibold tabular-nums ${r.value < 0 ? 'text-rose-700' : 'text-slate-900'}`}>
              {r.value > 0 && r.max === undefined ? '+' : ''}
              {Math.round(r.value * 10) / 10}
              {r.max !== undefined && <span className="font-normal text-slate-400"> / {r.max}</span>}
            </span>
          </div>
        ))}
      </Card>
    </section>
  )
}

/** Session tickets: how the timed session went, the debrief (graded on its own) and notes left unwritten. */
function SessionSection({ ticket, attempt }: { ticket: Ticket; attempt: Attempt }) {
  const s = attempt.session!
  const qs = ticket.debrief ?? []
  const written = s.notes.filter((n) => attempt.reports.some((r) => r.noteId === n.id)).length
  const unwritten = s.notes.filter((n) => !attempt.reports.some((r) => r.noteId === n.id))
  const right = qs.filter((q) => s.answers[q.id] && isCorrect(q, s.answers[q.id])).length
  const score = attempt.debriefScore ?? 0
  return (
    <section>
      <SectionTitle>Your session</SectionTitle>
      <Card className="space-y-4 p-5 text-sm">
        <dl className="grid gap-3 sm:grid-cols-3">
          <div>
            <dt className="text-xs text-slate-500">Exploring time</dt>
            <dd className="text-lg font-semibold text-slate-900 tabular-nums">
              {s.startedAt && s.endedAt ? duration(s.startedAt, s.endedAt) : '—'}
              {ticket.timeLimitMin && <span className="text-sm font-normal text-slate-500"> of {ticket.timeLimitMin}:00</span>}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Notes written up</dt>
            <dd className="text-lg font-semibold text-slate-900 tabular-nums">
              {written} <span className="text-sm font-normal text-slate-500">of {s.notes.length} notes</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Debrief (graded separately)</dt>
            <dd className={`text-lg font-semibold tabular-nums ${scoreColor(score)}`}>
              {score}% <span className="text-sm font-normal text-slate-500">· {right} of {qs.length} correct</span>
            </dd>
          </div>
        </dl>
        <p className="text-xs text-slate-500">
          The score at the top grades your bug reports. The debrief checks how you tested and doesn't change it.
        </p>
        {unwritten.length > 0 && (
          <div>
            <h3 className="mb-1.5 font-semibold text-slate-900">Notes without a report (not graded)</h3>
            <NotesList notes={unwritten} />
          </div>
        )}
        {qs.length > 0 && (
          <details>
            <summary className="cursor-pointer font-semibold text-slate-900">Debrief answers</summary>
            <div className="mt-3 space-y-3">
              {qs.map((q, i) => (s.answers[q.id] ? <AnsweredQuestion key={q.id} q={q} index={i} chosen={s.answers[q.id]} /> : null))}
            </div>
          </details>
        )}
      </Card>
    </section>
  )
}

/** Every submitted attempt, newest first, each linking to its own report card. */
function AttemptHistory({ ticketId, attempts, current, best }: { ticketId: string; attempts: Attempt[]; current: number; best: number }) {
  const rows = attempts.map((a, i) => ({ a, n: i + 1 })).reverse()
  return (
    <section>
      <SectionTitle>All attempts</SectionTitle>
      <Card className="divide-y divide-slate-100">
        {rows.map(({ a, n }) => {
          const here = n === current
          const inner = (
            <>
              <span className="w-24 font-medium text-slate-800">Attempt {n}</span>
              <span className={`w-12 text-right font-semibold tabular-nums ${scoreColor(a.score)}`}>{a.score}</span>
              <span className="flex flex-1 flex-wrap items-center gap-1.5">
                {a.score === best && <Pill color="green">Best</Pill>}
                {a.revisedFrom && <Pill>✎ Revised from attempt {a.revisedFrom}</Pill>}
                {a.timedOut && <Pill color="amber">⏱ Time ran out</Pill>}
                {a.debriefScore !== undefined && <Pill color="blue">Debrief {a.debriefScore}%</Pill>}
              </span>
              <span className="text-xs text-slate-500">{formatDateTime(a.timestamp)}</span>
              <span className="w-16 text-right text-xs">{here ? <span className="text-slate-500">Viewing</span> : <span className="text-brand-700">View →</span>}</span>
            </>
          )
          return here ? (
            <div key={n} aria-current="page" className="flex items-center gap-3 bg-brand-50 px-5 py-2.5 text-sm">
              {inner}
            </div>
          ) : (
            <Link key={n} to={`/lab/${ticketId}/report/${n}`} className="flex items-center gap-3 px-5 py-2.5 text-sm hover:bg-slate-50">
              {inner}
            </Link>
          )
        })}
      </Card>
      <p className="mt-1.5 text-xs text-slate-500">Open any attempt to see its answers and feedback. Revise on an older attempt starts from that attempt's answers.</p>
    </section>
  )
}

const fmtPts = (x: number) => String(Math.round(Math.abs(x) * 10) / 10)

/** Every deduction, largest first, so you can see exactly where the missing points went. */
function PointsLost({ items, score }: { items: LostItem[]; score: number }) {
  const sorted = [...items].sort((x, y) => y.points - x.points)
  return (
    <section>
      <SectionTitle>Where you lost points</SectionTitle>
      <Card className="p-5 text-sm">
        {sorted.length === 0 ? (
          <p className="text-emerald-700">✓ Nothing. You didn't lose any points.</p>
        ) : (
          <>
            <ul className="divide-y divide-slate-100">
              {sorted.map((it, i) => (
                <li key={i} className="flex gap-3 py-2">
                  <span className={`w-14 shrink-0 text-right font-semibold tabular-nums ${it.points < 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {it.points < 0 ? '+' : '−'}
                    {fmtPts(it.points)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="text-slate-800">{it.label}</span>
                    <span className="ml-2 text-xs text-slate-400">{it.part}</span>
                    {it.detail && <span className="mt-0.5 block text-xs text-slate-500">{it.detail}</span>}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 border-t border-slate-200 pt-2 text-right text-xs text-slate-500">
              100 − {100 - score} = <strong className="text-slate-800">{score}</strong>
              {Math.abs(items.reduce((t, i) => t + i.points, 0) - (100 - score)) >= 0.5 && ' (individual items are rounded)'}
            </p>
          </>
        )}
      </Card>
    </section>
  )
}

function VerdictSection({ ticket, verdict, correct }: { ticket: Ticket; verdict: string | null; correct: boolean }) {
  const opts = verdictOptions(ticket)
  const label = (v: string | null) => opts.find((o) => o.value === v)?.label ?? 'No verdict'
  return (
    <section>
      <SectionTitle>Verdict</SectionTitle>
      <Card className={`p-4 text-sm ${correct ? 'border-emerald-200' : 'border-rose-200'}`}>
        <p>
          {correct ? '✓' : '✗'} You chose <strong>{label(verdict)}</strong>.
          {!correct && (
            <>
              {' '}
              The right call was <strong>{label(ticket.answerKey.verdict)}</strong>.
            </>
          )}
        </p>
        {!ticket.answerKey.hasBug && <p className="mt-1 text-slate-600">There was no bug on this ticket. Knowing when to say "this works" is part of the job.</p>}
      </Card>
    </section>
  )
}

function BugsSection({ ticket, result, reports }: { ticket: Ticket; result: GradeResult; reports: BugReport[] }) {
  return (
    <section>
      <SectionTitle>Planted bugs</SectionTitle>
      <ul className="space-y-3">
        {ticket.answerKey.bugs.map((bug) => {
          const level = result.perBug[bug.flagId] ?? 'none'
          const m = result.matches.find((x) => x.flagId === bug.flagId && !x.duplicate)
          const r = m && reports.find((x) => x.id === m.reportId)
          return (
            <li key={bug.flagId}>
              <Card className="p-4 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <Pill color={level === 'full' ? 'green' : level === 'half' ? 'amber' : 'red'}>{level === 'full' ? 'Found' : level === 'half' ? 'Partly identified' : 'Missed'}</Pill>
                  <Pill>{acceptedCategories(bug)}</Pill>
                  <Pill color="blue">{bug.area}</Pill>
                  <span className="text-xs text-slate-500">Severity: {bug.acceptableSeverities.join(' or ')}</span>
                </div>
                <p className="mt-2 text-slate-800">{bug.explanation}</p>
                {r && m && level === 'half' && <p className="mt-1 text-xs text-amber-800">{halfReason(m, bug, r)}</p>}
                {level !== 'full' && (
                  <p className="mt-2 text-slate-600">
                    <strong className="text-slate-800">How to find it:</strong> {bug.howToFind}
                  </p>
                )}
              </Card>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function halfReason(m: ReportMatch, bug: AnswerBug, r: BugReport) {
  if (!m.categoryMatch) return `Your report "${r.title}" points at the right bug but used category "${r.category}". It's a ${acceptedCategories(bug)} bug.`
  if (!m.areaMatch) return `Your report "${r.title}" found it but chose area "${r.area}". The affected area is ${bug.area}.`
  return ''
}

function ReportsSection({ ticket, result, reports }: { ticket: Ticket; result: GradeResult; reports: BugReport[] }) {
  return (
    <section>
      <SectionTitle>Your bug reports</SectionTitle>
      <ul className="space-y-3">
        {reports.map((r, i) => {
          const m = result.matches.find((x) => x.reportId === r.id)
          const q = result.quality.find((x) => x.reportId === r.id)
          const bug = m?.flagId ? ticket.answerKey.bugs.find((b) => b.flagId === m.flagId) : null
          return (
            <li key={r.id}>
              <Card className="p-4 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-slate-900">
                    {i + 1}. {r.title}
                  </span>
                  {m?.duplicate ? (
                    <Pill color="amber">Duplicate{m.duplicateOf && reports.some((x) => x.id === m.duplicateOf) ? ` of report ${reports.findIndex((x) => x.id === m.duplicateOf) + 1}` : ''}</Pill>
                  ) : m && m.level !== 'none' ? (
                    <Pill color="green">Matches a real bug</Pill>
                  ) : (
                    <Pill color="red">False positive{ticket.type !== 'exploratory' ? ` (−${POINTS.falsePositive})` : ''}</Pill>
                  )}
                </div>
                {m?.duplicate && (
                  <p className="mt-1 text-xs text-slate-600">
                    {(() => {
                      const n = reports.findIndex((x) => x.id === m.duplicateOf)
                      return n >= 0 ? `Duplicate of report ${n + 1}, which covers the same bug` : 'Another of your reports already covers this bug'
                    })()}
                    {bug ? ` (${bug.category}, ${bug.area})` : ''}. One report per bug: put every symptom and its impact in a single report.
                  </p>
                )}
                {m && m.level === 'none' && <p className="mt-1 text-xs text-slate-600">This doesn't match any planted bug by category and area. Check that what you saw differs from the spec, not just your expectation.</p>}
                {!!r.screenshots?.length && (
                  <div className="mt-3">
                    <p className="mb-1 text-xs font-semibold text-slate-500 uppercase">Screenshots</p>
                    <ScreenshotGallery shots={r.screenshots} />
                  </div>
                )}
                {q && (
                  <div className="mt-3">
                    <p className="mb-1 text-xs font-semibold text-slate-500 uppercase">
                      Report quality: {Math.round(q.total * 10) / 10} / {POINTS.quality}
                    </p>
                    <ul className="grid gap-1 sm:grid-cols-2">
                      {q.checks.map((c) => (
                        <li key={c.id} className="text-xs">
                          <span className={c.passed ? 'text-emerald-700' : 'text-rose-700'}>{c.passed ? '✓' : '✗'}</span> {c.label}
                          {!c.passed && <span className="block pl-4 text-slate-500">{c.tip}</span>}
                        </li>
                      ))}
                      <li className="text-xs">
                        <span className={q.evidenceBonus ? 'text-emerald-700' : 'text-slate-400'}>{q.evidenceBonus ? '✓' : '○'}</span> Evidence attached
                        {q.evidenceBonus ? ` (+${q.evidenceBonus})` : <span className="block pl-4 text-slate-500">Attach a screenshot, a request from the Network panel or a SQL result for a bonus.</span>}
                      </li>
                    </ul>
                  </div>
                )}
              </Card>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
