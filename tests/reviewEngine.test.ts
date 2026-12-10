import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { analyzeGame } from '../src/renderer/src/engine/analyzeGame'
import { UciEngine } from '../src/renderer/src/engine/UciEngine'
import { mainlineUci, parsePgn } from '../src/shared/pgn'
import { buildReview, selfTestItems } from '../src/shared/review'
import { createNodeTransport } from './helpers/nodeEngine'
import { gameCoachNotes, playerMotifs } from '../src/shared/coach'

/** Gerçek Stockfish ile Game Review: bariz büyük hata ve mat doğru sınıflanmalı. */
let engine: UciEngine

beforeAll(async () => {
  engine = new UciEngine(createNodeTransport())
  await engine.ready
})
afterAll(() => engine.dispose())

describe('Game Review (gerçek motor)', () => {
  it('Çoban matı: Af6?? büyük hata (mata izin veriyor), Vxf7# en iyi', async () => {
    const { startFen, moves } = mainlineUci(parsePgn('1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0'))
    let progress = 0
    const positions = await analyzeGame(engine, startFen, moves, {
      depth: 10,
      movetime: 500,
      onProgress: (d, t) => (progress = d / t)
    })
    expect(progress).toBe(1)
    expect(positions).toHaveLength(moves.length + 1)
    expect(positions.at(-1)!.lines).toHaveLength(0) // mat pozisyonu motor çalıştırılmadan
    const review = buildReview({ startFen, moves, positions, depth: 10 })
    const nf6 = review.moves[5]
    expect(nf6.san).toBe('Nf6')
    expect(nf6.cls).toBe('blunder')
    expect(nf6.reason).toBe('allowsMate')
    expect(nf6.mateIn).toBe(1)
    expect(['best', 'great']).toContain(review.moves[6].cls)
    expect(review.white.accuracy).toBeGreaterThan(review.black.accuracy)
    const tests = selfTestItems(review, moves, 'b')
    expect(tests.map((t) => t.ply)).toContain(5)
    // koç yorumu: mat f7'de → f7 zayıflığı
    expect(gameCoachNotes(review, moves)[5][0]).toMatchObject({ motif: 'weakF7', square: 'f7' })
    expect(playerMotifs(review, moves, 'b')).toContain('weakF7')
  }, 60_000)
})
