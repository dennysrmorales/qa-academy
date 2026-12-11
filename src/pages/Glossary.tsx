import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { GLOSSARY, LESSONS_BY_ID } from '../content'

export function Glossary() {
  const [query, setQuery] = useState('')
  const { hash } = useLocation()
  const target = hash.replace('#', '')
  useEffect(() => {
    if (target) document.getElementById(target)?.scrollIntoView({ block: 'center' })
  }, [target])
  const q = query.trim().toLowerCase()
  const terms = [...GLOSSARY]
    .sort((a, b) => a.term.localeCompare(b.term))
    .filter((g) => !q || g.term.toLowerCase().includes(q) || g.definition.toLowerCase().includes(q))

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Glossary</h1>
        <p className="text-slate-600">{GLOSSARY.length} QA terms, each linked to the lesson that teaches it.</p>
      </div>
      <div>
        <label htmlFor="glossary-search" className="mb-1 block text-sm font-medium text-slate-700">
          Search terms
        </label>
        <input
          id="glossary-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="e.g. regression, status code, boundary"
          className="w-full rounded-lg border border-slate-300 px-3 py-2"
        />
      </div>
      <p className="text-sm text-slate-500" aria-live="polite">
        {terms.length} term{terms.length === 1 ? '' : 's'}
      </p>
      <dl className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
        {terms.map((g) => {
          const lesson = LESSONS_BY_ID[g.lessonId]
          return (
            <div key={g.id} id={g.id} className={`p-4 ${target === g.id ? 'bg-amber-50' : ''}`}>
              <dt className="font-semibold text-slate-900">{g.term}</dt>
              <dd className="mt-1 text-sm text-slate-700">{g.definition}</dd>
              {lesson && (
                <dd className="mt-1 text-xs">
                  <Link to={`/lesson/${lesson.id}`} className="text-brand-700 hover:underline">
                    Lesson {lesson.id}: {lesson.title}
                  </Link>
                </dd>
              )}
            </div>
          )
        })}
      </dl>
    </div>
  )
}
