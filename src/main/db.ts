import Database from 'better-sqlite3'

export type DB = Database.Database

/**
 * Sıralı şema göçleri. Her eleman bir sürümdür; uygulanan sürüm `meta.schema_version`'da tutulur.
 * Var olan bir göçü değiştirmeyin — yeni sürüm olarak sona ekleyin.
 */
const MIGRATIONS: string[] = [
  // v1 — Aşama 1: ayarlar, puanlar, oyunlar
  `
  CREATE TABLE settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  CREATE TABLE ratings (
    kind       TEXT PRIMARY KEY,
    rating     REAL NOT NULL,
    rd         REAL NOT NULL,
    vol        REAL NOT NULL,
    count      INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE rating_history (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    kind       TEXT NOT NULL,
    rating     REAL NOT NULL,
    rd         REAL NOT NULL,
    delta      REAL NOT NULL,
    ref_id     INTEGER,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX idx_rating_history_kind ON rating_history(kind, created_at);
  CREATE TABLE games (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at   INTEGER NOT NULL,
    mode         TEXT NOT NULL,
    rated        INTEGER NOT NULL DEFAULT 0,
    white        TEXT NOT NULL,
    black        TEXT NOT NULL,
    user_color   TEXT,
    bot_id       TEXT,
    bot_elo      INTEGER,
    time_control TEXT NOT NULL,
    start_fen    TEXT,
    result       TEXT NOT NULL,
    termination  TEXT NOT NULL,
    plies        INTEGER NOT NULL,
    pgn          TEXT NOT NULL,
    eco          TEXT,
    opening      TEXT,
    tags         TEXT NOT NULL DEFAULT '[]',
    review       TEXT
  );
  CREATE INDEX idx_games_created ON games(created_at DESC);
  `
]

export function openDatabase(file: string): DB {
  const db = new Database(file)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  migrate(db)
  return db
}

export function migrate(db: DB): void {
  db.exec('CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)')
  const row = db.prepare("SELECT value FROM meta WHERE key = 'schema_version'").get() as { value: string } | undefined
  const current = row ? Number(row.value) : 0
  const setVersion = db.prepare(
    "INSERT INTO meta(key, value) VALUES('schema_version', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  )
  for (let i = current; i < MIGRATIONS.length; i++) {
    db.transaction(() => {
      db.exec(MIGRATIONS[i])
      setVersion.run(String(i + 1))
    })()
  }
}

export const SCHEMA_VERSION = MIGRATIONS.length
