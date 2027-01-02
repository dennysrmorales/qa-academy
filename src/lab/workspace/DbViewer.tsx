import type { Ticket } from '../../types'
import { APP_TABLES } from '../db/seed'
import { SqlConsole } from '../tools/SqlConsole'
import { AttachMenu } from './AttachMenu'
import { useWorkspace } from './workspaceStore'

export function DbViewer({ ticket }: { ticket: Ticket }) {
  const appIds = ticket.appIds
  const setLastSql = useWorkspace((s) => s.setLastSql)
  const tables = [...new Set(appIds.flatMap((a) => APP_TABLES[a]))]
  return (
    <div className="p-3">
      <p className="mb-2 text-xs text-slate-500">Read-only SQL on the staging database for this ticket's app{appIds.length > 1 ? 's' : ''}.</p>
      <SqlConsole
        tables={tables}
        onResult={(sql, r) => setLastSql({ kind: 'sql', summary: `SQL: ${sql.slice(0, 80)}`, payload: { sql, columns: r.columns, rows: r.rows.slice(0, 50) } })}
        actions={(sql, r) => (
          <AttachMenu
            ticket={ticket}
            label="📎 Attach this result to a bug report"
            evidence={() => ({ kind: 'sql', summary: `SQL: ${sql.slice(0, 80)}`, payload: { sql, columns: r.columns, rows: r.rows.slice(0, 50) } })}
          />
        )}
      />
    </div>
  )
}
