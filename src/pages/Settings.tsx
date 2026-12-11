import { useRef, useState } from 'react'
import { useProgress } from '../store/progress'
import { Button, Card } from '../components/ui'
import { toast } from '../components/Toasts'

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

      <Card className="space-y-3 p-5">
        <h2 className="font-semibold text-slate-900">Move your progress</h2>
        <p className="text-sm text-slate-600">
          Progress is saved in this browser only. Export it as a file to back it up or move it to another computer, then import it there.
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
        <p className="text-sm text-slate-600">Deletes every lesson, quiz score, ticket attempt, badge and XP in this browser. Export first if you might want it back.</p>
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
