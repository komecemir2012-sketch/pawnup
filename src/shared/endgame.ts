/**
 * Oyun sonu alıştırmaları: Stockfish'e karşı "kazan" ya da "berabere tut" hedefli pozisyonlar.
 * Karar mantığı Electron'dan bağımsızdır; pozisyonlar testte gerçek motorla (motor–motor) doğrulanır.
 */
import { Chess } from 'chess.js'
import { scoreToCp, type EngineScore } from './evaluation'

export type DrillGoal = 'win' | 'draw'
export type DrillGroup = 'mates' | 'pawn' | 'rook' | 'practical'

export interface EndgameDrill {
  id: string
  group: DrillGroup
  level: 1 | 2 | 3 | 4
  title: string
  desc: string
  /** Kısa yöntem ipuçları */
  tips: string[]
  fen: string
  /** Kullanıcının rengi (sıra rakipteyse motor ilk hamleyi yapar) */
  side: 'w' | 'b'
  goal: DrillGoal
  /** Kazanç ölçütü: mat (varsayılan) ya da güvenli terfi (terfi edilen taş rakip cevabından sonra da duruyorsa) */
  winBy?: 'mate' | 'promote'
  /** Beraberlik hedefinde: bu kadar hamle dayanıp pozisyon hâlâ dengedeyse başarı */
  hold?: number
}

export type DrillReason = 'mate' | 'promoted' | 'draw' | 'held' | 'mated' | 'drawn' | 'lost'
export interface DrillVerdict {
  result: 'success' | 'fail'
  reason: DrillReason
}

/** Beraberlik hedefinde motorun (rakibin) lehine bu değerin üstü "kayıp" sayılır. */
export const LOST_CP = 500
/** Dayanma süresi dolduğunda rakibin avantajı en çok bu kadarsa pozisyon tutulmuş sayılır. */
export const HELD_CP = 250

function heavyCount(fen: string, side: 'w' | 'b'): number {
  const board = fen.split(' ')[0]
  const want = side === 'w' ? /[QR]/g : /[qr]/g
  return (board.match(want) ?? []).length
}

/** Tahtadaki duruma göre karar (mat, beraberlik, güvenli terfi). `chess` hamle geçmişini içermeli. */
export function judgePosition(drill: EndgameDrill, chess: Chess): DrillVerdict | null {
  if (chess.isCheckmate()) {
    return chess.turn() === drill.side ? { result: 'fail', reason: 'mated' } : { result: 'success', reason: 'mate' }
  }
  if (chess.isDraw()) {
    return drill.goal === 'draw' ? { result: 'success', reason: 'draw' } : { result: 'fail', reason: 'drawn' }
  }
  if (
    drill.goal === 'win' &&
    drill.winBy === 'promote' &&
    chess.turn() === drill.side &&
    heavyCount(chess.fen(), drill.side) > heavyCount(drill.fen, drill.side)
  ) {
    return { result: 'success', reason: 'promoted' }
  }
  return null
}

/**
 * Beraberlik hedefinde motor değerlendirmesine göre karar.
 * `oppScore`: sıra rakipteyken motorun skoru (rakibin bakış açısı). `userMoves`: kullanıcının oynadığı hamle sayısı.
 */
export function judgeEval(drill: EndgameDrill, userMoves: number, oppScore: EngineScore): DrillVerdict | null {
  if (drill.goal !== 'draw') return null
  const cp = scoreToCp(oppScore)
  if (cp >= LOST_CP) return { result: 'fail', reason: 'lost' }
  if (drill.hold && userMoves >= drill.hold) {
    return cp <= HELD_CP ? { result: 'success', reason: 'held' } : { result: 'fail', reason: 'lost' }
  }
  return null
}

/** Başlangıç pozisyonundan UCI hamleleri oynatır (geçmiş korunur → üç kez tekrar algılanır). */
export function replayDrill(fen: string, moves: readonly string[]): Chess {
  const chess = new Chess(fen)
  for (const uci of moves) chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
  return chess
}

export interface DrillProgress {
  wins: number
  attempts: number
  /** Başarıya ulaşılan en az hamle sayısı */
  best: number | null
  at: number
}

export const drillKey = (id: string): string => `endgame:${id}`

export function applyDrillResult(prev: DrillProgress | null, success: boolean, userMoves: number, now: number): DrillProgress {
  const best = success ? Math.min(prev?.best ?? Infinity, userMoves) : (prev?.best ?? null)
  return {
    wins: (prev?.wins ?? 0) + (success ? 1 : 0),
    attempts: (prev?.attempts ?? 0) + 1,
    best: best === Infinity ? null : best,
    at: now
  }
}

export function validateDrill(d: EndgameDrill): string[] {
  const errors: string[] = []
  const err = (m: string): void => void errors.push(`${d.id}: ${m}`)
  if (!/^[a-z0-9-]+$/.test(d.id)) err('kimlik biçimi')
  let chess: Chess
  try {
    chess = new Chess(d.fen)
  } catch {
    return [`${d.id}: geçersiz FEN`]
  }
  if (chess.isGameOver()) err('pozisyon zaten bitmiş')
  if (!d.title.trim() || !d.desc.trim() || d.tips.length === 0) err('başlık/açıklama/ipucu eksik')
  if (d.goal === 'draw' && !d.hold) err('beraberlik hedefinde hold gerekli')
  if (d.goal === 'win' && d.hold) err('kazanç hedefinde hold kullanılmaz')
  return errors
}
