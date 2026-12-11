import { Link } from 'react-router-dom'
import { BADGES, LESSONS_BY_ID, MODULES, TICKETS_BY_ID } from '../content'
import { LEVELS } from '../content/badges'
import { averageByType, bestQuiz, levelFor, modulePassed, overallProgress } from '../store/derive'
import { useProgress } from '../store/progress'
import { Card, EmptyState, Pill, ProgressBar, SectionTitle } from '../components/ui'
import { formatDateTime } from '../lab/clock'

function continueTarget(path: string): { label: string; to: string } | null {
  let m = path.match(/^\/lesson\/(.+)$/)
  if (m && LESSONS_BY_ID[m[1]]) return { label: `Lesson ${m[1]}: ${LESSONS_BY_ID[m[1]].title}`, to: path }
  m = path.match(/^\/learn\/(m\d+)\/quiz$/)
  if (m) {
    const mod = MODULES.find((x) => x.id === m![1])
    if (mod) return { label: `Module ${mod.order} quiz: ${mod.title}`, to: path }
  }
  m = path.match(/^\/lab\/(QA-\d+)$/)
  if (m && TICKETS_BY_ID[m[1]]) return { label: `${m[1]}: ${TICKETS_BY_ID[m[1]].title}`, to: path }
  return null
}

