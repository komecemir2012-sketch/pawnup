// Bulmaca türleri ve saf (yan etkisiz) mantık. Hem ana süreç hem arayüz hem testler kullanır.
import { Chess } from 'chess.js'
import type { RatingState } from './api'

export interface PuzzleRecord {
  /** Lichess bulmaca kimliği (ör. "00sHx") */
  id: string
  /** Rakibin son hamlesinden ÖNCEKİ pozisyon (Lichess biçimi) */
  fen: string
  /** UCI hamleler: [0] rakibin hamlesi, sonra çözüm (kullanıcı, rakip, kullanıcı …) */
  moves: string[]
  rating: number
  rd: number
  popularity: number
  plays: number
  themes: string[]
  openings: string[]
  /** Kabul edilen başka ilk çözüm hamleleri (oyunlardan üretilen tek hamlelik bulmacalar) */
  alts?: string[]
}

export type PuzzleMode = 'rated' | 'theme' | 'rush3' | 'rush5' | 'survival' | 'daily' | 'review'
export type RunMode = 'rush3' | 'rush5' | 'survival'

/** Puanı etkileyen modlar */
export const RATED_MODES: readonly PuzzleMode[] = ['rated', 'theme']
export const isRatedMode = (m: PuzzleMode): boolean => RATED_MODES.includes(m)

export interface TagCount {
  name: string
  count: number
}

export interface PuzzleDbStatus {
  available: boolean
  count: number
  source: string | null
  builtAt: string | null
  themes: TagCount[]
  openings: TagCount[]
}

export interface PuzzleNextRequest {
  target: number
  theme?: string | null
  opening?: string | null
  /** Ek olarak dışlanacak kimlikler (oturumda zaten gösterilenler) */
  exclude?: string[]
}

export interface PuzzleLadderRequest {
  start: number
  step: number
  count: number
  exclude?: string[]
}

export interface PuzzleAttemptInput {
  puzzleId: string
  mode: PuzzleMode
  success: boolean
  timeMs: number
  hints: number
}

export interface ReviewCounts {
  /** Şimdi tekrar edilmesi gereken */
  due: number
  /** Kutudaki toplam kart */
  total: number
  /** Aralığı 21 günü geçen ("öğrenildi") */
  learned: number
}

export interface PuzzleAttemptResult {
  rating: RatingState | null
  delta: number
  review: ReviewCounts
  /** Bulmacanın tekrar kartı (varsa) — bir sonraki tekrar zamanı */
  card: { dueAt: number; intervalDays: number } | null
}

export type DailyStatus = 'pending' | 'solved' | 'failed'

export interface DailyPuzzle {
  date: string
  target: number
  status: DailyStatus
  puzzle: PuzzleRecord
}

export interface RunSaveResult {
  best: number
  isRecord: boolean
}

export interface PuzzleStats {
  attempts: number
  solved: number
  bestRuns: Record<RunMode, number>
  review: ReviewCounts
  /** Art arda çözülen günlük bulmaca sayısı */
  dailyStreak: number
}

// ---------------------------------------------------------------------------
// Ayarlar

/** Bulmacanın puanı rakip gibi kullanılır; RD bu değerin altına inmez (aşırı güven olmasın). */
export const PUZZLE_RD_FLOOR = 60

/**
 * Günlük bulmaca zorluğu: haftanın gününe göre kullanıcı bulmaca puanına eklenen fark.
 * Pazartesi en kolay, pazar en zor ("hafta içinde zorlaşan"). Dizin: Date.getDay() (0 = pazar).
 */
export const DAILY_OFFSETS = [350, -300, -200, -100, 0, 100, 200] as const

/**
 * Rush / Survival merdiveni: kolaydan başlar, her bulmacada zorlaşır.
 * Başlangıç sabit tutulur ki rekorlar karşılaştırılabilir olsun.
 */
export const RUN_CONFIG: Record<RunMode, { start: number; step: number; batch: number; timeMs: number | null; strikes: number }> = {
  rush3: { start: 500, step: 45, batch: 70, timeMs: 3 * 60_000, strikes: 3 },
  rush5: { start: 500, step: 35, batch: 90, timeMs: 5 * 60_000, strikes: 3 },
  survival: { start: 500, step: 40, batch: 40, timeMs: null, strikes: 3 }
}

