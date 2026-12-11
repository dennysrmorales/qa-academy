import type { AppId } from '../../types'
import { APP_TABLES } from '../db/seed'
import { SqlConsole } from '../tools/SqlConsole'
import { Button } from '../../components/ui'
import { useWorkspace } from './workspaceStore'

export function DbViewer({ appIds }: { appIds: AppId[] }) {
  const attach = useWorkspace((s) => s.attach)
  const setLastSql = useWorkspace((s) => s.setLastSql)
  const tables = [...new Set(appIds.flatMap((a) => APP_TABLES[a]))]
  return (
    <div className="p-3">
      <p className="mb-2 text-xs text-slate-500">Read-only SQL on the staging database for this ticket's app{appIds.length > 1 ? 's' : ''}.</p>
      <SqlConsole
        tables={tables}
        onResult={(sql, r) => setLastSql({ kind: 'sql', summary: `SQL: ${sql.slice(0, 80)}`, payload: { sql, columns: r.columns, rows: r.rows.slice(0, 50) } })}
        actions={(sql, r) => (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => attach({ kind: 'sql', summary: `SQL: ${sql.slice(0, 80)}`, payload: { sql, columns: r.columns, rows: r.rows.slice(0, 50) } })}
          >
            📎 Attach this result to a bug report
          </Button>
        )}
      />
    </div>
  )
}