export function Dashboard() {
  const p = useProgress()
  const level = levelFor(p.xp)
  const prog = overallProgress(p)
  const byType = averageByType(p)
  const cont = continueTarget(p.lastVisited)
  const recent = Object.values(p.ticketAttempts)
    .flatMap((attempts) => attempts.map((a, i) => ({ a, i })))
    .sort((x, y) => y.a.timestamp.localeCompare(x.a.timestamp))
    .slice(0, 5)
  const firstLesson = MODULES[0].lessons.find((l) => !p.lessonsDone.includes(l.id))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Welcome back</h1>
          <p className="text-slate-600">Learn the job, then do the job. Your progress is saved in this browser.</p>
        </div>
        {cont ? (
          <Link to={cont.to} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">
            Continue: {cont.label} →
          </Link>
        ) : (
          <Link to={firstLesson ? `/lesson/${firstLesson.id}` : '/learn'} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">
            Start the first lesson →
          </Link>
        )}
      </div>

      {/* Headline numbers */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-sm text-slate-500">Overall progress</p>
          <p className="mt-1 text-3xl font-bold text-slate-900">{Math.round(prog.overall * 100)}%</p>
          <ProgressBar value={prog.overall} label="Overall progress" className="mt-3" />
        </Card>
        <Card className="p-4">
          <p className="text-sm text-slate-500">Level</p>
          <p className="mt-1 text-3xl font-bold text-slate-900">{level.name}</p>
          <ProgressBar value={level.progress} label="Progress to next level" className="mt-3" color="bg-violet-600" />
          <p className="mt-1 text-xs text-slate-500">{level.next ? `${p.xp} / ${level.next.xp} XP to ${level.next.name}` : `${p.xp} XP · top level`}</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-slate-500">Lessons · quizzes · tickets</p>
          <p className="mt-1 text-3xl font-bold text-slate-900">
            {p.lessonsDone.length}
            <span className="text-lg font-medium text-slate-400">/35</span> · {MODULES.filter((m) => modulePassed(p, m)).length}
            <span className="text-lg font-medium text-slate-400">/10</span> · {Object.keys(p.ticketAttempts).length}
            <span className="text-lg font-medium text-slate-400">/24</span>
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-slate-500">Streak</p>
          <p className="mt-1 text-3xl font-bold text-slate-900">
            {p.streakDays} <span className="text-lg font-medium text-slate-500">day{p.streakDays === 1 ? '' : 's'}</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">Practise on consecutive days to grow it.</p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Modules and quizzes */}
        <Card className="p-5 lg:col-span-2">
          <SectionTitle action={<Link to="/learn" className="text-sm font-medium text-brand-700 hover:underline">Go to Learn</Link>}>Modules and quiz scores</SectionTitle>
          <table className="w-full text-sm">
            <caption className="sr-only">Module completion and best quiz score</caption>
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-500">
                <th className="py-2 font-medium">Module</th>
                <th className="py-2 font-medium">Lessons</th>
                <th className="py-2 text-right font-medium">Best quiz</th>
              </tr>
            </thead>
            <tbody>
              {MODULES.map((m) => {
                const done = m.lessons.filter((l) => p.lessonsDone.includes(l.id)).length
                const best = bestQuiz(p, m.id)
                const passed = modulePassed(p, m)
                return (
                  <tr key={m.id} className="border-b border-slate-100 last:border-0">
                    <td className="py-2 pr-2">
                      <Link to={`/learn/${m.id}`} className="font-medium text-slate-800 hover:text-brand-700">
                        {m.order}. {m.title}
                      </Link>
                    </td>
                    <td className="w-40 py-2 pr-4">
                      <div className="flex items-center gap-2">
                        <ProgressBar value={done / m.lessons.length} label={`${m.title} lessons`} className="flex-1" />
                        <span className="w-8 text-xs text-slate-500 tabular-nums">
                          {done}/{m.lessons.length}
                        </span>
                      </div>
                    </td>
                    <td className="py-2 text-right tabular-nums">
                      {best === null ? (
                        <span className="text-slate-400">–</span>
                      ) : (
                        <Pill color={passed ? 'green' : 'amber'}>
                          {passed ? '✓' : '✗'} {best}%
                        </Pill>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </Card>

        {/* Lab averages by ticket type: one series, so one hue, direct value labels and no legend. */}
        <Card className="p-5">
          <SectionTitle>Lab average by ticket type</SectionTitle>
          {byType.length === 0 ? (
            <EmptyState>Submit Lab tickets to see your strong and weak spots.</EmptyState>
          ) : (
            <ul className="space-y-3" aria-label="Average best score per ticket type">
              {byType
                .sort((a, b) => a.average - b.average)
                .map((t) => (
                  <li key={t.type} title={`${t.type}: average ${t.average} over ${t.count} ticket${t.count === 1 ? '' : 's'}`}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span className="text-slate-700">{t.type}</span>
                      <span className="font-medium text-slate-900 tabular-nums">{t.average}</span>
                    </div>
                    <div className="h-2.5 w-full rounded-r bg-slate-100">
                      <div className="h-full rounded-r-[4px] bg-brand-600" style={{ width: `${t.average}%` }} />
                    </div>
                  </li>
                ))}
              <li className="pt-1 text-xs text-slate-500">Lowest first: your weakest ticket type is at the top.</li>
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <SectionTitle>Badges</SectionTitle>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {BADGES.map((b) => {
              const earned = p.badges.includes(b.id)
              return (
                <li
                  key={b.id}
                  className={`flex items-start gap-2 rounded-lg border p-3 ${earned ? 'border-amber-200 bg-amber-50' : 'border-slate-200 bg-slate-50 opacity-70'}`}
                >
                  <span className={`text-2xl ${earned ? '' : 'grayscale'}`} aria-hidden>
                    {b.icon}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {b.name} <span className="sr-only">{earned ? '(earned)' : '(not earned yet)'}</span>
                    </p>
                    <p className="text-xs text-slate-600">{b.description}</p>
                  </div>
                </li>
              )
            })}
          </ul>
          <p className="mt-3 text-xs text-slate-500">
            Levels: {LEVELS.map((l) => `${l.name} (${l.xp.toLocaleString()} XP)`).join(' → ')}. XP: +10 per lesson, quiz score ÷ 2, ticket score ÷ 2, +50 per badge.
          </p>
        </Card>

        <Card className="p-5">
          <SectionTitle action={<Link to="/lab" className="text-sm font-medium text-brand-700 hover:underline">Open the Lab</Link>}>Recent ticket results</SectionTitle>
          {recent.length === 0 ? (
            <EmptyState>No tickets submitted yet. Pass Module 1 to unlock your first tickets.</EmptyState>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recent.map(({ a, i }) => (
                <li key={`${a.ticketId}-${i}`}>
                  <Link to={`/lab/${a.ticketId}/report/${i}`} className="flex items-center justify-between gap-2 py-2 hover:bg-slate-50">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-800">
                        {a.ticketId}: {TICKETS_BY_ID[a.ticketId]?.title}
                      </p>
                      <p className="text-xs text-slate-500">{formatDateTime(a.timestamp)}</p>
                    </div>
                    <Pill color={a.score >= 70 ? 'green' : a.score >= 40 ? 'amber' : 'red'}>{a.score}</Pill>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}
