import Database from 'better-sqlite3'
import { beforeEach, describe, expect, it } from 'vitest'
import { migrate } from '../src/main/db'
import { createPuzzleSource } from '../src/main/puzzleDb'
import { createPuzzleService, dailyStreak, type PuzzleService } from '../src/main/puzzleService'
import { createRepo, type Repo } from '../src/main/repo'
import { DAY_MS } from '@shared/srs'
import { createFixturePuzzleDb } from './helpers/puzzleFixtures'

let now = new Date(2026, 11, 8, 12).getTime() // salı
let repo: Repo
let svc: PuzzleService

beforeEach(() => {
  now = new Date(2026, 11, 8, 12).getTime()
  const userDb = new Database(':memory:')
  migrate(userDb)
  repo = createRepo(userDb)
  svc = createPuzzleService(repo, createPuzzleSource(createFixturePuzzleDb()), () => now)
})

describe('bulmaca veritabanı', () => {
  it('durum: sayı, temalar ve açılış aileleri', () => {
    const st = svc.status()
    expect(st.available).toBe(true)
    expect(st.count).toBe(30)
    expect(st.themes.find((t) => t.name === 'mateIn1')?.count).toBe(15)
    expect(st.openings).toEqual([{ name: 'Italian_Game', count: 15 }])
  })

  it('puana uyarlanmış seçim hedefe yakın bulmaca getirir', () => {
    for (let i = 0; i < 10; i++) {
      const p = svc.next({ target: 1300 })!
      expect(Math.abs(p.rating - 1300)).toBeLessThanOrEqual(75)
    }
  })

  it('tema ve açılış filtresi', () => {
    const t = svc.next({ target: 1000, theme: 'backRankMate' })!
    expect(t.themes).toContain('backRankMate')
    const o = svc.next({ target: 1000, opening: 'Italian_Game' })!
    expect(o.openings[0]).toBe('Italian_Game')
    const both = svc.next({ target: 1000, opening: 'Italian_Game', theme: 'mateIn1' })!
    expect(both.themes).toContain('mateIn1')
    expect(svc.next({ target: 1000, opening: 'Italian_Game', theme: 'backRankMate' })).toBeNull()
    expect(svc.next({ target: 1000, theme: 'yokBoyleTema' })).toBeNull()
  })

  it('denenen bulmaca tekrar seçilmez', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 30; i++) {
      const p = svc.next({ target: 1500 })!
      expect(seen.has(p.id)).toBe(false)
      seen.add(p.id)
      svc.attempt({ puzzleId: p.id, mode: 'rated', success: true, timeMs: 5000, hints: 0 })
    }
    expect(svc.next({ target: 1500 })).toBeNull()
  })

  it('merdiven (rush) kolaydan zora sıralı ve tekrarsız', () => {
    const list = svc.ladder({ start: 500, step: 160, count: 10 })
    expect(list).toHaveLength(10)
    for (let i = 1; i < list.length; i++) expect(list[i].rating).toBeGreaterThan(list[i - 1].rating)
    expect(new Set(list.map((p) => p.id)).size).toBe(10)
  })
})

describe('deneme kaydı ve puan', () => {
  it('doğru çözüm puanı artırır, yanlış azaltır', () => {
    const up = svc.attempt({ puzzleId: 'p10', mode: 'rated', success: true, timeMs: 8000, hints: 0 })
    expect(up.delta).toBeGreaterThan(0)
    expect(up.rating!.rating).toBeGreaterThan(1000)
    const down = svc.attempt({ puzzleId: 'p02', mode: 'rated', success: false, timeMs: 8000, hints: 0 })
    expect(down.delta).toBeLessThan(0)
  })

  it('ipucu kullanılırsa çözülse bile kayıp sayılır', () => {
    const r = svc.attempt({ puzzleId: 'p05', mode: 'rated', success: true, timeMs: 8000, hints: 2 })
    expect(r.delta).toBeLessThan(0)
  })

  it('aynı bulmacanın ikinci puanlı denemesi puanı değiştirmez', () => {
    svc.attempt({ puzzleId: 'p05', mode: 'rated', success: false, timeMs: 8000, hints: 0 })
    const again = svc.attempt({ puzzleId: 'p05', mode: 'theme', success: true, timeMs: 8000, hints: 0 })
    expect(again.rating).toBeNull()
    expect(again.delta).toBe(0)
  })

  it('rush/survival/günlük modları puanı değiştirmez', () => {
    for (const mode of ['rush3', 'rush5', 'survival', 'daily', 'review'] as const) {
      const r = svc.attempt({ puzzleId: 'p07', mode, success: true, timeMs: 1000, hints: 0 })
      expect(r.rating).toBeNull()
    }
    expect(repo.ratingGet('puzzle').count).toBe(0)
  })
})

