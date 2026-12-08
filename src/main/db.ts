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
  `,
  // v2 — Aşama 2: bulmaca denemeleri, aralıklı tekrar kartları, rush/survival skorları, günlük bulmaca
  `
  CREATE TABLE puzzle_attempts (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    puzzle_id     TEXT NOT NULL,
    mode          TEXT NOT NULL,
    success       INTEGER NOT NULL,
    time_ms       INTEGER NOT NULL,
    hints         INTEGER NOT NULL DEFAULT 0,
    puzzle_rating INTEGER NOT NULL,
    rating_before REAL,
    rating_after  REAL,
    created_at    INTEGER NOT NULL
  );
  CREATE INDEX idx_puzzle_attempts_puzzle ON puzzle_attempts(puzzle_id);
  CREATE INDEX idx_puzzle_attempts_created ON puzzle_attempts(created_at);
  CREATE TABLE srs_cards (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    deck          TEXT NOT NULL,
    ref           TEXT NOT NULL,
    payload       TEXT NOT NULL DEFAULT '{}',
    ease          REAL NOT NULL,
    interval_days INTEGER NOT NULL,
    reps          INTEGER NOT NULL,
    lapses        INTEGER NOT NULL,
    due_at        INTEGER NOT NULL,
    last_at       INTEGER,
    created_at    INTEGER NOT NULL,
    UNIQUE(deck, ref)
  );
  CREATE INDEX idx_srs_due ON srs_cards(deck, due_at);
  CREATE TABLE puzzle_runs (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    mode        TEXT NOT NULL,
    score       INTEGER NOT NULL,
    mistakes    INTEGER NOT NULL,
    duration_ms INTEGER NOT NULL,
    created_at  INTEGER NOT NULL
  );
  CREATE INDEX idx_puzzle_runs_mode ON puzzle_runs(mode, score DESC);
  CREATE TABLE daily_puzzles (
    date       TEXT PRIMARY KEY,
    puzzle_id  TEXT NOT NULL,
    target     INTEGER NOT NULL,
    status     TEXT NOT NULL DEFAULT 'pending',
    created_at INTEGER NOT NULL
  );
  `,
  // v3 — Aşama 3: kütüphane alanları, inceleme doğrulukları, oyunlardan üretilen bulmacalar
  `
  ALTER TABLE games ADD COLUMN event TEXT;
  ALTER TABLE games ADD COLUMN site TEXT;
  ALTER TABLE games ADD COLUMN game_date TEXT;
  ALTER TABLE games ADD COLUMN acc_white REAL;
  ALTER TABLE games ADD COLUMN acc_black REAL;
  CREATE INDEX idx_games_mode ON games(mode, created_at DESC);
  CREATE TABLE user_puzzles (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    game_id    INTEGER NOT NULL REFERENCES games(id) ON DELETE CASCADE,
    ply        INTEGER NOT NULL,
    color      TEXT NOT NULL,
    fen        TEXT NOT NULL,
    moves      TEXT NOT NULL,
    alts       TEXT NOT NULL DEFAULT '',
    cls        TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    UNIQUE(game_id, ply)
  );
  `,
  // v4 — Aşama 4-6: repertuvarlar, genel anahtar-değer deposu (ders ilerlemesi, rozetler, hedefler), etkinlik günlüğü
  `
  CREATE TABLE repertoires (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT NOT NULL,
    color      TEXT NOT NULL,
    pgn        TEXT NOT NULL,
    pack_id    TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE kv (
    key        TEXT PRIMARY KEY,
    value      TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE activity (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    kind       TEXT NOT NULL,
    ref        TEXT NOT NULL DEFAULT '',
    value      REAL NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX idx_activity_created ON activity(created_at);
  CREATE INDEX idx_activity_kind ON activity(kind, created_at);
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
