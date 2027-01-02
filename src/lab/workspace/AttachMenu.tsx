// 📎 Attach in the Network panel and DB viewer: pick which bug report gets the evidence.
import { useEffect, useRef, useState } from 'react'
import type { Evidence, Ticket } from '../../types'
import { useProgress } from '../../store/progress'
import { Button } from '../../components/ui'
import { toast } from '../../components/Toasts'
import { draftSession } from '../session/session'
import { useWorkspace } from './workspaceStore'
import { attachChoices, attachEvidence } from './reportActions'

export function AttachMenu({ ticket, label, evidence, className }: { ticket: Ticket; label: string; evidence: () => Evidence; className?: string }) {
  const draft = useProgress((s) => s.drafts[ticket.id])
  const attachToNotes = useWorkspace((s) => s.attach)
  const setToolTab = useWorkspace((s) => s.setToolTab)
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (!draft) return null
  // While exploring, evidence goes straight into the session notes.
  const session = draftSession(ticket, draft)
  if (session?.phase === 'explore')
    return (
      <Button size="sm" variant="secondary" className={className} onClick={() => attachToNotes(evidence())}>
        📎 Attach to my notes
      </Button>
    )

  const choices = open ? attachChoices(ticket, draft) : []
  return (
    <div ref={box} className={`relative ${className ?? ''}`}>
      <Button size="sm" variant="secondary" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {label} ▾
      </Button>
      {open && (
        <div
          role="menu"
          aria-label="Attach to which report?"
          className="absolute right-0 z-30 mt-1 w-80 max-w-[85vw] rounded-lg border border-slate-200 bg-white p-1 text-sm shadow-lg"
        >
          <p className="px-2 pt-1 pb-1.5 text-xs font-semibold text-slate-500">Attach to…</p>
          {choices.length === 0 && <p className="px-2 pb-2 text-xs text-slate-500">You have no notes to write up yet.</p>}
          {choices.map((c, i) => (
            <button
              key={i}
              type="button"
              role="menuitem"
              disabled={c.full}
              className="flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
              onClick={() => {
                const res = attachEvidence(ticket.id, c.target, evidence())
                setOpen(false)
                toast({ icon: res.ok ? '📎' : '⚠️', title: res.title, body: res.body })
                if (res.ok) setToolTab('report')
              }}
            >
              <span aria-hidden>{c.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-slate-900">{c.label}</span>
                {(c.detail || c.full) && <span className="block text-xs text-slate-500">{c.full ? 'full (5 pieces of evidence)' : c.detail}</span>}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
