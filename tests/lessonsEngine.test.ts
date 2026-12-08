import { Chess } from 'chess.js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { UciEngine } from '../src/renderer/src/engine/UciEngine'
import { LESSONS } from '../src/shared/data/lessons'
import { winPercent } from '../src/shared/evaluation'
import type { PlayStep } from '../src/shared/lessons'
import { createNodeTransport } from './helpers/nodeEngine'

/**
 * Derslerdeki "en iyi hamle" iddiaları gerçek Stockfish ile denetlenir:
 * `free` olmayan her hamle adımında kabul edilen hamleler, motorun en iyi hamlesine göre
 * en fazla TOLERANCE kazanma yüzdesi kaybettirebilir.
 */
const TOLERANCE = 8
const DEPTH = 12

let engine: UciEngine

beforeAll(async () => {
  engine = new UciEngine(createNodeTransport())
  await engine.ready
})
afterAll(() => engine.dispose())

/** Sıradaki tarafın kazanma yüzdesi (oyun bitmişse doğrudan). */
async function winOfMover(chess: Chess): Promise<number> {
  if (chess.isCheckmate()) return 0
  if (chess.isGameOver()) return 50
  const res = await engine.search({ fen: chess.fen(), depth: DEPTH, movetime: 1500 })
  const score = res.lines[0]?.score
  if (!score) throw new Error('motor skor vermedi: ' + chess.fen())
  return winPercent(score)
}

describe('ders hamleleri (gerçek motor)', () => {
  it('denetim kötü hamleyi yakalıyor (Çoban matına izin veren Af6)', async () => {
    const chess = new Chess('r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3')
    const best = await winOfMover(chess)
    chess.move('Nf6')
    const mine = 100 - (await winOfMover(chess))
    expect(best - mine).toBeGreaterThan(TOLERANCE)
  }, 30_000)

  it('free olmayan hamle adımlarında çözüm en iyi hamleye yakın', async () => {
    const problems: string[] = []
    let checked = 0
    for (const l of LESSONS) {
      const all: [string, PlayStep][] = []
      l.steps.forEach((s, i) => s.type === 'play' && !s.free && all.push([`${l.id} adım ${i + 1}`, s]))
      l.quiz.forEach((s, i) => s.type === 'play' && !s.free && all.push([`${l.id} sınav ${i + 1}`, s]))
      for (const [where, step] of all) {
        const chess = new Chess(step.fen)
        for (let i = 0; i < step.line.length; i++) {
          if (i % 2 === 1) {
            chess.move(step.line[i])
            continue
          }
          const best = await winOfMover(chess)
          const candidates = i === 0 ? [step.line[0], ...(step.accept ?? [])] : [step.line[i]]
          for (const san of candidates) {
            const c = new Chess(chess.fen())
            c.move(san)
            const mine = 100 - (await winOfMover(c))
            checked++
            if (best - mine > TOLERANCE) problems.push(`${where}: ${san} (${mine.toFixed(0)}%) en iyiden (${best.toFixed(0)}%) zayıf — ${chess.fen()}`)
          }
          chess.move(step.line[i])
        }
      }
    }
    expect(problems).toEqual([])
    expect(checked).toBeGreaterThan(30)
  }, 600_000)
})
