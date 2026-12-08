import Database from 'better-sqlite3'
import { PUZZLE_DB_SCHEMA } from '@shared/puzzleSchema'

/** Siyah Nf6?? oynar, beyaz Vxf7# ile mat eder (1 hamlede mat). */
export const SCHOLAR = {
  fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3',
  moves: 'g8f6 h5f7',
  themes: 'mate mateIn1 oneMove opening',
  openings: 'Italian_Game Italian_Game_Other_Lines'
}

/** Siyah a6 oynar; 1.Kd8+ Kxd8 2.Kxd8# (arka sıra matı, 2 hamlede mat). */
export const BACK_RANK = {
  fen: '2r3k1/p4ppp/8/8/8/8/3R1PPP/3R2K1 b - - 0 1',
  moves: 'a7a6 d2d8 c8d8 d1d8',
  themes: 'backRankMate endgame mate mateIn2 short',
  openings: ''
}

/**
 * Test için küçük bir bulmaca veritabanı: 30 bulmaca, puanlar 500..2820 (80'er artan),
 * çift sıradakiler SCHOLAR, tek sıradakiler BACK_RANK.
 */
export function createFixturePuzzleDb(): Database.Database {
  const db = new Database(':memory:')
  db.exec(PUZZLE_DB_SCHEMA)
  db.prepare("INSERT INTO info(key, value) VALUES ('source', 'test'), ('built_at', '2026-12-08')").run()
  const ins = db.prepare(
    'INSERT INTO puzzles(id, fen, moves, rating, rd, popularity, plays, themes, openings) VALUES (?,?,?,?,?,?,?,?,?)'
  )
  for (let i = 0; i < 30; i++) {
    const p = i % 2 === 0 ? SCHOLAR : BACK_RANK
    ins.run(`p${String(i).padStart(2, '0')}`, p.fen, p.moves, 500 + i * 80, 75, 90, 1000, p.themes, p.openings)
  }
  const tagIds = new Map<string, number>()
  const insTag = db.prepare('INSERT INTO tags(kind, name, count) VALUES (?, ?, 0)')
  const insPT = db.prepare('INSERT INTO puzzle_tags(tag_id, rating, rid) VALUES (?, ?, ?)')
  const tag = (kind: string, name: string): number => {
    const k = `${kind}:${name}`
    if (!tagIds.has(k)) tagIds.set(k, Number(insTag.run(kind, name).lastInsertRowid))
    return tagIds.get(k)!
  }
  for (const r of db.prepare('SELECT rid, rating, themes, openings FROM puzzles').all() as {
    rid: number
    rating: number
    themes: string
    openings: string
  }[]) {
    for (const t of r.themes.split(' ')) insPT.run(tag('theme', t), r.rating, r.rid)
    const fam = r.openings.split(' ')[0]
    if (fam) insPT.run(tag('opening', fam), r.rating, r.rid)
  }
  db.exec('UPDATE tags SET count = (SELECT COUNT(*) FROM puzzle_tags pt WHERE pt.tag_id = tags.id)')
  return db
}
