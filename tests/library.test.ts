import Database from 'better-sqlite3'
import { describe, expect, it } from 'vitest'
import type { GameRecordInput } from '../src/shared/api'
import { migrate } from '../src/main/db'
import { createMyPuzzleService } from '../src/main/myPuzzles'
import { createRepo } from '../src/main/repo'
import type { GameReview } from '../src/shared/review'

function fresh() {
  const db = new Database(':memory:')
  db.pragma('foreign_keys = ON')
  migrate(db)
  return { db, repo: createRepo(db) }
}

const game = (over: Partial<GameRecordInput> = {}): GameRecordInput => ({
  mode: 'import',
  rated: false,
  white: 'Ali',
  black: 'Ayşe',
  userColor: null,
  botId: null,
  botElo: null,
  timeControl: '-',
  startFen: null,
  result: '1-0',
  termination: 'import',
  plies: 5,
  pgn: '[White "Ali"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 1-0',
  eco: 'C60',
  opening: 'Ruy Lopez',
  tags: [],
  event: 'Kulüp şampiyonası',
  date: '2024.05.01',
  ...over
})

const fakeReview = (w: number, b: number): GameReview =>
  ({ version: 1, moves: [], white: { accuracy: w }, black: { accuracy: b } }) as unknown as GameReview

describe('kütüphane', () => {
  it('içe aktarma aynı PGN’i ikinci kez eklemez, sırayı korur', () => {
    const { repo } = fresh()
    const a = game()
    const b = game({ white: 'Can', pgn: '[White "Can"]\n\n1. d4 d5 1-0' })
    expect(repo.gameImportMany([a, b])).toMatchObject({ added: 2, duplicates: 0 })
    expect(repo.gameImportMany([a])).toMatchObject({ added: 0, duplicates: 1 })
    const page = repo.gameQuery({})
    expect(page.total).toBe(2)
    expect(page.items[0].white).toBe('Can') // son eklenen en üstte
    expect(page.items[0]).toMatchObject({ event: 'Kulüp şampiyonası', date: '2024.05.01', accuracy: null })
  })

  it('arama, sonuç, kaynak, etiket ve incelenmiş filtresi', () => {
    const { repo } = fresh()
    const [id1, id2, id3] = repo.gameImportMany([
      game({ white: 'Mehmet', pgn: 'a' }),
      game({ black: 'Zeynep', result: '0-1', pgn: 'b' }),
      game({ mode: 'bot', opening: 'Sicilian Defense', pgn: 'c' })
    ]).ids
    expect(repo.gameQuery({ search: 'mehm' }).items.map((g) => g.id)).toEqual([id1])
    expect(repo.gameQuery({ search: 'sicilian' }).items.map((g) => g.id)).toEqual([id3])
    expect(repo.gameQuery({ search: '100%_' }).total).toBe(0) // joker karakterler kaçışlı
    expect(repo.gameQuery({ result: '0-1' }).items.map((g) => g.id)).toEqual([id2])
    expect(repo.gameQuery({ mode: 'bot' }).total).toBe(1)
    repo.gameSetTags(id2, ['taktik', 'kayıp'])
    expect(repo.gameQuery({ tag: 'taktik' }).items.map((g) => g.id)).toEqual([id2])
    expect(repo.gameQuery({}).tags).toEqual(['kayıp', 'taktik'])
    repo.gameSetReview(id1, fakeReview(91.5, 70))
    expect(repo.gameQuery({ reviewed: true }).items[0]).toMatchObject({ id: id1, accuracy: { w: 91.5, b: 70 } })
    expect(repo.gameQuery({ reviewed: false }).total).toBe(2)
    expect(repo.gameGet(id1)?.review?.white.accuracy).toBe(91.5)
    expect(repo.gameQuery({ limit: 1, offset: 1 }).items).toHaveLength(1)
  })
})

describe('oyunlardan bulmacalar', () => {
  const item = { ply: 5, color: 'b' as const, fen: 'f', moves: ['d1h5', 'g8f6'], alts: [], cls: 'blunder' }

  it('eklenir, hemen tekrar sırasına girer, çözülünce ileri tarihe gider', () => {
    const { repo } = fresh()
    let now = 1_000_000
    const svc = createMyPuzzleService(repo, () => now)
    const gid = repo.gameSave(game())
    expect(svc.add(gid, [item, { ...item, ply: 7 }])).toBe(2)
    expect(svc.add(gid, [item])).toBe(0) // aynı hamle tekrar eklenmez
    expect(svc.counts()).toMatchObject({ total: 2, due: 2 })
    const p = svc.next([])!
    expect(p).toMatchObject({ gameId: gid, white: 'Ali', moves: ['d1h5', 'g8f6'] })
    expect(p.id).toBe(`m${p.dbId}`)
    const r = svc.attempt(p.dbId, true, 5000, 0)
    expect(r.intervalDays).toBe(1)
    expect(svc.counts().due).toBe(1)
    expect(svc.next([p.dbId])?.dbId).not.toBe(p.dbId)
    now += 2 * 86_400_000
    expect(svc.counts().due).toBe(2)
  })

  it('oyun silinince bulmacaları ve kartları da silinir', () => {
    const { repo, db } = fresh()
    const svc = createMyPuzzleService(repo)
    const gid = repo.gameSave(game())
    svc.add(gid, [item])
    repo.gameDelete(gid)
    expect(svc.counts().total).toBe(0)
    expect((db.prepare('SELECT COUNT(*) AS n FROM user_puzzles').get() as { n: number }).n).toBe(0)
  })
})