describe('tekrar kutusu', () => {
  it('yanlış çözülen bulmaca kutuya girer ve hemen vadesi gelir', () => {
    expect(svc.reviewCounts().due).toBe(0)
    const r = svc.attempt({ puzzleId: 'p03', mode: 'rush3', success: false, timeMs: 3000, hints: 0 })
    expect(r.review).toEqual({ due: 1, total: 1, learned: 0 })
    expect(svc.reviewNext()!.id).toBe('p03')
  })

  it('doğru çözülen bulmaca kutuya girmez', () => {
    svc.attempt({ puzzleId: 'p03', mode: 'rated', success: true, timeMs: 3000, hints: 0 })
    expect(svc.reviewCounts().total).toBe(0)
  })

  it('tekrarda doğru → 1 gün sonra, tekrar doğru → 6 gün sonra; yanlış → yarın', () => {
    svc.attempt({ puzzleId: 'p03', mode: 'rated', success: false, timeMs: 3000, hints: 0 })
    let r = svc.attempt({ puzzleId: 'p03', mode: 'review', success: true, timeMs: 3000, hints: 0 })
    expect(r.card!.intervalDays).toBe(1)
    expect(svc.reviewNext()).toBeNull()
    now += DAY_MS
    expect(svc.reviewNext()!.id).toBe('p03')
    r = svc.attempt({ puzzleId: 'p03', mode: 'review', success: true, timeMs: 3000, hints: 0 })
    expect(r.card!.intervalDays).toBe(6)
    now += 6 * DAY_MS
    r = svc.attempt({ puzzleId: 'p03', mode: 'review', success: false, timeMs: 3000, hints: 0 })
    expect(r.card!.intervalDays).toBe(1)
    expect(svc.reviewCounts().nextDueAt).toBe(now + DAY_MS)
  })

  it('reviewNext oturumda gösterilenleri atlar', () => {
    svc.attempt({ puzzleId: 'p01', mode: 'rated', success: false, timeMs: 3000, hints: 0 })
    svc.attempt({ puzzleId: 'p02', mode: 'rated', success: false, timeMs: 3000, hints: 0 })
    const first = svc.reviewNext()!
    const second = svc.reviewNext([first.id])!
    expect(second.id).not.toBe(first.id)
    expect(svc.reviewNext([first.id, second.id])).toBeNull()
  })
})

describe('günlük bulmaca, rekorlar ve seri', () => {
  it('günlük bulmaca gün boyu aynı kalır; çözülünce durumu güncellenir', () => {
    const d1 = svc.daily()!
    const d2 = svc.daily()!
    expect(d2.puzzle.id).toBe(d1.puzzle.id)
    expect(d1.date).toBe('2026-12-08')
    expect(d1.status).toBe('pending')
    svc.attempt({ puzzleId: d1.puzzle.id, mode: 'daily', success: true, timeMs: 20_000, hints: 0 })
    expect(svc.daily()!.status).toBe('solved')
    expect(svc.stats().dailyStreak).toBe(1)
    now += DAY_MS
    const next = svc.daily()!
    expect(next.date).toBe('2026-12-09')
    expect(next.puzzle.id).not.toBe(d1.puzzle.id)
  })

  it('seri hesabı: bugün çözülmediyse dünden geriye sayar', () => {
    expect(dailyStreak(['2026-12-07', '2026-12-06', '2026-12-04'], '2026-12-08')).toBe(2)
    expect(dailyStreak(['2026-12-08', '2026-12-07'], '2026-12-08')).toBe(2)
    expect(dailyStreak(['2026-12-05'], '2026-12-08')).toBe(0)
  })

  it('rush rekoru', () => {
    expect(svc.saveRun('rush3', 12, 3, 180_000)).toEqual({ best: 12, isRecord: true })
    expect(svc.saveRun('rush3', 9, 3, 180_000)).toEqual({ best: 12, isRecord: false })
    expect(svc.saveRun('rush3', 15, 2, 180_000)).toEqual({ best: 15, isRecord: true })
    expect(svc.stats().bestRuns).toEqual({ rush3: 15, rush5: 0, survival: 0 })
  })

  it('istatistik toplamları', () => {
    svc.attempt({ puzzleId: 'p01', mode: 'rated', success: true, timeMs: 3000, hints: 0 })
    svc.attempt({ puzzleId: 'p02', mode: 'rated', success: false, timeMs: 3000, hints: 0 })
    const st = svc.stats()
    expect(st.attempts).toBe(2)
    expect(st.solved).toBe(1)
    expect(st.review.total).toBe(1)
  })
})
