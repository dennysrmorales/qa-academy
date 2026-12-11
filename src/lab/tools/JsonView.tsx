export function JsonView({ value, maxHeight = 'max-h-72' }: { value: unknown; maxHeight?: string }) {
  const text = value === undefined ? '' : JSON.stringify(value, null, 2)
  return <pre className={`${maxHeight} overflow-auto rounded-md bg-slate-900 p-3 font-mono text-xs leading-relaxed whitespace-pre text-slate-100`}>{text}</pre>
}

const STATUS_TEXT: Record<number, string> = {
  200: 'OK',
  201: 'Created',
  204: 'No Content',
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  405: 'Method Not Allowed',
  409: 'Conflict',
  500: 'Internal Server Error',
}

export function StatusBadge({ status }: { status: number }) {
  const color = status >= 500 ? 'bg-rose-100 text-rose-800' : status >= 400 ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-800'
  return (
    <span className={`rounded px-1.5 py-0.5 font-mono text-xs font-semibold ${color}`}>
      {status} {STATUS_TEXT[status] ?? ''}
    </span>
  )
}
