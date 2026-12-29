import type { BugReport } from '../../types'
import { Pill } from '../../components/ui'
import { missingForGrading } from './reportChecks'

/** "Draft: needs category, affected area" for a report grading can't match yet. */
export function DraftPill({ r }: { r: BugReport }) {
  const need = missingForGrading(r)
  if (!need.length) return null
  return <Pill color="amber">📝 Draft: needs {need.join(', ')}</Pill>
}
