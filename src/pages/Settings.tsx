import { useRef, useState } from 'react'
import { useProgress } from '../store/progress'
import { Button, Card } from '../components/ui'
import { toast } from '../components/Toasts'
import { useSyncStatus } from '../store/serverSync'
import type { SyncStatus } from '../store/serverSync'
import { formatDateTime } from '../lab/clock'

const SYNC_TEXT: Record<SyncStatus, { dot: string; label: string; body: string }> = {
  synced: { dot: 'bg-emerald-500', label: 'Saved on the server', body: 'Your progress is saved in the QA Academy database on this computer (data/qa-academy.db), with a copy in this browser.' },
  saving: { dot: 'bg-sky-500', label: 'Saving…', body: 'Sending your latest changes to the server.' },
  connecting: { dot: 'bg-slate-400', label: 'Connecting…', body: 'Looking for the QA Academy server.' },
  offline: {
    dot: 'bg-amber-500',
    label: 'Server not reachable',
    body: 'Your progress is kept in this browser for now and will be saved to the server as soon as it is back. Start it with npm run dev.',
  },
  off: { dot: 'bg-slate-300', label: 'Browser only', body: 'This build saves progress in this browser only.' },
}

function StorageCard() {
  const { status, version, lastSyncedAt, note } = useSyncStatus()
  const t = SYNC_TEXT[status]
  return (
    <Card className="space-y-2 p-5">
      <h2 className="font-semibold text-slate-900">Where your progress is saved</h2>
      <p className="flex items-center gap-2 text-sm font-medium text-slate-900" role="status">
        <span className={`h-2.5 w-2.5 rounded-full ${t.dot}`} aria-hidden />
        {t.label}
      </p>
      <p className="text-sm text-slate-600">{t.body}</p>
      {note && <p className="text-sm text-amber-800">{note}</p>}
      {(version !== null || lastSyncedAt) && (
        <p className="text-xs text-slate-500">
          {version !== null && <>Server version {version}</>}
          {lastSyncedAt && <> · last saved {formatDateTime(lastSyncedAt)}</>}
          {' · '}
          <a href="/api/stats" target="_blank" rel="noreferrer" className="underline">
            your stats (JSON)
          </a>
          {' · '}
          <a href="/docs" target="_blank" rel="noreferrer" className="underline">
            API docs
          </a>
        </p>
      )}
    </Card>
  )
}

export function SettingsPage() {
  const settings = useProgress((s) => s.settings)
  const updateSettings = useProgress((s) => s.updateSettings)
  const exportJson = useProgress((s) => s.exportJson)
  const importJson = useProgress((s) => s.importJson)
  const resetAll = useProgress((s) => s.resetAll)
  const fileRef = useRef<HTMLInputElement>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)

  const download = () => {
    const blob = new Blob([exportJson()], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `qa-academy-progress-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return
    const error = importJson(await file.text())
    setImportError(error)
    if (!error) toast({ title: 'Progress imported', icon: '📥' })
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Settings</h1>

      <StorageCard />

      <Card className="space-y-3 p-5">
        <h2 className="font-semibold text-slate-900">Move your progress</h2>
        <p className="text-sm text-slate-600">
          Export your progress as a file to back it up or move it to another computer, then import it there. Importing replaces your progress here and on the server.
          Screenshots aren't in the export file: they stay in the data/evidence folder on this computer, so back up the whole data folder to keep them.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button onClick={download}>Export progress</Button>
          <Button variant="secondary" onClick={() => fileRef.current?.click()}>
            Import progress…
          </Button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" aria-label="Choose a progress file" onChange={(e) => onFile(e.target.files?.[0])} />
        </div>
        {importError && (
          <p role="alert" className="text-sm text-rose-700">
            {importError}
          </p>
        )}
      </Card>

      <Card className="space-y-3 p-5">
        <h2 className="font-semibold text-slate-900">Hints</h2>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-1 accent-brand-600" checked={settings.confirmHints} onChange={(e) => updateSettings({ confirmHints: e.target.checked })} />
          <span>
            <span className="font-medium text-slate-900">Ask before revealing a hint</span>
            <br />
            <span className="text-slate-600">Each hint costs 5 points on that ticket.</span>
          </span>
        </label>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-1 accent-brand-600" checked={settings.hintsHidden} onChange={(e) => updateSettings({ hintsHidden: e.target.checked })} />
          <span>
            <span className="font-medium text-slate-900">Hide hints completely</span>
            <br />
            <span className="text-slate-600">For when you want to work tickets like the real job.</span>
          </span>
        </label>
      </Card>

      <Card className="space-y-3 border-rose-200 p-5">
        <h2 className="font-semibold text-slate-900">Reset progress</h2>
        <p className="text-sm text-slate-600">Deletes every lesson, quiz score, ticket attempt, badge and XP, in this browser and on the server. Export first if you might want it back.</p>
        {confirmReset ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-medium text-rose-800">Delete all progress? This can't be undone.</span>
            <Button
              variant="danger"
              onClick={() => {
                resetAll()
                setConfirmReset(false)
                toast({ title: 'Progress reset', icon: '🧹' })
              }}
            >
              Yes, delete everything
            </Button>
            <Button variant="secondary" onClick={() => setConfirmReset(false)}>
              Cancel
            </Button>
          </div>
        ) : (
          <Button variant="danger" onClick={() => setConfirmReset(true)}>
            Reset progress…
          </Button>
        )}
      </Card>
    </div>
  )
}
