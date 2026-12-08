import { Chess, type Color, type PieceSymbol } from 'chess.js'
import type { GameResult } from '@shared/api'

export type Termination =
  | 'checkmate'
  | 'resignation'
  | 'timeout'
  | 'timeoutVsInsufficient'
  | 'stalemate'
  | 'insufficient'
  | 'threefold'
  | 'fiftyMove'
  | 'agreement'
  | 'aborted'

export interface GameOutcome {
  result: GameResult
  winner: Color | null
  termination: Termination
}

const otherColor = (c: Color): Color => (c === 'w' ? 'b' : 'w')
const winFor = (c: Color): GameResult => (c === 'w' ? '1-0' : '0-1')
const draw = (termination: Termination): GameOutcome => ({ result: '1/2-1/2', winner: null, termination })

/** Tahtadaki pozisyondan oyun sonu tespiti (mat, pat, yetersiz materyal, üç tekrar, 50 hamle). */
export function detectOutcome(chess: Chess): GameOutcome | null {
  if (chess.isCheckmate()) {
    const winner = otherColor(chess.turn())
    return { result: winFor(winner), winner, termination: 'checkmate' }
  }
  if (chess.isStalemate()) return draw('stalemate')
  if (chess.isInsufficientMaterial()) return draw('insufficient')
  if (chess.isThreefoldRepetition()) return draw('threefold')
  if (chess.isDrawByFiftyMoves()) return draw('fiftyMove')
  return null
}

/**
 * Bir tarafın mat etmeye yetecek materyali var mı? (Süre aşımı kuralı için sadeleştirilmiş FIDE kuralı:
 * yalnız şah ya da şah + tek hafif taş mat edemez sayılır.)
 */
export function hasMatingMaterial(chess: Chess, color: Color): boolean {
  const pieces: PieceSymbol[] = []
  for (const row of chess.board()) for (const sq of row) if (sq && sq.color === color && sq.type !== 'k') pieces.push(sq.type)
  if (pieces.length === 0) return false
  if (pieces.length === 1 && (pieces[0] === 'n' || pieces[0] === 'b')) return false
  return true
}

/** Süresi biten taraf kaybeder — rakibin mat materyali yoksa beraberlik. */
export function timeoutOutcome(chess: Chess, flagged: Color): GameOutcome {
  const winner = otherColor(flagged)
  if (!hasMatingMaterial(chess, winner)) return draw('timeoutVsInsufficient')
  return { result: winFor(winner), winner, termination: 'timeout' }
}

export function resignOutcome(resigner: Color): GameOutcome {
  const winner = otherColor(resigner)
  return { result: winFor(winner), winner, termination: 'resignation' }
}

export const agreementOutcome = (): GameOutcome => draw('agreement')
export const abortedOutcome = (): GameOutcome => ({ result: '*', winner: null, termination: 'aborted' })

/** Kullanıcının bakış açısından skor (Glicko-2 için). */
export function scoreFor(outcome: GameOutcome, color: Color): number {
  if (outcome.winner === null) return 0.5
  return outcome.winner === color ? 1 : 0
}

const START_COUNTS: Record<Exclude<PieceSymbol, 'k'>, number> = { p: 8, n: 2, b: 2, r: 2, q: 1 }
const PIECE_VALUES: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
const ORDER: Exclude<PieceSymbol, 'k'>[] = ['q', 'r', 'b', 'n', 'p']

export interface MaterialInfo {
  /** beyazın aldığı (siyahta eksik) taşlar, değere göre sıralı */
  capturedByWhite: PieceSymbol[]
  capturedByBlack: PieceSymbol[]
  /** beyaz materyal − siyah materyal (piyon birimi) */
  diff: number
}

export function materialInfo(fen: string): MaterialInfo {
  const board = fen.split(' ')[0]
  const count: Record<Color, Record<string, number>> = { w: {}, b: {} }
  let white = 0
  let black = 0
  for (const ch of board) {
    if (!/[pnbrqk]/i.test(ch)) continue
    const color: Color = ch === ch.toUpperCase() ? 'w' : 'b'
    const t = ch.toLowerCase() as PieceSymbol
    count[color][t] = (count[color][t] ?? 0) + 1
    if (color === 'w') white += PIECE_VALUES[t]
    else black += PIECE_VALUES[t]
  }
  const missing = (c: Color): PieceSymbol[] => {
    const out: PieceSymbol[] = []
    for (const t of ORDER) {
      const n = Math.max(0, START_COUNTS[t] - (count[c][t] ?? 0))
      for (let i = 0; i < n; i++) out.push(t)
    }
    return out
  }
  return { capturedByWhite: missing('b'), capturedByBlack: missing('w'), diff: white - black }
}

export function isValidFen(fen: string): { ok: boolean; error?: string } {
  try {
    const c = new Chess(fen)
    if (c.isGameOver()) return { ok: false, error: 'gameOver' }
    return { ok: true }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
}
