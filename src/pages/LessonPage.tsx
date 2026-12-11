import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { GLOSSARY_BY_ID, LESSONS, LESSONS_BY_ID, MODULES_BY_ID } from '../content'
import { moduleUnlocked } from '../store/derive'
import { useProgress } from '../store/progress'
import { QuestionView } from '../components/QuestionView'
import { Button, Callout, Card, Markdown, Pill } from '../components/ui'
import { WidgetHost } from '../widgets/WidgetHost'
import { toast } from '../components/Toasts'

export function LessonPage() {
  const { lessonId = '' } = useParams()
  // Remount per lesson so check answers don't carry over.
  return <LessonBody key={lessonId} lessonId={lessonId} />
}

function LessonBody({ lessonId }: { lessonId: string }) {
  const lesson = LESSONS_BY_ID[lessonId]
  const p = useProgress()
  const completeLesson = useProgress((s) => s.completeLesson)
  const [answered, setAnswered] = useState<Record<string, boolean>>({})
  if (!lesson) return <p>Lesson not found.</p>
  const m = MODULES_BY_ID[lesson.moduleId]
  const idx = LESSONS.findIndex((l) => l.id === lesson.id)
  const prev = LESSONS[idx - 1]
  const next = LESSONS[idx + 1]
  const done = p.lessonsDone.includes(lesson.id)
  const unlocked = moduleUnlocked(p, m)
  const allChecked = lesson.checks.every((c) => answered[c.id])
  const isLastInModule = m.lessons[m.lessons.length - 1].id === lesson.id

  return (
    <article className="mx-auto max-w-3xl space-y-6">
      <nav className="text-sm text-slate-500" aria-label="Breadcrumb">
        <Link to="/learn" className="text-brand-700 hover:underline">
          Learn
        </Link>{' '}
        /{' '}
        <Link to={`/learn/${m.id}`} className="text-brand-700 hover:underline">
          Module {m.order}: {m.title}
        </Link>
      </nav>
      <header>
        <div className="flex flex-wrap items-center gap-2">
          <Pill color="brand">Lesson {lesson.id}</Pill>
          <Pill>{lesson.minutes} min</Pill>
          {done && <Pill color="green">✓ Completed</Pill>}
          {!unlocked && <Pill color="amber">Preview: module locked</Pill>}
        </div>
        <h1 className="mt-2 text-3xl font-bold text-slate-900">{lesson.title}</h1>
      </header>

      {lesson.sections.map((s) => (
        <section key={s.heading}>
          <h2 className="mb-2 text-xl font-semibold text-slate-900">{s.heading}</h2>
          <Markdown text={s.body} />
        </section>
      ))}

      <Callout title="💼 Why this matters on the job">{lesson.whyItMatters}</Callout>
      <Callout title="🌍 Real-world example" tone="green">
        {lesson.example}
      </Callout>

      {lesson.widget && <WidgetHost widget={lesson.widget} />}

      <section>
        <h2 className="mb-3 text-xl font-semibold text-slate-900">Check your understanding</h2>
        <div className="space-y-4">
          {lesson.checks.map((c, i) => (
            <QuestionView key={c.id} q={c} index={i} onAnswered={() => setAnswered((a) => ({ ...a, [c.id]: true }))} />
          ))}
        </div>
      </section>

      {lesson.keyTerms.length > 0 && (
        <section>
          <h2 className="mb-2 text-xl font-semibold text-slate-900">Key terms</h2>
          <dl className="grid gap-2 sm:grid-cols-2">
            {lesson.keyTerms.map((k) => {
              const g = GLOSSARY_BY_ID[k]
              return (
                <div key={k} className="rounded-lg border border-slate-200 bg-white p-3">
                  <dt className="font-semibold text-slate-900">
                    <Link to={`/glossary#${g.id}`} className="hover:text-brand-700">
                      {g.term}
                    </Link>
                  </dt>
                  <dd className="text-sm text-slate-600">{g.definition}</dd>
                </div>
              )
            })}
          </dl>
        </section>
      )}

      <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="text-sm text-slate-600">
          {done ? 'Lesson completed.' : allChecked ? 'Nice work. Mark the lesson complete to earn 10 XP.' : 'Answer both check questions to complete this lesson.'}
        </div>
        {!done && (
          <Button
            variant="success"
            disabled={!allChecked}
            onClick={() => {
              completeLesson(lesson.id)
              toast({ title: 'Lesson complete', body: '+10 XP', icon: '✅' })
            }}
          >
            Complete lesson
          </Button>
        )}
      </Card>

      <div className="flex justify-between gap-3 border-t border-slate-200 pt-4 text-sm">
        {prev ? (
          <Link to={`/lesson/${prev.id}`} className="text-brand-700 hover:underline">
            ← {prev.id} {prev.title}
          </Link>
        ) : (
          <span />
        )}
        {isLastInModule ? (
          <Link to={`/learn/${m.id}`} className="font-medium text-brand-700 hover:underline">
            Module {m.order} quiz →
          </Link>
        ) : next ? (
          <Link to={`/lesson/${next.id}`} className="text-brand-700 hover:underline">
            {next.id} {next.title} →
          </Link>
        ) : null}
      </div>
    </article>
  )
}