export const MIN_PUZZLE_RATING = 400
export const MAX_PUZZLE_RATING = 3200

export function clampRating(r: number): number {
  return Math.max(MIN_PUZZLE_RATING, Math.min(MAX_PUZZLE_RATING, Math.round(r)))
}

export function dailyTarget(date: Date, userRating: number): number {
  return clampRating(userRating + DAILY_OFFSETS[date.getDay()])
}

/** Yerel tarihe göre "YYYY-AA-GG" */
export function localDateKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** Bir önceki günün anahtarı (seri hesabı için) */
export function previousDateKey(key: string): string {
  const [y, m, d] = key.split('-').map(Number)
  return localDateKey(new Date(y, m - 1, d - 1))
}

// ---------------------------------------------------------------------------
// Çözüm mantığı

/** Konum/çözüm gibi hamle ayrıntılarını gösterim için tutan etiketler (kova/süre/uzunluk vb.) */
export const GENERIC_THEMES = new Set([
  'short',
  'long',
  'veryLong',
  'oneMove',
  'opening',
  'middlegame',
  'endgame',
  'advantage',
  'crushing',
  'equality',
  'master',
  'masterVsMaster',
  'superGM'
])

/** İpucu ve açıklamada gösterilecek asıl motifler (genel etiketler hariç). */
export function motifThemes(themes: string[]): string[] {
  const out = themes.filter((t) => !GENERIC_THEMES.has(t))
  // "mate" tek başına mateInN'nin yanında gereksiz
  if (out.some((t) => /^mateIn\d$/.test(t))) return out.filter((t) => t !== 'mate')
  return out
}

export interface PuzzleSetup {
  /** Rakibin hamlesinden önceki pozisyon */
  initialFen: string
  /** Rakibin son hamlesi (animasyonla oynatılır) */
  setupMove: string
  /** Kullanıcının çözmeye başladığı pozisyon */
  startFen: string
  userColor: 'w' | 'b'
  /** Kullanıcının ve rakibin çözüm hamleleri (UCI) */
  solution: string[]
}

export function puzzleSetup(p: Pick<PuzzleRecord, 'fen' | 'moves'>): PuzzleSetup {
  const chess = new Chess(p.fen)
  const [setupMove, ...solution] = p.moves
  applyUci(chess, setupMove)
  return { initialFen: p.fen, setupMove, startFen: chess.fen(), userColor: chess.turn(), solution }
}

export type MoveVerdict = 'correct' | 'alt-mate' | 'wrong'

/**
 * Kullanıcının hamlesini değerlendirir. Beklenen hamle → doğru.
 * Farklı ama mat eden hamle de doğru kabul edilir (Lichess gibi): matta birden çok yol olabilir.
 */
export function checkMove(fenBefore: string, expected: string, played: string): MoveVerdict {
  if (played === expected) return 'correct'
  const chess = new Chess(fenBefore)
  try {
    applyUci(chess, played)
  } catch {
    return 'wrong'
  }
  return chess.isCheckmate() ? 'alt-mate' : 'wrong'
}

export function applyUci(chess: Chess, uci: string): ReturnType<Chess['move']> {
  return chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.length > 4 ? uci[4] : undefined })
}

/** Çözümü hamle numaralı SAN olarak yazar: "24. Nxf7+ Kxf7 25. Qxd8" (başlangıç: rakip hamlesinden sonra). */
export function solutionSan(p: Pick<PuzzleRecord, 'fen' | 'moves'>): string {
  const setup = puzzleSetup(p)
  const chess = new Chess(setup.startFen)
  const parts: string[] = []
  let moveNo = Number(setup.startFen.split(' ')[5]) || 1
  let first = true
  for (const uci of setup.solution) {
    const turn = chess.turn()
    const san = applyUci(chess, uci).san
    if (turn === 'w') parts.push(`${moveNo}. ${san}`)
    else {
      parts.push(first ? `${moveNo}… ${san}` : san)
      moveNo++
    }
    first = false
  }
  return parts.join(' ')
}

/** Kullanıcının yapması gereken hamle sayısı */
export function userMoveCount(p: Pick<PuzzleRecord, 'moves'>): number {
  return Math.ceil((p.moves.length - 1) / 2)
}
