import type { WidgetConfig } from '../types'
import { useProgress } from '../store/progress'
import { Pill } from '../components/ui'
import { MatchWidget, OrderWidget, PickWidget, SortWidget } from './GenericWidgets'
import { A11yFinder, BugRater, RequestStepper, TestCaseWriter } from './CustomWidgets'
import { ApiConsoleWidget, SqlPlaygroundWidget } from './LabWidgets'

export function WidgetHost({ widget }: { widget: WidgetConfig }) {
  const done = useProgress((s) => s.widgetsDone.includes(widget.id))
  const completeWidget = useProgress((s) => s.completeWidget)
  const onDone = () => {
    if (!useProgress.getState().widgetsDone.includes(widget.id)) completeWidget(widget.id)
  }

  let body: React.ReactNode
  switch (widget.kind) {
    case 'order':
      body = <OrderWidget w={widget} onDone={onDone} />
      break
    case 'match':
      body = <MatchWidget w={widget} onDone={onDone} />
      break
    case 'sort':
      body = <SortWidget w={widget} onDone={onDone} />
      break
    case 'pick':
      body = <PickWidget w={widget} onDone={onDone} />
      break
    case 'testCaseWriter':
      body = <TestCaseWriter onDone={onDone} />
      break
    case 'bugRater':
      body = <BugRater onDone={onDone} />
      break
    case 'requestStepper':
      body = <RequestStepper onDone={onDone} />
      break
    case 'apiConsole':
      body = <ApiConsoleWidget onDone={onDone} />
      break
    case 'sqlPlayground':
      body = <SqlPlaygroundWidget onDone={onDone} />
      break
    case 'a11yFinder':
      body = <A11yFinder onDone={onDone} />
      break
  }

  return (
    <section className="rounded-2xl border-2 border-brand-100 bg-brand-50/40 p-5" aria-labelledby={`${widget.id}-title`}>
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <Pill color="violet">Interactive</Pill>
        {done && <Pill color="green">✓ Done</Pill>}
      </div>
      <h2 id={`${widget.id}-title`} className="text-lg font-semibold text-slate-900">
        {widget.title}
      </h2>
      <p className="mb-4 text-sm text-slate-600">{widget.instructions}</p>
      {body}
    </section>
  )
}
