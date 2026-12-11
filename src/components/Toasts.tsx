// Lightweight notifications (badge earned, progress imported, etc.).
import { useEffect } from 'react'
import { create } from 'zustand'

type Toast = { id: number; title: string; body?: string; icon?: string }

export const useToasts = create<{ toasts: Toast[]; push(t: Omit<Toast, 'id'>): void; dismiss(id: number): void }>((set) => ({
  toasts: [],
  push: (t) => set((s) => ({ toasts: [...s.toasts, { ...t, id: Date.now() + Math.random() }] })),
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))

export const toast = (t: Omit<Toast, 'id'>) => useToasts.getState().push(t)

function ToastItem({ t }: { t: Toast }) {
  const dismiss = useToasts((s) => s.dismiss)
  useEffect(() => {
    const h = setTimeout(() => dismiss(t.id), 5000)
    return () => clearTimeout(h)
  }, [t.id, dismiss])
  return (
    <div role="status" className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3 pr-2 shadow-lg">
      {t.icon && <span className="text-2xl" aria-hidden>{t.icon}</span>}
      <div className="flex-1">
        <p className="text-sm font-semibold text-slate-900">{t.title}</p>
        {t.body && <p className="text-sm text-slate-600">{t.body}</p>}
      </div>
      <button type="button" onClick={() => dismiss(t.id)} className="rounded p-1 text-slate-400 hover:text-slate-700" aria-label="Dismiss">
        ✕
      </button>
    </div>
  )
}

export function Toasts() {
  const toasts = useToasts((s) => s.toasts)
  return (
    <div aria-live="polite" className="fixed right-4 bottom-4 z-50 flex w-80 flex-col gap-2">
      {toasts.map((t) => (
        <ToastItem key={t.id} t={t} />
      ))}
    </div>
  )
}
