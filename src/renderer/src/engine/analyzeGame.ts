import { Chess } from 'chess.js'
import { MATE_CP, toWhitePov, type EngineScore } from '@shared/evaluation'
import type { LineEval, PositionEval } from '@shared/review'
import type { UciEngine } from './UciEngine'

export type ReviewPreset = 'fast' | 'normal' | 'deep'

/** Game Review analiz derinlikleri. Tek iş parçacıklı WASM motorda "normal" ≈ hamle başına 0,5–1,5 sn. */
export const REVIEW_PRESETS: Record<ReviewPreset, { depth: number; movetime: number }> = {
  fast: { depth: 10, movetime: 400 },
  normal: { depth: 14, movetime: 1500 },
  deep: { depth: 18, movetime: 4000 }
}

export interface AnalyzeOptions {
  depth: number
  movetime: number
  multipv?: number
  onProgress?: (done: number, total: number) => void
  isCancelled?: () => boolean
}

export class AnalysisCancelled extends Error {
  constructor() {
    super('analiz iptal edildi')
  }
}

/** Oyun bitmiş bir pozisyonun sabit değerlendirmesi (beyaz bakış açısı) ya da null. */
export function terminalScore(chess: Chess): EngineScore | null {
  if (chess.isCheckmate()) return { type: 'cp', value: chess.turn() === 'w' ? -MATE_CP : MATE_CP }
  if (chess.isStalemate() || chess.isInsufficientMaterial()) return { type: 'cp', value: 0 }
  return null
}

/**
 * Oyunun her pozisyonunu (başlangıç + her hamleden sonra) analiz eder.
 * Skorlar beyaz bakış açısına çevrilir. MultiPV 2 → "harika hamle" ve alternatif hamle tespiti.
 */
export async function analyzeGame(
  engine: UciEngine,
  startFen: string | null | undefined,
  moves: string[],
  opts: AnalyzeOptions
): Promise<PositionEval[]> {
  const chess = new Chess(startFen ?? undefined)
  const fens = [chess.fen()]
  for (const u of moves) {
    chess.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
    fens.push(chess.fen())
  }
  await engine.ready
  await engine.newGame()
  const out: PositionEval[] = []
  for (let i = 0; i < fens.length; i++) {
    if (opts.isCancelled?.()) throw new AnalysisCancelled()
    const pos = new Chess(fens[i])
    const term = terminalScore(pos)
    if (term) {
      out.push({ lines: [], score: term, depth: 0 })
    } else {
      const stm = pos.turn()
      const res = await engine.search({ fen: fens[i], depth: opts.depth, movetime: opts.movetime, multipv: opts.multipv ?? 2 })
      if (res.stopped && opts.isCancelled?.()) throw new AnalysisCancelled()
      const lines: LineEval[] = res.lines
        .filter((l) => l.score && l.pv.length > 0)
        .map((l) => ({ uci: l.pv[0], pv: l.pv.slice(0, 12), score: toWhitePov(l.score!, stm) }))
      if (lines.length === 0 && res.bestmove) lines.push({ uci: res.bestmove, pv: [res.bestmove], score: { type: 'cp', value: 0 } })
      out.push({ lines, score: lines[0]?.score ?? { type: 'cp', value: 0 }, depth: res.depth })
    }
    opts.onProgress?.(i + 1, fens.length)
  }
  return out
}
