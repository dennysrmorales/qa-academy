// Request and SQL evidence on a bug report: several per report, old single-item reports included.
import type { BugReport, Evidence } from '../../types'

export const MAX_EVIDENCE_PER_REPORT = 5

/** The report's evidence as a list, whichever shape it was saved in. */
export function evidenceList(r: Pick<BugReport, 'evidence'>): Evidence[] {
  const e = r.evidence
  if (!e) return []
  return Array.isArray(e) ? e : [e]
}

const same = (a: Evidence, b: Evidence) => a.kind === b.kind && a.summary === b.summary && JSON.stringify(a.payload) === JSON.stringify(b.payload)

export type AddEvidenceResult = { report: BugReport; outcome: 'added' | 'duplicate' | 'full' }

/** Adds one item, unless the report already has it or is full. */
export function addEvidence(r: BugReport, ev: Evidence): AddEvidenceResult {
  const list = evidenceList(r)
  if (list.some((x) => same(x, ev))) return { report: r, outcome: 'duplicate' }
  if (list.length >= MAX_EVIDENCE_PER_REPORT) return { report: r, outcome: 'full' }
  return { report: { ...r, evidence: [...list, ev] }, outcome: 'added' }
}

/** Removes the item at `index`. The field is left out when nothing remains. */
export function removeEvidence(r: BugReport, index: number): BugReport {
  const list = evidenceList(r).filter((_, i) => i !== index)
  const { evidence: _drop, ...rest } = r
  return list.length ? { ...rest, evidence: list } : rest
}
