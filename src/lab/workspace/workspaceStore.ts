// Non-persisted state shared by the ticket workspace panels.
import { create } from 'zustand'
import type { Evidence } from '../../types'

export type ToolTab = 'report' | 'checklist' | 'network' | 'db'

type WorkspaceState = {
  toolTab: ToolTab
  setToolTab(t: ToolTab): void
  /** Evidence picked in the Network panel or DB viewer, waiting to be attached to a report. */
  pendingEvidence: Evidence | null
  attach(e: Evidence): void
  takeEvidence(): Evidence | null
  lastSql: Evidence | null
  setLastSql(e: Evidence | null): void
}

export const useWorkspace = create<WorkspaceState>((set, get) => ({
  toolTab: 'report',
  setToolTab: (toolTab) => set({ toolTab }),
  pendingEvidence: null,
  attach: (e) => set({ pendingEvidence: e, toolTab: 'report' }),
  takeEvidence: () => {
    const e = get().pendingEvidence
    set({ pendingEvidence: null })
    return e
  },
  lastSql: null,
  setLastSql: (lastSql) => set({ lastSql }),
}))
