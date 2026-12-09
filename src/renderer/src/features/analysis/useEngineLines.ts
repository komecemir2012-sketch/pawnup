import { useEffect, useState } from 'react'
import { Chess } from 'chess.js'
import { toWhitePov, type EngineScore } from '@shared/evaluation'
import { getAnalysisEngine } from '@/engine/engines'
import { terminalScore } from '@/engine/analyzeGame'
import type { UciInfo } from '@/engine/uci'
import { EMPTY_ARROW, nextArrow, type ArrowState } from '@shared/engineArrow'

export interface EngineLine {
  uci: string
  pv: string[]
  san: string[]
  /** Beyaz bakış açısı */
  score: EngineScore
  depth: number
}

export interface EngineLinesState {
  fen: string
  lines: EngineLine[]
  depth: number
  /** Oyun bitmiş pozisyon (mat/pat) */
  terminal: EngineScore | null
  running: boolean
  /** Tahtada ok olarak gösterilecek kararlı en iyi hamle (bkz. engineArrow.ts) */
  arrow: string | null
}

const MAX_DEPTH = 24
const MAX_MS = 60_000
const THROTTLE_MS = 150

function sanLine(fen: string, pv: string[], max: number): string[] {
  const chess = new Chess(fen)
  const out: string[] = []
  for (const u of pv.slice(0, max)) {
    try {
      out.push(chess.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san)
    } catch {
      break
    }
  }
  return out
}

/** Gösterilen pozisyonun sürekli (derinleşen) MultiPV analizi. */
export function useEngineLines(fen: string, enabled: boolean, multipv: number): EngineLinesState {
  const [state, setState] = useState<EngineLinesState>({ fen, lines: [], depth: 0, terminal: null, running: false, arrow: null })

  useEffect(() => {
    const chess = new Chess(fen)
    const term = terminalScore(chess)
    if (!enabled || term) {
      setState({ fen, lines: [], depth: 0, terminal: term, running: false, arrow: null })
      return
    }
    const stm = chess.turn()
    let cancelled = false
    let last = 0
    let arrow: ArrowState = EMPTY_ARROW
    const best = (lines: EngineLine[]): { uci: string; depth: number } | null =>
      lines[0] ? { uci: lines[0].uci, depth: lines[0].depth } : null
    const convert = (infos: UciInfo[]): EngineLine[] =>
      infos
        .filter((l) => l.score && l.pv.length > 0)
        .map((l) => ({ uci: l.pv[0], pv: l.pv, san: sanLine(fen, l.pv, 14), score: toWhitePov(l.score!, stm), depth: l.depth }))
    setState({ fen, lines: [], depth: 0, terminal: null, running: true, arrow: null })
    const engine = getAnalysisEngine()
    void engine
      .search({
        fen,
        depth: MAX_DEPTH,
        movetime: MAX_MS,
        multipv,
        onInfo: (infos) => {
          if (cancelled) return
          const now = performance.now()
          if (now - last < THROTTLE_MS) return
          last = now
          const lines = convert(infos)
          arrow = nextArrow(arrow, best(lines), false)
          setState({ fen, lines, depth: infos[0]?.depth ?? 0, terminal: null, running: true, arrow: arrow.uci })
        }
      })
      .then((res) => {
        if (cancelled) return
        setState((s) => {
          const lines = res.lines.length > 0 ? convert(res.lines) : s.lines
          arrow = nextArrow(arrow, best(lines), true)
          return { fen, lines, depth: res.depth, terminal: null, running: false, arrow: arrow.uci }
        })
      })
    return () => {
      cancelled = true
      engine.stop()
    }
  }, [fen, enabled, multipv])

  return state.fen === fen ? state : { fen, lines: [], depth: 0, terminal: null, running: enabled, arrow: null }
}
