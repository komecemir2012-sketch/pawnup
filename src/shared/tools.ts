/**
 * Ek araçların saf mantığı (Electron'dan bağımsız, testli):
 * koordinat / kare rengi, "hamleleri kafanda oyna" görevi, tahta editörü FEN'i, hamle tahmini puanı.
 */
import { Chess, type Color, type PieceSymbol } from 'chess.js'

export type Rng = () => number

export const FILES = 'abcdefgh'
export const ALL_SQUARES: readonly string[] = Array.from({ length: 64 }, (_, i) => `${FILES[i % 8]}${Math.floor(i / 8) + 1}`)

/** a1 koyu karedir. */
export function squareColor(sq: string): 'light' | 'dark' {
  const file = sq.charCodeAt(0) - 97
  const rank = Number(sq[1])
  return (file + rank) % 2 === 1 ? 'dark' : 'light'
}

/** Rastgele kare; `exclude` verilirse ondan farklı. */
export function randomSquare(rng: Rng, exclude?: string | null): string {
  for (;;) {
    const sq = ALL_SQUARES[Math.min(63, Math.floor(rng() * 64))]
    if (sq !== exclude) return sq
  }
}

// ---------------------------------------------------------------------------
// Hamleleri kafanda oyna

export interface FollowTask {
  /** Gösterilen (başlangıç) pozisyon */
  fen: string
  /** Kafada oynanacak hamleler (SAN) */
  sans: string[]
  /** Sorulan taş */
  piece: { color: Color; type: PieceSymbol }
  /** Taşın hamlelerden sonraki karesi */
  answer: string
  finalFen: string
}

/**
 * `startFen` pozisyonundan `sans` oynandıktan sonra yeri sorulabilecek bir taş seçer:
 * dizide hareket etmiş, sonda hâlâ tahtada olan ve renginde türünün tek örneği olan taş (piyon hariç).
 * Uygun taş yoksa null. `pick` (0-1) adaylar arasından seçer.
 */
export function makeFollowTask(startFen: string, sans: readonly string[], pick = 0): FollowTask | null {
  const chess = new Chess(startFen)
  const moved = new Map<string, { color: Color; type: PieceSymbol }>()
  for (const san of sans) {
    let m
    try {
      m = chess.move(san)
    } catch {
      return null
    }
    moved.delete(m.from)
    moved.set(m.to, { color: m.color, type: (m.promotion ?? m.piece) as PieceSymbol })
  }
  const board = chess.board().flat()
  const candidates: { sq: string; color: Color; type: PieceSymbol }[] = []
  for (const [sq, p] of moved) {
    if (p.type === 'p') continue
    const here = chess.get(sq as never)
    if (!here || here.color !== p.color || here.type !== p.type) continue
    if (board.filter((x) => x && x.color === p.color && x.type === p.type).length !== 1) continue
    candidates.push({ sq, ...p })
  }
  if (candidates.length === 0) return null
  candidates.sort((a, b) => a.sq.localeCompare(b.sq))
  const c = candidates[Math.min(candidates.length - 1, Math.floor(pick * candidates.length))]
  return { fen: startFen, sans: [...sans], piece: { color: c.color, type: c.type }, answer: c.sq, finalFen: chess.fen() }
}

/**
 * Bir oyunun hamle dizisinden görev üretir: rastgele bir başlangıç hamlesi seçer,
 * `plies` yarım hamlelik dilimi dener; uygun taş çıkmazsa sonraki başlangıçları dener.
 */
export function followTaskFromGame(sans: readonly string[], plies: number, rng: Rng, startFen?: string): FollowTask | null {
  if (sans.length < plies + 2) return null
  const maxStart = sans.length - plies
  const first = Math.floor(rng() * (maxStart + 1))
  const pick = rng()
  for (let k = 0; k <= maxStart; k++) {
    const start = (first + k) % (maxStart + 1)
    const chess = startFen ? new Chess(startFen) : new Chess()
    for (let i = 0; i < start; i++) chess.move(sans[i])
    const task = makeFollowTask(chess.fen(), sans.slice(start, start + plies), pick)
    if (task) return task
  }
  return null
}

