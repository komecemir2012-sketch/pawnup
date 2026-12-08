import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import type { EngineScore } from '../src/shared/evaluation'
import {
  buildReview,
  gameAccuracy,
  isSacrifice,
  materialBalance,
  moveAccuracy,
  phaseOf,
  phaseSplit,
  reviewSummary,
  see,
  selfTestItems,
  type PositionEval
} from '../src/shared/review'

const cp = (v: number): EngineScore => ({ type: 'cp', value: v })
const P = (score: EngineScore, best?: string, second?: [string, EngineScore]): PositionEval => ({
  lines: best
    ? [{ uci: best, pv: [best], score }, ...(second ? [{ uci: second[0], pv: [second[0]], score: second[1] }] : [])]
    : [],
  score,
  depth: 12
})

// Kitap dışı olsun diye standart başlangıç kullanılmaz (aynı pozisyon FEN ile verilir).
const ITALIAN = 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4'

describe('doğruluk formülleri', () => {
  it('hamle doğruluğu', () => {
    expect(moveAccuracy(50, 50)).toBe(100)
    expect(moveAccuracy(60, 40)).toBeCloseTo(41.02, 1)
    expect(moveAccuracy(90, 0)).toBe(0)
    expect(moveAccuracy(40, 60)).toBe(100) // iyileşme kayıp sayılmaz
  })

  it('oyun doğruluğu: kusursuz oyun 100, tek büyük hata belirgin düşürür', () => {
    const wins = [50, 50, 50, 50, 50, 50, 50]
    const perfect = Array.from({ length: 6 }, (_, i) => ({ color: (i % 2 ? 'b' : 'w') as 'w' | 'b', accuracy: 100 }))
    expect(gameAccuracy(wins, perfect, 'w')).toBe(100)
    const oneBad = perfect.map((m, i) => (i === 2 ? { ...m, accuracy: 5 } : m))
    const acc = gameAccuracy([50, 50, 50, 20, 20, 20, 20], oneBad, 'w')
    expect(acc).toBeLessThan(80)
    expect(acc).toBeGreaterThan(20)
  })
})

describe('malzeme yardımcıları', () => {
  it('statik değişim (SEE)', () => {
    expect(see(new Chess('4k3/8/3n4/4P3/8/8/8/4K3 w - - 0 1'), 'd6')).toBe(3)
    expect(see(new Chess('4k3/2p5/3n4/4P3/8/8/8/4K3 w - - 0 1'), 'd6')).toBe(2)
    expect(see(new Chess('4k3/8/8/4p3/3p4/8/8/3QK3 w - - 0 1'), 'd4')).toBe(0) // vezir korunan piyonu alamaz
  })

  it('fedâ tespiti: Yunan hediyesi Fxh7+ fedâdır, sıradan hamle değildir', () => {
    const greek = 'r1bq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 8'
    expect(isSacrifice(greek, 'd3h7')).toBe(true)
    expect(isSacrifice(greek, 'a2a3')).toBe(false)
    expect(isSacrifice(ITALIAN, 'e1g1')).toBe(false)
  })

  it('malzeme dengesi', () => {
    expect(materialBalance(new Chess().fen())).toBe(0)
    expect(materialBalance('4k3/8/8/8/8/8/8/3QK3 w - - 0 1')).toBe(9)
  })

  it('oyun evreleri', () => {
    expect(phaseSplit([new Chess().fen()])).toEqual({ middlegame: null, endgame: null })
    const split = phaseSplit([new Chess().fen(), '8/5k2/8/8/8/8/2R2K2/8 w - - 0 1'])
    expect(split).toEqual({ middlegame: 1, endgame: 1 })
    expect(phaseOf(0, split)).toBe('opening')
    expect(phaseOf(1, split)).toBe('endgame')
  })
})

