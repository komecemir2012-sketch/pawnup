// Salt okunur bulmaca veritabanının (resources/data/puzzles.db) şeması.
// scripts/build-puzzles.mjs bu dosyayı doğrudan içe aktarır (Node tip ayıklama), bu yüzden
// burada yalnızca düz TypeScript kullanılır: içe aktarma yok, enum/namespace yok.

export const PUZZLE_DB_VERSION = 1

export const PUZZLE_DB_SCHEMA = `
CREATE TABLE info (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE puzzles (
  rid        INTEGER PRIMARY KEY,
  id         TEXT NOT NULL UNIQUE,
  fen        TEXT NOT NULL,
  moves      TEXT NOT NULL,
  rating     INTEGER NOT NULL,
  rd         INTEGER NOT NULL,
  popularity INTEGER NOT NULL,
  plays      INTEGER NOT NULL,
  themes     TEXT NOT NULL,
  openings   TEXT NOT NULL DEFAULT ''
);
CREATE INDEX idx_puzzles_rating ON puzzles(rating);
CREATE TABLE tags (
  id    INTEGER PRIMARY KEY,
  kind  TEXT NOT NULL,
  name  TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  UNIQUE(kind, name)
);
CREATE TABLE puzzle_tags (
  tag_id INTEGER NOT NULL,
  rating INTEGER NOT NULL,
  rid    INTEGER NOT NULL,
  PRIMARY KEY (tag_id, rating, rid)
) WITHOUT ROWID;
`

/** Etiket türleri: Lichess temaları ve açılış aileleri (OpeningTags'in ilk etiketi). */
export type PuzzleTagKind = 'theme' | 'opening'
