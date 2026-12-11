import { Link } from 'react-router-dom'
import { MODULES } from '../content'
import { bestQuiz, modulePassed, moduleUnlocked } from '../store/derive'
import { useProgress } from '../store/progress'
import { Card, Pill, ProgressBar } from '../components/ui'

export function Learn() {
  const p = useProgress()
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Learn</h1>
        <p className="max-w-2xl text-slate-600">
          Ten short modules on what a junior QA engineer needs to know. Lessons take 5–10 minutes. Pass each module's quiz (70%) to unlock the next module and its
          Lab tickets. You can preview any lesson at any time.
        </p>
      </div>
      <ol className="grid gap-4 md:grid-cols-2">
        {MODULES.map((m) => {
          const unlocked = moduleUnlocked(p, m)
          const passed = modulePassed(p, m)
          const done = m.lessons.filter((l) => p.lessonsDone.includes(l.id)).length
          const best = bestQuiz(p, m.id)
          const minutes = m.lessons.reduce((s, l) => s + l.minutes, 0)
          return (
            <li key={m.id}>
              <Link to={`/learn/${m.id}`} className="block h-full">
                <Card className={`h-full p-5 transition hover:border-brand-300 hover:shadow ${unlocked ? '' : 'bg-slate-50'}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Module {m.order}</p>
                      <h2 className="text-lg font-semibold text-slate-900">{m.title}</h2>
                    </div>
                    {passed ? (
                      <Pill color="green">✓ Passed {best}%</Pill>
                    ) : unlocked ? (
                      <Pill color="brand">Unlocked</Pill>
                    ) : (
                      <Pill>🔒 Locked</Pill>
                    )}
                  </div>
                  <p className="mt-2 text-sm text-slate-600">{m.summary}</p>
                  <div className="mt-4 flex items-center gap-3">
                    <ProgressBar value={done / m.lessons.length} label={`${m.title} progress`} className="flex-1" />
                    <span className="text-xs text-slate-500 tabular-nums">
                      {done}/{m.lessons.length} lessons · ~{minutes} min
                    </span>
                  </div>
                  <p className="mt-3 text-xs text-slate-500">
                    <span className="font-medium text-slate-700">Unlocks:</span> {m.unlocksText}
                  </p>
                </Card>
              </Link>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
