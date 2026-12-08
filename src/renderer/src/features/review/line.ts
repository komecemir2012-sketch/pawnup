import { Chess } from 'chess.js'
import type { Key } from 'chessground/types'
import { mainline } from '@shared/moveTree'
import { parsePgn } from '@shared/pgn'

export interface GameLine {
  startFen: string
  /** UCI */
  moves: string[]
  sans: string[]
  /** fens[0] başlangıç, fens[i] i. hamleden sonra */
  fens: string[]
  headers: Record<string, string>
}

export function lineOf(pgn: string): GameLine {
  const g = parsePgn(pgn)
  const nodes = mainline(g.tree)
  const startFen = g.tree.nodes[g.tree.root].fen
  return {
    startFen,
    moves: nodes.map((n) => n.uci),
    sans: nodes.map((n) => n.san),
    fens: [startFen, ...nodes.map((n) => n.fen)],
    headers: g.headers
  }
}

export const uciKeys = (uci: string): [Key, Key] => [uci.slice(0, 2) as Key, uci.slice(2, 4) as Key]

export function destsOf(fen: string): Map<Key, Key[]> {
  const chess = new Chess(fen)
  const dests = new Map<Key, Key[]>()
  for (const m of chess.moves({ verbose: true })) {
    const list = dests.get(m.from as Key) ?? []
    list.push(m.to as Key)
    dests.set(m.from as Key, list)
  }
  return dests
}

/** FEN'den hamle numarası ve sıra. */
export function moveInfo(fen: string): { turn: 'w' | 'b'; number: number } {
  const p = fen.split(' ')
  return { turn: p[1] === 'b' ? 'b' : 'w', number: Number(p[5]) || 1 }
}