describe('hamle sınıflandırma', () => {
  // 4. d3 (en iyi)  Bc5 (yanlışlık)  5. O-O?? (büyük hata)  d6 (fırsat kaçtı)  6. c3 (en iyi)
  const moves = ['d2d3', 'f8c5', 'e1g1', 'd7d6', 'c2c3']
  const positions = [
    P(cp(20), 'd2d3'),
    P(cp(20), 'f8e7'),
    P(cp(97), 'c2c3'),
    P(cp(-300), 'c5f2'),
    P(cp(50), 'c2c3'),
    P(cp(50), 'c8g4')
  ]
  const review = buildReview({ startFen: ITALIAN, moves, positions, depth: 12, now: 1 })

  it('eşiklere göre sınıflar', () => {
    expect(review.moves.map((m) => m.cls)).toEqual(['best', 'inaccuracy', 'blunder', 'miss', 'best'])
    expect(review.bookPlies).toBe(0)
    expect(review.moves[2].loss).toBeGreaterThan(30)
    expect(review.moves[1].bestSan).toBe('Be7')
    expect(review.moves[2].reason).toBeDefined()
  })

  it('taraf özetleri, kritik anlar', () => {
    expect(review.white.counts.blunder).toBe(1)
    expect(review.black.counts.miss).toBe(1)
    expect(review.white.accuracy).toBeLessThan(90)
    expect(review.black.accuracy).toBeLessThan(review.white.accuracy)
    expect(review.critical).toEqual([2, 3])
    expect(review.evals).toHaveLength(6)
  })

  it('özet anahtarları', () => {
    const items = reviewSummary(review, 'w')
    expect(items[0]).toMatchObject({ key: 'rev.sum.accuracy' })
    expect(items.some((i) => i.key === 'rev.sum.counts')).toBe(true)
    expect(items.some((i) => i.key.startsWith('rev.reason.') && String(i.params?.move).startsWith('5. O-O'))).toBe(true)
  })

  it('"Kendini test et" soruları bulmaca biçiminde', () => {
    const items = selfTestItems(review, moves, 'w')
    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({ ply: 2, moves: ['f8c5', 'c2c3'] })
    const c = new Chess(items[0].fen)
    c.move({ from: 'f8', to: 'c5' })
    expect(() => c.move({ from: 'c2', to: 'c3' })).not.toThrow()
  })

  it('harika hamle: ikinci seçenek çok daha kötü', () => {
    const r = buildReview({
      startFen: ITALIAN,
      moves: ['d2d3'],
      positions: [P(cp(20), 'd2d3', ['b1c3', cp(-200)]), P(cp(20))],
      depth: 12
    })
    expect(r.moves[0].cls).toBe('great')
  })

  it('parlak hamle: en iyi hamle olan fedâ', () => {
    const greek = 'r1bq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 8'
    const r = buildReview({ startFen: greek, moves: ['d3h7'], positions: [P(cp(150), 'd3h7'), P(cp(150))], depth: 12 })
    expect(r.moves[0].cls).toBe('brilliant')
  })

  it('kaçırılan mat ve mata izin verme nedenleri', () => {
    // Beyaz Vh5xf7 ile mat edebilirken başka hamle oynuyor
    const fen = 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4'
    const r = buildReview({
      startFen: fen,
      moves: ['d2d3'],
      positions: [P({ type: 'mate', value: 1 }, 'h5f7'), P(cp(-100), 'f6h5')],
      depth: 12
    })
    expect(r.moves[0].reason).toBe('missedMate')
    expect(r.moves[0].mateIn).toBe(1)
    expect(r.moves[0].cls).toBe('miss') // mat kaçtı ama oyun kaybedilmedi
  })

  it('kitap hamleleri standart başlangıçta tanınır', () => {
    const c = new Chess()
    const ms = ['e2e4', 'e7e5', 'g1f3', 'b8c6']
    const pos = [P(cp(30), 'e2e4'), P(cp(30), 'e7e5'), P(cp(30), 'g1f3'), P(cp(30), 'b8c6'), P(cp(30), 'f1b5')]
    for (const m of ms) c.move({ from: m.slice(0, 2), to: m.slice(2, 4) })
    const r = buildReview({ moves: ms, positions: pos, depth: 10 })
    expect(r.moves.every((m) => m.cls === 'book')).toBe(true)
    expect(r.opening?.name).toBeTruthy()
  })
})
