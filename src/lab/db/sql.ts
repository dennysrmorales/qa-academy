import initSqlJs from 'sql.js'
import type { Database, SqlJsStatic } from 'sql.js'

export type Db = Database
export type Row = Record<string, string | number | null>

let locateFile: ((file: string) => string) | undefined
let sqlPromise: Promise<SqlJsStatic> | null = null

/** In the browser the wasm file is served by Vite; call this once at startup. Node/Vitest needs no setup. */
export function configureSqlWasm(wasmUrl: string) {
  locateFile = () => wasmUrl
}

export function loadSql(): Promise<SqlJsStatic> {
  if (!sqlPromise) sqlPromise = initSqlJs(locateFile ? { locateFile } : undefined)
  return sqlPromise
}

/** Run a query and return plain row objects. */
export function all(db: Db, sql: string, params: (string | number | null)[] = []): Row[] {
  const stmt = db.prepare(sql)
  try {
    stmt.bind(params)
    const rows: Row[] = []
    while (stmt.step()) rows.push(stmt.getAsObject() as Row)
    return rows
  } finally {
    stmt.free()
  }
}

export function one(db: Db, sql: string, params: (string | number | null)[] = []): Row | undefined {
  return all(db, sql, params)[0]
}

export function run(db: Db, sql: string, params: (string | number | null)[] = []): number {
  db.run(sql, params)
  const r = one(db, 'SELECT last_insert_rowid() AS id')
  return Number(r?.id ?? 0)
}

export type QueryResult = { columns: string[]; rows: (string | number | null)[][] }

/** Read-only query for the DB viewer and SQL playground. Rejects anything that could change data. */
export function readOnlyQuery(db: Db, sql: string): QueryResult {
  const cleaned = sql.trim().replace(/;+\s*$/, '')
  if (!cleaned) throw new Error('Type a query first.')
  if (cleaned.includes(';')) throw new Error('Run one query at a time.')
  if (!/^(select|with)\b/i.test(cleaned)) {
    throw new Error('This console is read-only: only SELECT queries are allowed.')
  }
  if (/\b(insert|update|delete|drop|alter|create|replace|attach|pragma)\b/i.test(cleaned.replace(/'[^']*'/g, "''"))) {
    throw new Error('This console is read-only: only SELECT queries are allowed.')
  }
  const res = db.exec(cleaned)
  if (res.length === 0) return { columns: [], rows: [] }
  return { columns: res[0].columns, rows: res[0].values as (string | number | null)[][] }
}
