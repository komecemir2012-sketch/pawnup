import Database from 'better-sqlite3'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { Chess } from 'chess.js'
import { afterAll, describe, expect, it } from 'vitest'

// Üretilmiş gerçek veritabanını denetler (npm run build:puzzles). Dosya yoksa atlanır.
const FILE = join(__dirname, '..', 'resources', 'data', 'puzzles.db')
const has = existsSync(FILE)
const db = has ? new Database(FILE, { readonly: true }) : null

afterAll(() => db?.close())

describe.skipIf(!has)('puzzles.db veri kalitesi', () => {
  const one = <T>(sql: string, ...args: unknown[]): T => db!.prepare(sql).get(...args) as T

  it('150.000–300.000 bulmaca içerir', () => {
    const n = one<{ n: number }>('SELECT COUNT(*) AS n FROM puzzles').n
    expect(n).toBeGreaterThanOrEqual(150_000)
    expect(n).toBeLessThanOrEqual(300_000)
  })

  // Lichess verisinde 2800 üstü uygun bulmaca çok az (~700); orada sadece varlığını denetle.
  it('puan aralıklarına dengeli dağılır (400–2799 arası her 100’lük dilimde en az 3000)', () => {
    const rows = db!.prepare('SELECT rating / 100 AS b, COUNT(*) AS n FROM puzzles GROUP BY b').all() as { b: number; n: number }[]
    const byBucket = new Map(rows.map((r) => [r.b, r.n]))
    for (let b = 4; b <= 27; b++) expect(byBucket.get(b) ?? 0, `${b * 100}-${b * 100 + 99}`).toBeGreaterThanOrEqual(3000)
    expect(byBucket.get(28) ?? 0, '2800-2899').toBeGreaterThan(100)
  })

  it('istenen temalar yeterli sayıda var', () => {
    const want = [
      'fork',
      'pin',
      'skewer',
      'discoveredAttack',
      'deflection',
      'mateIn1',
      'mateIn2',
      'mateIn3',
      'backRankMate',
      'sacrifice',
      'hangingPiece',
      'endgame',
      'smotheredMate'
    ]
    for (const t of want) {
      const r = one<{ count: number } | undefined>("SELECT count FROM tags WHERE kind = 'theme' AND name = ?", t)
      expect(r?.count ?? 0, t).toBeGreaterThanOrEqual(t === 'smotheredMate' ? 300 : 1000)
    }
  })

  it('açılış aileleri etiketlenmiş', () => {
    const n = one<{ n: number }>("SELECT COUNT(*) AS n FROM tags WHERE kind = 'opening'").n
    expect(n).toBeGreaterThan(50)
  })

  it('etiket tablosu bulmaca temalarıyla tutarlı', () => {
    const fromTags = one<{ count: number }>("SELECT count FROM tags WHERE kind = 'theme' AND name = 'pin'").count
    const fromRows = one<{ n: number }>("SELECT COUNT(*) AS n FROM puzzles WHERE ' ' || themes || ' ' LIKE '% pin %'").n
    expect(fromTags).toBe(fromRows)
  })

  it('rastgele 3000 bulmacanın tüm hamleleri chess.js ile yasal', () => {
    const rows = db!.prepare('SELECT id, fen, moves FROM puzzles ORDER BY random() LIMIT 3000').all() as {
      id: string
      fen: string
      moves: string
    }[]
    for (const r of rows) {
      const chess = new Chess(r.fen)
      const moves = r.moves.split(' ')
      expect(moves.length, r.id).toBeGreaterThanOrEqual(2)
      for (const m of moves) {
        expect(() => chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }), `${r.id} ${m}`).not.toThrow()
      }
    }
  })

  it('kaynak ve lisans bilgisi kayıtlı', () => {
    const src = one<{ value: string }>("SELECT value FROM info WHERE key = 'source'").value
    expect(src).toContain('CC0')
  })
})