// ---------------------------------------------------------------------------
// Tahta editörü

/** kare → taş harfi (FEN: büyük = beyaz) */
export type EditorBoard = Record<string, string>
export interface CastlingFlags {
  K: boolean
  Q: boolean
  k: boolean
  q: boolean
}

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
export const EMPTY_FEN = '4k3/8/8/8/8/8/8/4K3 w - - 0 1'

export function boardFromFen(fen: string): EditorBoard {
  const out: EditorBoard = {}
  const rows = fen.split(' ')[0].split('/')
  rows.forEach((row, r) => {
    let file = 0
    for (const ch of row) {
      if (/\d/.test(ch)) file += Number(ch)
      else {
        if (file < 8) out[`${FILES[file]}${8 - r}`] = ch
        file++
      }
    }
  })
  return out
}

export function castlingFromFen(fen: string): CastlingFlags {
  const c = fen.split(' ')[2] ?? '-'
  return { K: c.includes('K'), Q: c.includes('Q'), k: c.includes('k'), q: c.includes('q') }
}

/** Rok hakkı yalnızca şah ve ilgili kale başlangıç karesindeyse yazılır. */
export function editorFen(board: EditorBoard, turn: 'w' | 'b', castling: CastlingFlags): string {
  const rows: string[] = []
  for (let rank = 8; rank >= 1; rank--) {
    let row = ''
    let empty = 0
    for (const f of FILES) {
      const p = board[`${f}${rank}`]
      if (!p) empty++
      else {
        if (empty) row += empty
        empty = 0
        row += p
      }
    }
    if (empty) row += empty
    rows.push(row)
  }
  let c = ''
  if (castling.K && board.e1 === 'K' && board.h1 === 'R') c += 'K'
  if (castling.Q && board.e1 === 'K' && board.a1 === 'R') c += 'Q'
  if (castling.k && board.e8 === 'k' && board.h8 === 'r') c += 'k'
  if (castling.q && board.e8 === 'k' && board.a8 === 'r') c += 'q'
  return `${rows.join('/')} ${turn} ${c || '-'} - 0 1`
}

export type PositionProblem = 'kings' | 'pawns' | 'check' | 'over' | 'invalid'

/** Pozisyon oynanabilir mi? Sorun yoksa null. */
export function positionProblem(fen: string): PositionProblem | null {
  const parts = fen.trim().split(/\s+/)
  const placement = parts[0] ?? ''
  const rows = placement.split('/')
  if (rows.length !== 8) return 'invalid'
  if ((placement.match(/K/g) ?? []).length !== 1 || (placement.match(/k/g) ?? []).length !== 1) return 'kings'
  if (/[pP]/.test(rows[0]) || /[pP]/.test(rows[7])) return 'pawns'
  let chess: Chess
  try {
    chess = new Chess(fen)
  } catch {
    return 'invalid'
  }
  // sırası olmayan taraf şah altında olamaz
  try {
    const flipped = [parts[0], parts[1] === 'w' ? 'b' : 'w', '-', '-', '0', '1'].join(' ')
    if (new Chess(flipped).inCheck()) return 'check'
  } catch {
    return 'invalid'
  }
  if (chess.isGameOver()) return 'over'
  return null
}

// ---------------------------------------------------------------------------
// Hamle tahmini (model oyunlar)

export const GUESS_EXACT = 3
export const GUESS_GOOD = 1
/** Ustanın hamlesine göre en çok bu kadar kazanma yüzdesi kaybettiren tahmin "iyi alternatif" sayılır. */
export const GUESS_TOLERANCE = 6

/** `lossPct`: tahminin, oyundaki hamleye göre kaybettirdiği kazanma yüzdesi (bilinmiyorsa null). */
export function guessPoints(exact: boolean, lossPct: number | null): number {
  if (exact) return GUESS_EXACT
  return lossPct !== null && lossPct <= GUESS_TOLERANCE ? GUESS_GOOD : 0
}

export const guessPercent = (points: number, moves: number): number => (moves > 0 ? Math.round((points / (moves * GUESS_EXACT)) * 100) : 0)
