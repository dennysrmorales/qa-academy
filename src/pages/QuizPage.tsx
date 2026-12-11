import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { MODULES, MODULES_BY_ID } from '../content'
import { bestQuiz, moduleUnlocked } from '../store/derive'
import { useProgress } from '../store/progress'
import { QuestionView } from '../components/QuestionView'
import { Button, Callout, Card, ProgressBar } from '../components/ui'
import { BADGES } from '../content/badges'
import { toast } from '../components/Toasts'

export function QuizPage() {
  const { moduleId = '' } = useParams()
  const [run, setRun] = useState(0)
  return <Quiz key={`${moduleId}-${run}`} moduleId={moduleId} onRetry={() => setRun((r) => r + 1)} />
}

function Quiz({ moduleId, onRetry }: { moduleId: string; onRetry(): void }) {
  const m = MODULES_BY_ID[moduleId]
  const p = useProgress()
  const recordQuiz = useProgress((s) => s.recordQuiz)
  const [current, setCurrent] = useState(0)
  const [results, setResults] = useState<boolean[]>([])
  const [finalScore, setFinalScore] = useState<number | null>(null)

  if (!m) return <p>Module not found.</p>
  if (!moduleUnlocked(p, m)) {
    return (
      <div className="mx-auto max-w-2xl">
        <Callout title="This quiz is locked" tone="amber">
          Pass the previous module's quiz first. <Link to={`/learn/${m.id}`} className="underline">Back to the module</Link>
        </Callout>
      </div>
    )
  }

  const qs = m.quiz.questions
  const q = qs[current]
  const answeredThis = results.length > current

  const finish = (res: boolean[]) => {
    const score = Math.round((res.filter(Boolean).length / qs.length) * 100)
    const before = new Set(useProgress.getState().badges)
    const wasPassed = (bestQuiz(useProgress.getState(), m.id) ?? 0) >= m.quiz.passMark
    recordQuiz(m.id, score)
    setFinalScore(score)
    if (score >= m.quiz.passMark && !wasPassed) {
      const next = MODULES.find((x) => x.order === m.order + 1)
      toast({ title: `Module ${m.order} passed!`, body: next ? `Module ${next.order} and new Lab tickets are unlocked.` : 'All modules passed.', icon: '🎉' })
    }
    for (const b of useProgress.getState().badges.filter((x) => !before.has(x))) {
      const badge = BADGES.find((x) => x.id === b)
      if (badge) toast({ title: `Badge earned: ${badge.name}`, body: badge.description, icon: badge.icon })
    }
  }

  if (finalScore !== null) {
    const passed = finalScore >= m.quiz.passMark
    const next = MODULES.find((x) => x.order === m.order + 1)
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <Card className="p-8 text-center">
          <p className="text-5xl" aria-hidden>
            {passed ? '🎉' : '📚'}
          </p>
          <h1 className="mt-3 text-2xl font-bold text-slate-900">
            {finalScore}% {passed ? '· Passed' : '· Not passed yet'}
          </h1>
          <p className="mt-2 text-slate-600">
            {results.filter(Boolean).length} of {qs.length} correct. Pass mark {m.quiz.passMark}%. Your best score is {bestQuiz(p, m.id)}%.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button variant="secondary" onClick={onRetry}>
              Retake quiz
            </Button>
            {passed && next ? (
              <Link to={`/learn/${next.id}`} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">
                Start Module {next.order} →
              </Link>
            ) : (
              <Link to={`/learn/${m.id}`} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">
                Review the lessons
              </Link>
            )}
            {passed && m.unlocksTickets.length > 0 && (
              <Link to="/lab" className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50">
                Go to the Lab
              </Link>
            )}
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link to={`/learn/${m.id}`} className="text-sm text-brand-700 hover:underline">
        ← Module {m.order}: {m.title}
      </Link>
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Module {m.order} quiz</h1>
        <div className="mt-3 flex items-center gap-3">
          <ProgressBar value={(current + (answeredThis ? 1 : 0)) / qs.length} label="Quiz progress" className="flex-1" />
          <span className="text-sm text-slate-500 tabular-nums">
            {current + 1} / {qs.length}
          </span>
        </div>
      </div>
      <QuestionView key={q.id} q={q} index={current} onAnswered={(ok) => setResults((r) => [...r, ok])} />
      {answeredThis && (
        <div className="flex justify-end">
          {current < qs.length - 1 ? (
            <Button onClick={() => setCurrent((c) => c + 1)}>Next question →</Button>
          ) : (
            <Button variant="success" onClick={() => finish(results)}>
              See my score
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
