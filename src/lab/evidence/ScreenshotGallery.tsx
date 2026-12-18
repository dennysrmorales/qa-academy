// Thumbnails of a report's screenshots. Click one to see it full size. In the report form
// (onChange given) each also gets a caption box, Move earlier and Remove.
import { useEffect, useRef, useState } from 'react'
import type { Screenshot } from '../../types'
import { screenshotUrl } from './screenshots'

function Thumb({ shot, label, onOpen }: { shot: Screenshot; label: string; onOpen(): void }) {
  const [failed, setFailed] = useState(false)
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Enlarge ${label}`}
      className="block h-20 w-32 overflow-hidden rounded-md border border-slate-300 bg-slate-100 hover:ring-2 hover:ring-brand-400 focus-visible:ring-2 focus-visible:ring-brand-500"
    >
      {failed ? (
        <span className="grid h-full place-items-center px-1 text-center text-[11px] text-slate-500" title="The image isn't on this computer's server (deleted, or from another computer's backup).">
          🖼 Image not available
        </span>
      ) : (
        <img src={screenshotUrl(shot.id)} alt={label} loading="lazy" className="h-full w-full object-cover object-top" onError={() => setFailed(true)} />
      )}
    </button>
  )
}

const labelFor = (s: Screenshot, i: number) => (s.caption ? `screenshot ${i + 1}: ${s.caption}` : `screenshot ${i + 1}`)

export function ScreenshotGallery({ shots, onChange }: { shots: Screenshot[]; onChange?(shots: Screenshot[]): void }) {
  const [open, setOpen] = useState<number | null>(null)
  if (shots.length === 0) return null
  const edit = (i: number, patch: Partial<Screenshot>) => onChange?.(shots.map((s, j) => (j === i ? { ...s, ...patch } : s)))
  const move = (i: number) => onChange?.(shots.map((s, j) => (j === i - 1 ? shots[i] : j === i ? shots[i - 1] : s)))
  return (
    <>
      <ul className="flex flex-wrap gap-2" aria-label="Screenshots">
        {shots.map((s, i) => (
          <li key={`${s.id}-${i}`} className="w-32 text-xs">
            <Thumb shot={s} label={labelFor(s, i)} onOpen={() => setOpen(i)} />
            {onChange ? (
              <>
                <label className="sr-only" htmlFor={`shot-cap-${i}`}>
                  Caption for screenshot {i + 1}
                </label>
                <input
                  id={`shot-cap-${i}`}
                  value={s.caption}
                  maxLength={80}
                  placeholder="Caption, e.g. Before"
                  onChange={(e) => edit(i, { caption: e.target.value })}
                  className="mt-1 w-full rounded border border-slate-300 px-1.5 py-0.5 text-xs"
                />
                <div className="mt-0.5 flex justify-between">
                  {i > 0 ? (
                    <button type="button" className="text-brand-700 underline" onClick={() => move(i)} aria-label={`Move screenshot ${i + 1} earlier`}>
                      ◀ Earlier
                    </button>
                  ) : (
                    <span />
                  )}
                  <button type="button" className="text-rose-700 underline" onClick={() => onChange(shots.filter((_, j) => j !== i))} aria-label={`Remove screenshot ${i + 1}`}>
                    Remove
                  </button>
                </div>
              </>
            ) : (
              s.caption && <p className="mt-0.5 truncate text-slate-600" title={s.caption}>{s.caption}</p>
            )}
          </li>
        ))}
      </ul>
      {open !== null && shots[open] && <Lightbox shots={shots} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </>
  )
}

function Lightbox({ shots, index, onIndex, onClose }: { shots: Screenshot[]; index: number; onIndex(i: number): void; onClose(): void }) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const shot = shots[index]
  const prev = () => onIndex((index - 1 + shots.length) % shots.length)
  const next = () => onIndex((index + 1) % shots.length)
  useEffect(() => {
    closeRef.current?.focus()
  }, [])
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-900/80 p-4"
      onClick={onClose}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose()
        if (e.key === 'ArrowLeft' && shots.length > 1) prev()
        if (e.key === 'ArrowRight' && shots.length > 1) next()
      }}
    >
      <div role="dialog" aria-modal="true" aria-label={labelFor(shot, index)} className="flex max-h-full max-w-full flex-col items-center gap-2" onClick={(e) => e.stopPropagation()}>
        <div className="flex w-full items-center justify-between gap-4 text-sm text-white">
          <span>
            {index + 1} of {shots.length}
            {shot.caption && <> · {shot.caption}</>}
          </span>
          <button ref={closeRef} type="button" onClick={onClose} className="rounded bg-white/10 px-2 py-0.5 hover:bg-white/20">
            ✕ Close
          </button>
        </div>
        {failed === shot.id ? (
          <p className="rounded bg-white p-6 text-sm text-slate-600">🖼 This image isn't available on this computer.</p>
        ) : (
          <img src={screenshotUrl(shot.id)} alt={labelFor(shot, index)} className="max-h-[80vh] max-w-[90vw] rounded bg-white object-contain shadow-2xl" onError={() => setFailed(shot.id)} />
        )}
        {shots.length > 1 && (
          <div className="flex gap-2">
            <button type="button" onClick={prev} className="rounded bg-white/10 px-3 py-1 text-sm text-white hover:bg-white/20" aria-label="Previous screenshot">
              ← Previous
            </button>
            <button type="button" onClick={next} className="rounded bg-white/10 px-3 py-1 text-sm text-white hover:bg-white/20" aria-label="Next screenshot">
              Next →
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
