// Non-persisted state shared by the ticket workspace panels.
import { create } from 'zustand'
import type { Evidence, Screenshot } from '../../types'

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
  /** Captures the app tab that's showing and uploads it. Null when there's nothing to capture. */
  captureApp: (() => Promise<Screenshot>) | null
  setCaptureApp(fn: (() => Promise<Screenshot>) | null): void
  /** Screenshots captured from the app area, waiting to go into the open report (or a new one). */
  pendingShots: Screenshot[]
  attachShot(s: Screenshot): void
  takeShots(): Screenshot[]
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
  captureApp: null,
  setCaptureApp: (captureApp) => set({ captureApp }),
  pendingShots: [],
  attachShot: (s) => set((st) => ({ pendingShots: [...st.pendingShots, s], toolTab: 'report' })),
  takeShots: () => {
    const shots = get().pendingShots
    if (shots.length) set({ pendingShots: [] })
    return shots
  },
}))
