import { Link, useParams } from 'react-router-dom'
import { MODULES, MODULES_BY_ID, TICKETS_BY_ID } from '../content'
import { bestQuiz, modulePassed, moduleUnlocked } from '../store/derive'
import { useProgress } from '../store/progress'
import { Callout, Card, Pill } from '../components/ui'

export function ModulePage() {
  const { moduleId = '' } = useParams()
  const m = MODULES_BY_ID[moduleId]
  const p = useProgress()
  if (!m) return <p>Module not found. <Link to="/learn" className="text-brand-700 underline">Back to Learn</Link></p>
  const unlocked = moduleUnlocked(p, m)
  const passed = modulePassed(p, m)
  const attempts = p.quizAttempts[m.id] ?? []
  const prev = MODULES.find((x) => x.order === m.order - 1)

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link to="/learn" className="text-sm text-brand-700 hover:underline">
        ← All modules
      </Link>
      <div>
        <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Module {m.order}</p>
        <h1 className="text-2xl font-bold text-slate-900">{m.title}</h1>
        <p className="mt-1 text-slate-600">{m.summary}</p>
      </div>
      {!unlocked && prev && (
        <Callout title="This module is locked" tone="amber">
          Pass the Module {prev.order} quiz ({prev.title}) to unlock it. You can still preview the lessons below.
        </Callout>
      )}

      <Card>
        <ol className="divide-y divide-slate-100">
          {m.lessons.map((l) => {
            const done = p.lessonsDone.includes(l.id)
            return (
              <li key={l.id}>
                <Link to={`/lesson/${l.id}`} className="flex items-center gap-4 p-4 hover:bg-slate-50">
                  <span
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-semibold ${done ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}
                    aria-hidden
                  >
                    {done ? '✓' : l.id}
                  </span>
                  <div className="flex-1">
                    <p className="font-medium text-slate-900">
                      {l.id} {l.title}
                    </p>
                    <p className="text-xs text-slate-500">
                      {l.minutes} min{l.widget ? ' · interactive exercise' : ''}
                      {done ? ' · completed' : ''}
                    </p>
                  </div>
                  {!unlocked && <Pill>Preview</Pill>}
                </Link>
              </li>
            )
          })}
        </ol>
      </Card>

      <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <h2 className="font-semibold text-slate-900">Module quiz</h2>
          <p className="text-sm text-slate-600">
            {m.quiz.questions.length} questions · pass mark {m.quiz.passMark}% · retries allowed, best score kept
          </p>
          {attempts.length > 0 && (
            <p className="mt-1 text-sm text-slate-600">
              Attempts: {attempts.join('%, ')}% · best <strong>{bestQuiz(p, m.id)}%</strong> {passed ? '✓ passed' : ''}
            </p>
          )}
        </div>
        {unlocked ? (
          <Link to={`/learn/${m.id}/quiz`} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">
            {attempts.length ? 'Retake quiz' : 'Take the quiz'}
          </Link>
        ) : (
          <Pill>🔒 Locked</Pill>
        )}
      </Card>

      {m.unlocksTickets.length > 0 && (
        <Card className="p-5">
          <h2 className="font-semibold text-slate-900">Lab tickets this module unlocks</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {m.unlocksTickets.map((id) => (
              <li key={id} className="flex items-center gap-2">
                <Pill color="slate">{id}</Pill>
                <span className="text-slate-700">{TICKETS_BY_ID[id]?.title}</span>
                <span className="text-xs text-slate-500 capitalize">({TICKETS_BY_ID[id]?.tier})</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-slate-500">Mid tickets also need Module 4. Senior tickets also need an average of 70+ on 6 Mid tickets.</p>
        </Card>
      )}
    </div>
  )
}
