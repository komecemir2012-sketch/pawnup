import { useEffect, useState } from 'react'
import { Chess } from 'chess.js'
import { toWhitePov, type EngineScore } from '@shared/evaluation'
import { getAnalysisEngine } from '@/engine/engines'
import { terminalScore } from '@/engine/analyzeGame'
import type { UciInfo } from '@/engine/uci'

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
  const [state, setState] = useState<EngineLinesState>({ fen, lines: [], depth: 0, terminal: null, running: false })

  useEffect(() => {
    const chess = new Chess(fen)
    const term = terminalScore(chess)
    if (!enabled || term) {
      setState({ fen, lines: [], depth: 0, terminal: term, running: false })
      return
    }
    const stm = chess.turn()
    let cancelled = false
    let last = 0
    const convert = (infos: UciInfo[]): EngineLine[] =>
      infos
        .filter((l) => l.score && l.pv.length > 0)
        .map((l) => ({ uci: l.pv[0], pv: l.pv, san: sanLine(fen, l.pv, 14), score: toWhitePov(l.score!, stm), depth: l.depth }))
    setState({ fen, lines: [], depth: 0, terminal: null, running: true })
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
          setState({ fen, lines: convert(infos), depth: infos[0]?.depth ?? 0, terminal: null, running: true })
        }
      })
      .then((res) => {
        if (cancelled) return
        setState((s) => ({
          fen,
          lines: res.lines.length > 0 ? convert(res.lines) : s.lines,
          depth: res.depth,
          terminal: null,
          running: false
        }))
      })
    return () => {
      cancelled = true
      engine.stop()
    }
  }, [fen, enabled, multipv])

  return state.fen === fen ? state : { fen, lines: [], depth: 0, terminal: null, running: enabled }
}
