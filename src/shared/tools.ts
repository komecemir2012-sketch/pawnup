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

// ---------------------------------------------------------------------------
// At kaç hamlede gider? (boş tahtada atın en kısa yolu)

const KNIGHT_JUMPS: readonly [number, number][] = [
  [1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]
]

const sqXY = (sq: string): [number, number] => [sq.charCodeAt(0) - 97, Number(sq[1]) - 1]
const xySq = (x: number, y: number): string => `${FILES[x]}${y + 1}`

/** Bir karedeki atın gidebileceği kareler. */
export function knightMoves(sq: string): string[] {
  const [x, y] = sqXY(sq)
  const out: string[] = []
  for (const [dx, dy] of KNIGHT_JUMPS) {
    const nx = x + dx
    const ny = y + dy
    if (nx >= 0 && nx < 8 && ny >= 0 && ny < 8) out.push(xySq(nx, ny))
  }
  return out
}

/** Boş tahtada `from`'dan `to`'ya en kısa at yolu (iki kare dahil; aynı kare → tek elemanlı). BFS. */
export function knightPath(from: string, to: string): string[] {
  const prev = new Map<string, string | null>([[from, null]])
  const queue = [from]
  while (queue.length) {
    const cur = queue.shift()!
    if (cur === to) break
    for (const n of knightMoves(cur)) {
      if (prev.has(n)) continue
      prev.set(n, cur)
      queue.push(n)
    }
  }
  const path: string[] = []
  for (let s: string | null | undefined = to; s; s = prev.get(s)) path.unshift(s)
  return path
}

/** En kısa yoldaki at hamlesi sayısı (0–6). */
export const knightDistance = (from: string, to: string): number => knightPath(from, to).length - 1

export interface KnightTask {
  from: string
  to: string
  /** Doğru cevap: en az kaç hamle */
  answer: number
  /** Örnek bir en kısa yol (from … to) */
  path: string[]
}

/** Cevap seçenekleri (tahtada en uzak at mesafesi 6'dır: a1 → h8). */
export const KNIGHT_CHOICES = [1, 2, 3, 4, 5, 6] as const

/** Rastgele görev: önce mesafe (1–5 eşit olasılıkla, ara sıra 6), sonra o mesafede bir hedef seçilir. */
export function makeKnightTask(rng: Rng): KnightTask {
  const want = rng() < 0.04 ? 6 : 1 + Math.min(4, Math.floor(rng() * 5))
  for (let i = 0; i < 200; i++) {
    const from = randomSquare(rng)
    const targets = ALL_SQUARES.filter((s) => knightDistance(from, s) === want)
    if (!targets.length) continue
    const to = targets[Math.min(targets.length - 1, Math.floor(rng() * targets.length))]
    return { from, to, answer: want, path: knightPath(from, to) }
  }
  return { from: 'b1', to: 'c3', answer: 1, path: ['b1', 'c3'] }
}

// ---------------------------------------------------------------------------
// Hangi taşlar saldırı altında?

export interface AttackTask {
  fen: string
  /** Soru hangi rengin taşları için */
  color: Color
  /** Rakibin saldırdığı taşların kareleri (sıralı) */
  answer: string[]
  /** kare → o taşa saldıran rakip taşların kareleri */
  attackers: Record<string, string[]>
}

/** `color` renkli taşlardan rakip tarafından saldırılanlar (şah da sayılır: şah çekilmişse). */
export function attackedPieces(fen: string, color: Color): { squares: string[]; attackers: Record<string, string[]> } {
  const c = new Chess(fen)
  const them: Color = color === 'w' ? 'b' : 'w'
  const squares: string[] = []
  const attackers: Record<string, string[]> = {}
  for (const row of c.board()) {
    for (const p of row) {
      if (!p || p.color !== color) continue
      const by = c.attackers(p.square, them)
      if (by.length) {
        squares.push(p.square)
        attackers[p.square] = [...by].sort()
      }
    }
  }
  squares.sort()
  return { squares, attackers }
}

/**
 * Oyun kayıtlarından görev: rastgele bir pozisyon (açılıştan sonra, son hamleden önce), soru hamle sırası olan tarafın taşları için.
 * Çoğu soruda en az bir taş saldırı altındadır; ara sıra cevap "hiçbiri" olabilir.
 */
export function attackTaskFromGames(games: readonly string[][], rng: Rng, minPly = 8): AttackTask | null {
  const allowEmpty = rng() < 0.15
  for (let i = 0; i < 60; i++) {
    const sans = games[Math.min(games.length - 1, Math.floor(rng() * games.length))]
    if (sans.length <= minPly + 1) continue
    const ply = minPly + Math.floor(rng() * (sans.length - minPly - 1))
    const c = new Chess()
    for (const s of sans.slice(0, ply)) c.move(s)
    const fen = c.fen()
    const color = c.turn()
    const { squares, attackers } = attackedPieces(fen, color)
    if (!squares.length && !allowEmpty) continue
    if (squares.length > 5) continue
    return { fen, color, answer: squares, attackers }
  }
  return null
}

/** İki kare kümesi aynı mı (sıra önemsiz). */
export const sameSquares = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && [...a].sort().join() === [...b].sort().join()
