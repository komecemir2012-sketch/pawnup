import type { BindParams, Database as SqlJsDatabase, SqlJsStatic, Statement as SqlJsStatement } from 'sql.js'

/**
 * Web sürümünde `better-sqlite3` yerine geçen küçük uyarlayıcı (Vite takma adı, bkz. vite.web.config.ts).
 * Masaüstünün veri kodu (repo, extraStore, statsStore, backupStore, puzzleDb) değişmeden sql.js (SQLite WASM)
 * üzerinde çalışır. Yalnızca o kodun kullandığı kısım uygulanır: prepare → run/get/all, exec, pragma,
 * transaction, close. Veritabanı bellekte durur; değişiklikler `onChange` ile kalıcı depoya yazdırılır.
 */

let SQL: SqlJsStatic | null = null
/** Açılıştan önce bir kez çağrılır (`initSqlJs` eşzamansızdır, `new Database` eşzamanlı olmalı). */
export function setSqlJs(mod: SqlJsStatic): void {
  SQL = mod
}

export interface WebDbOptions {
  readonly?: boolean
  fileMustExist?: boolean
  /** Açılış baytları (yoksa boş veritabanı) */
  data?: Uint8Array | null
  /** Her yazmadan sonra çağrılır */
  onChange?: () => void
}

type Params = unknown[]
type Row = Record<string, unknown>

function toValue(v: unknown): unknown {
  if (v === undefined) return null
  if (typeof v === 'boolean') return v ? 1 : 0
  if (typeof v === 'bigint') return Number(v)
  return v
}

/** better-sqlite3 tarzı bağlama: tek düz nesne → adlı (@ad, :ad, $ad), aksi halde sıralı. */
function toBind(params: Params): BindParams {
  if (params.length === 1 && params[0] && typeof params[0] === 'object' && !Array.isArray(params[0]) && !(params[0] instanceof Uint8Array)) {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(params[0] as Row)) {
      const val = toValue(v)
      out['@' + k] = val
      out[':' + k] = val
      out['$' + k] = val
    }
    return out as BindParams
  }
  const flat = params.length === 1 && Array.isArray(params[0]) ? (params[0] as unknown[]) : params
  return flat.map(toValue) as BindParams
}

const WRITE_RE = /^\s*(INSERT|UPDATE|DELETE|REPLACE|CREATE|DROP|ALTER|VACUUM)/i

export class Statement {
  readonly reader: boolean
  constructor(
    private readonly owner: Database,
    private readonly stmt: SqlJsStatement,
    readonly source: string
  ) {
    this.reader = !WRITE_RE.test(source)
  }

  private bind(params: Params): void {
    this.stmt.reset()
    if (params.length > 0) this.stmt.bind(toBind(params))
  }

  run(...params: Params): { changes: number; lastInsertRowid: number } {
    this.bind(params)
    try {
      while (this.stmt.step()) {
        /* sonuç satırlarını yoksay */
      }
    } finally {
      this.stmt.reset()
    }
    const changes = this.owner.raw.getRowsModified()
    const last = this.owner.raw.exec('SELECT last_insert_rowid() AS id')
    const lastInsertRowid = Number(last[0]?.values[0]?.[0] ?? 0)
    if (!this.reader) this.owner.touch()
    return { changes, lastInsertRowid }
  }

  get(...params: Params): Row | undefined {
    this.bind(params)
    try {
      return this.stmt.step() ? (this.stmt.getAsObject() as Row) : undefined
    } finally {
      this.stmt.reset()
    }
  }

  all(...params: Params): Row[] {
    this.bind(params)
    const rows: Row[] = []
    try {
      while (this.stmt.step()) rows.push(this.stmt.getAsObject() as Row)
    } finally {
      this.stmt.reset()
    }
    return rows
  }

  *iterate(...params: Params): IterableIterator<Row> {
    for (const r of this.all(...params)) yield r
  }
}

export default class Database {
  readonly raw: SqlJsDatabase
  readonly readonly: boolean
  private readonly cache = new Map<string, Statement>()
  private depth = 0
  private readonly onChange?: () => void
  open = true

  constructor(_name?: string, opts: WebDbOptions = {}) {
    if (!SQL) throw new Error('sql.js yüklenmedi')
    this.raw = opts.data ? new SQL.Database(opts.data) : new SQL.Database()
    this.readonly = !!opts.readonly
    this.onChange = opts.onChange
  }

  /** Yazma oldu: işlem (transaction) bitince kaydettir. */
  touch(): void {
    if (this.depth === 0) this.onChange?.()
  }

  prepare(source: string): Statement {
    let s = this.cache.get(source)
    if (!s) {
      s = new Statement(this, this.raw.prepare(source), source)
      this.cache.set(source, s)
    }
    return s
  }

  exec(source: string): this {
    this.raw.exec(source)
    if (WRITE_RE.test(source) || /\b(INSERT|UPDATE|DELETE|CREATE|ALTER|DROP)\b/i.test(source)) this.touch()
    return this
  }

  pragma(source: string): unknown[] {
    // WAL bellekteki veritabanında anlamsız; sessizce geç
    if (/journal_mode/i.test(source)) return []
    const res = this.raw.exec(`PRAGMA ${source}`)
    return res.flatMap((r) => r.values.map((v) => Object.fromEntries(r.columns.map((c, i) => [c, v[i]]))))
  }

  transaction<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
    return (...args: A): R => {
      const name = `sp${this.depth}`
      const outer = this.depth === 0
      this.raw.exec(outer ? 'BEGIN' : `SAVEPOINT ${name}`)
      this.depth++
      try {
        const out = fn(...args)
        this.depth--
        this.raw.exec(outer ? 'COMMIT' : `RELEASE ${name}`)
        if (outer) this.onChange?.()
        return out
      } catch (e) {
        this.depth--
        this.raw.exec(outer ? 'ROLLBACK' : `ROLLBACK TO ${name}; RELEASE ${name}`)
        throw e
      }
    }
  }

  /** Kalıcı depoya yazmak için tüm veritabanının baytları */
  serialize(): Uint8Array {
    return this.raw.export()
  }

  close(): void {
    if (!this.open) return
    for (const s of this.cache.values()) {
      try {
        ;(s as unknown as { stmt: SqlJsStatement }).stmt.free()
      } catch {
        /* yoksay */
      }
    }
    this.cache.clear()
    this.raw.close()
    this.open = false
  }
}

// better-sqlite3 tip adlarıyla uyum (import type Database from 'better-sqlite3' → Database.Database)
// eslint-disable-next-line @typescript-eslint/no-namespace
export declare namespace Database {
  type Database = import('./sqlite').default
}
