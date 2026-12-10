import { Chess } from 'chess.js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { UciEngine } from '../src/renderer/src/engine/UciEngine'
import { TRAPS } from '../src/shared/data/courses/traps'
import { winPercent } from '../src/shared/evaluation'
import { createNodeTransport } from './helpers/nodeEngine'

/**
 * Açılış tuzakları gerçek Stockfish ile denetlenir: rakip "?" ile işaretli hatayı yaptıktan sonra
 * öğrencinin her hamlesi motorun en iyi hamlesine göre en çok TOLERANCE kazanma yüzdesi kaybettirebilir
 * (tuzak gerçekten işliyor). "#" ile biten satırlar gerçekten mat.
 */
const TOLERANCE = 8
const DEPTH = 12

let engine: UciEngine
beforeAll(async () => {
  engine = new UciEngine(createNodeTransport())
  await engine.ready
})
afterAll(() => engine.dispose())

async function winOfMover(chess: Chess): Promise<number> {
  if (chess.isCheckmate()) return 0
  if (chess.isGameOver()) return 50
  const res = await engine.search({ fen: chess.fen(), depth: DEPTH, movetime: 1500 })
  const score = res.lines[0]?.score
  if (!score) throw new Error('motor skor vermedi: ' + chess.fen())
  return winPercent(score)
}

/** "4. Bf4? Qb4+" → [{ san: 'Bf4', mark: '?' }, …] */
function tokens(line: string): { san: string; mark: string }[] {
  return line
    .replace(/\{[^}]*\}/g, ' ')
    .replace(/\d+\.(\.\.)?/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((tok) => {
      const m = /^(.*?)([?!]*)$/.exec(tok)!
      return { san: m[1], mark: m[2] }
    })
}

describe('açılış tuzakları (gerçek motor)', () => {
  it('rakibin hatasından sonra öğrencinin hamleleri en iyiye yakın, matlar gerçek', async () => {
    const problems: string[] = []
    let checked = 0
    for (const c of TRAPS) {
      for (const line of c.lines) {
        const chess = new Chess()
        let punished = false
        for (const { san, mark } of tokens(line)) {
          const studentTurn = chess.turn() === c.color
          if (studentTurn && punished) {
            const best = await winOfMover(chess)
            chess.move(san)
            const mine = 100 - (await winOfMover(chess))
            checked++
            if (best - mine > TOLERANCE) problems.push(`${c.id}: ${san} kayıp ${(best - mine).toFixed(1)}`)
            continue
          }
          chess.move(san)
          if (!studentTurn && mark === '?') punished = true
          if (san.endsWith('#')) expect(chess.isCheckmate(), `${c.id} ${san}`).toBe(true)
        }
      }
    }
    expect(problems).toEqual([])
    expect(checked).toBeGreaterThan(15)
  }, 300_000)
})
