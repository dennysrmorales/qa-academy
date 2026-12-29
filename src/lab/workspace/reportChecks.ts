// What a bug report still needs before it can be graded. Saving only needs a title; grading matches a
// report to a bug by its category and affected area, so a report without them can't score.
import type { BugReport } from '../../types'

/** The grading fields a report is missing, e.g. ['category', 'affected area']. */
export function missingForGrading(r: Pick<BugReport, 'category' | 'area'>): string[] {
  return [!r.category && 'category', !r.area && 'affected area'].filter(Boolean) as string[]
}

/** "category and affected area" */
export const listWords = (words: string[]) => (words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}` : (words[0] ?? ''))
