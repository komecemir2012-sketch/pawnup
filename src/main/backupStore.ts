import type { DB } from './db'
import { SCHEMA_VERSION } from './db'
import type { BackupCounts } from '../shared/api'

/**
 * Yedekleme / geri yükleme / sıfırlama. Electron'dan bağımsızdır (testte bellek içi veritabanıyla çalışır).
 * Yedek tek bir JSON dosyasıdır: kullanıcı tablolarının satırları olduğu gibi dökülür.
 * Bulmaca veritabanı (salt okunur, uygulamayla gelir) yedeğe girmez.
 */
export const BACKUP_FORMAT = 'hamle-backup'
export const BACKUP_VERSION = 1

/** Silme sırası çocuk → ebeveyn (user_puzzles → games); ekleme sırası bunun tersi. */
export const USER_TABLES = [
  'settings',
  'ratings',
  'rating_history',
  'games',
  'puzzle_attempts',
  'srs_cards',
  'puzzle_runs',
  'daily_puzzles',
  'user_puzzles',
  'repertoires',
  'kv',
  'activity'
] as const

export type UserTable = (typeof USER_TABLES)[number]
type Row = Record<string, string | number | null>

export interface BackupFile {
  format: typeof BACKUP_FORMAT
  version: number
  /** Yedeği alan uygulamanın şema sürümü */
  schema: number
  createdAt: string
  appVersion: string
  tables: Record<string, Row[]>
}

export type BackupError = 'format' | 'newer' | 'corrupt'

export class BackupFormatError extends Error {
  constructor(public readonly code: BackupError) {
    super(`Geçersiz yedek: ${code}`)
  }
}

const isPlainObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Dosya içeriğini doğrular; sorun varsa BackupFormatError fırlatır. */
export function parseBackup(text: string): BackupFile {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new BackupFormatError('format')
  }
  if (!isPlainObject(data) || data.format !== BACKUP_FORMAT || !isPlainObject(data.tables)) throw new BackupFormatError('format')
  if (typeof data.version !== 'number' || typeof data.schema !== 'number') throw new BackupFormatError('format')
  if (data.version > BACKUP_VERSION || data.schema > SCHEMA_VERSION) throw new BackupFormatError('newer')
  const tables: Record<string, Row[]> = {}
  for (const name of USER_TABLES) {
    const rows = data.tables[name]
    if (rows === undefined) continue
    if (!Array.isArray(rows)) throw new BackupFormatError('corrupt')
    for (const row of rows) {
      if (!isPlainObject(row)) throw new BackupFormatError('corrupt')
      for (const v of Object.values(row)) {
        if (v !== null && typeof v !== 'string' && typeof v !== 'number') throw new BackupFormatError('corrupt')
      }
    }
    tables[name] = rows as Row[]
  }
  return {
    format: BACKUP_FORMAT,
    version: data.version,
    schema: data.schema,
    createdAt: typeof data.createdAt === 'string' ? data.createdAt : '',
    appVersion: typeof data.appVersion === 'string' ? data.appVersion : '',
    tables
  }
}

export function countsOf(tables: Record<string, unknown[]>): BackupCounts {
  const n = (t: UserTable): number => tables[t]?.length ?? 0
  return {
    games: n('games'),
    puzzleAttempts: n('puzzle_attempts'),
    cards: n('srs_cards'),
    repertoires: n('repertoires'),
    myPuzzles: n('user_puzzles'),
    progress: n('kv'),
    settings: n('settings')
  }
}

export interface BackupStore {
  dump(appVersion: string, now?: Date): BackupFile
  /** Tüm kullanıcı verisini yedektekilerle değiştirir (tek işlem; hata olursa hiçbir şey değişmez). */
  restore(file: BackupFile): BackupCounts
  /** Tüm kullanıcı verisini siler (ayarlar dahil). */
  reset(): void
  counts(): BackupCounts
}

export function createBackupStore(db: DB): BackupStore {
  const columnsOf = (table: string): string[] =>
    (db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((c) => c.name)

  const clearAll = (): void => {
    for (const t of [...USER_TABLES].reverse()) db.prepare(`DELETE FROM ${t}`).run()
    // AUTOINCREMENT sayaçları da sıfırlansın (tablo yoksa hata vermesin)
    const hasSeq = db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'sqlite_sequence'").get()
    if (hasSeq) db.prepare('DELETE FROM sqlite_sequence').run()
  }

  const readAll = (): Record<string, Row[]> => {
    const tables: Record<string, Row[]> = {}
    for (const t of USER_TABLES) tables[t] = db.prepare(`SELECT * FROM ${t}`).all() as Row[]
    return tables
  }

  return {
    dump(appVersion, now = new Date()) {
      return {
        format: BACKUP_FORMAT,
        version: BACKUP_VERSION,
        schema: SCHEMA_VERSION,
        createdAt: now.toISOString(),
        appVersion,
        tables: db.transaction(readAll)()
      }
    },

    restore(file) {
      db.transaction(() => {
        clearAll()
        for (const t of USER_TABLES) {
          const rows = file.tables[t]
          if (!rows || rows.length === 0) continue
          const known = columnsOf(t)
          // eski yedeklerde olmayan sütunlar varsayılan değerini alır; bilinmeyen sütunlar yok sayılır
          const cols = known.filter((c) => rows.some((r) => c in r))
          if (cols.length === 0) continue
          const insert = db.prepare(`INSERT INTO ${t}(${cols.join(', ')}) VALUES(${cols.map((c) => `@${c}`).join(', ')})`)
          for (const row of rows) {
            const params: Row = {}
            for (const c of cols) params[c] = row[c] ?? null
            insert.run(params)
          }
        }
      })()
      return countsOf(file.tables)
    },

    reset() {
      db.transaction(clearAll)()
    },

    counts() {
      const out: Record<string, unknown[]> = {}
      for (const t of USER_TABLES) {
        const { n } = db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get() as { n: number }
        out[t] = new Array(n)
      }
      return countsOf(out)
    }
  }
}
