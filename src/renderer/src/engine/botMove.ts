import { Chess, type Move } from 'chess.js'
import { scoreToCp } from '@shared/evaluation'
import { BOOKS, bookMove } from './book'
import {
  clampElo,
  engineOptionsFor,
  strengthFor,
  thinkBudgetMs,
  UCI_ELO_FLOOR,
  type StrengthParams
} from './calibration'
import { styleOf, type BotPersonality, type Phase, type StyleWeights } from './personalities'
import type { UciEngine } from './UciEngine'

const VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }

/**
 * Oyun evresi: taş (piyon ve şah hariç) toplamı ≤ 26 ya da vezirler yokken ≤ 32 ise oyun sonu;
 * ilk 16 ply açılış; diğerleri orta oyun. (Başlangıçta toplam 62'dir.)
 */
export function detectPhase(chess: Chess, ply: number): Phase {
  let npm = 0
  let queens = 0
  for (const row of chess.board()) {
    for (const sq of row) {
      if (!sq || sq.type === 'p' || sq.type === 'k') continue
      npm += VALUES[sq.type]
      if (sq.type === 'q') queens++
    }
  }
  if (npm <= 26 || (queens === 0 && npm <= 32)) return 'endgame'
  if (ply < 16) return 'opening'
  return 'middlegame'
}

export interface MoveFeatures {
  check: boolean
  capture: boolean
  pawnCapture: boolean
  capturedValue: number
  moverValue: number
  castle: boolean
  pawnPush: boolean
  queenMove: boolean
  retreat: boolean
  kingDistAfter: number
  ownKingDistAfter: number
  ply: number
}

const fileOf = (sq: string): number => sq.charCodeAt(0) - 97
const rankOf = (sq: string): number => Number(sq[1]) - 1
const chebyshev = (a: string, b: string): number =>
  Math.max(Math.abs(fileOf(a) - fileOf(b)), Math.abs(rankOf(a) - rankOf(b)))

/** `chess` hamleden ÖNCEKİ pozisyon olmalı. */
export function moveFeatures(chess: Chess, move: Move, ply: number): MoveFeatures {
  const us = move.color
  const them = us === 'w' ? 'b' : 'w'
  const enemyKing = chess.findPiece({ type: 'k', color: them })[0]
  const ownKing = chess.findPiece({ type: 'k', color: us })[0]
  const forward = us === 'w' ? 1 : -1
  const dRank = (rankOf(move.to) - rankOf(move.from)) * forward
  return {
    check: move.san.includes('+') || move.san.includes('#'),
    capture: !!move.captured,
    pawnCapture: move.captured === 'p',
    capturedValue: move.captured ? VALUES[move.captured] : 0,
    moverValue: VALUES[move.piece],
    castle: move.flags.includes('k') || move.flags.includes('q'),
    pawnPush: move.piece === 'p' && !move.captured,
    queenMove: move.piece === 'q',
    retreat: dRank < 0 && move.piece !== 'p' && move.piece !== 'k',
    kingDistAfter: enemyKing ? chebyshev(move.to, enemyKing) : 8,
    ownKingDistAfter: ownKing && move.piece !== 'k' ? chebyshev(move.to, ownKing) : 8,
    ply
  }
}

/** Tarz bonusu (santipiyon). Pozitif = bu tarzdaki bot bu hamleyi daha çok sever. */
export function styleBonusCp(f: MoveFeatures, w: StyleWeights): number {
  let b = 0
  if (f.check) b += w.check
  if (f.capture) b += w.capture
  if (f.pawnCapture) b += w.pawnCapture
  if (!f.castle && f.moverValue > 0 && f.kingDistAfter <= 3) b += w.kingPressure * (4 - f.kingDistAfter)
  if (f.retreat) b += w.retreat
  if (f.moverValue > 1 && f.ownKingDistAfter <= 2) b += w.kingShelter
  if (f.castle) b += w.castle
  if (f.queenMove && f.ply < 12) b += w.earlyQueen
  if (f.pawnPush) b += w.pawnPush
  if (f.capture && f.moverValue >= 3 && f.capturedValue === f.moverValue) b += w.trade
  return b
}

/** Tarz bonusunun etkili olabileceği pencere: düşük ELO'da geniş, yüksek ELO'da dar. */
export const styleWindowCp = (elo: number): number => Math.max(20, Math.min(140, 160 - elo * 0.05))

export interface Candidate {
  uci: string
  /** botun bakış açısından skor (mat skorları büyük cp'ye çevrilmiş) */
  cp: number
  bonus: number
}

export type MoveSource = 'forced' | 'book' | 'random' | 'engine' | 'style' | 'error'

/**
 * Aday hamlelerden seçim (saf fonksiyon, testlerde tohumlu rastgeleyle denenir):
 *  1. `errorProb` olasılıkla: kaybı `maxLossCp` içinde kalan adaylardan ağırlık = exp(−(kayıp − bonus)/T)
 *  2. Aksi halde, tarz bonusu varsa: motorun seçtiği hamleye `styleWindowCp` kadar yakın adaylar arasında
 *     (skor + bonus) en yüksek olan
 *  3. Aksi halde motorun bestmove'u
 */
export function pickMove(input: {
  bestmove: string | null
  candidates: Candidate[]
  params: Pick<StrengthParams, 'errorProb' | 'maxLossCp' | 'temperatureCp'>
  styleWindowCp: number
  rng: () => number
}): { uci: string; source: MoveSource } | null {
  const { candidates, params, rng } = input
  if (candidates.length === 0) return input.bestmove ? { uci: input.bestmove, source: 'engine' } : null
  const bestCp = Math.max(...candidates.map((c) => c.cp))

  if (params.errorProb > 0 && rng() < params.errorProb) {
    const pool = candidates.filter((c) => bestCp - c.cp <= params.maxLossCp)
    const T = Math.max(1, params.temperatureCp)
    const weights = pool.map((c) => Math.exp(-Math.max(0, bestCp - c.cp - c.bonus) / T))
    const total = weights.reduce((a, b) => a + b, 0)
    let r = rng() * total
    for (let i = 0; i < pool.length; i++) {
      r -= weights[i]
      if (r < 0) return { uci: pool[i].uci, source: 'error' }
    }
    return { uci: pool[pool.length - 1].uci, source: 'error' }
  }

  const engineChoice = candidates.find((c) => c.uci === input.bestmove) ?? candidates[0]
  if (candidates.some((c) => c.bonus !== 0)) {
    let best = engineChoice
    let bestScore = engineChoice.cp + engineChoice.bonus
    for (const c of candidates) {
      if (engineChoice.cp - c.cp > input.styleWindowCp) continue
      const s = c.cp + c.bonus
      if (s > bestScore) {
        best = c
        bestScore = s
      }
    }
    if (best.uci !== engineChoice.uci) return { uci: best.uci, source: 'style' }
  }
  return { uci: input.bestmove ?? engineChoice.uci, source: 'engine' }
}

export interface BotMoveRequest {
  engine: UciEngine
  fen: string
  /** Standart başlangıçtan beri oynanan SAN hamleleri; özel FEN'den başlayan oyunda null (kitap kapalı). */
  history: string[] | null
  personality: BotPersonality
  clock: { remainingMs: number; incrementMs: number } | null
  rng?: () => number
}

export interface BotMoveResult {
  uci: string
  san: string
  source: MoveSource
  params: StrengthParams | null
  phase: Phase
  /** Arama yeni bir istekle kesildiyse true (çağıran sonucu yok saymalı). */
  stopped: boolean
}

export async function chooseBotMove(req: BotMoveRequest): Promise<BotMoveResult> {
  const rng = req.rng ?? Math.random
  const chess = new Chess(req.fen)
  const legal = chess.moves({ verbose: true })
  if (legal.length === 0) throw new Error('Yasal hamle yok')
  const p = req.personality
  const side = chess.turn()
  const ply = req.history ? req.history.length : (chess.moveNumber() - 1) * 2 + (side === 'b' ? 1 : 0)
  const phase = detectPhase(chess, ply)
  const result = (m: Move, source: MoveSource, params: StrengthParams | null, stopped = false): BotMoveResult => ({
    uci: m.lan,
    san: m.san,
    source,
    params,
    phase,
    stopped
  })

  if (legal.length === 1) return result(legal[0], 'forced', null)

  if (p.book && req.history && req.history.length < (p.bookPlies ?? 12)) {
    const san = bookMove(req.history, BOOKS[p.book], side, rng)
    const m = san ? legal.find((x) => x.san === san) : undefined
    if (m) return result(m, 'book', null)
  }

  const effElo = clampElo(p.elo + (p.eloShift?.[phase] ?? 0))
  const floor = req.engine.optionRange('UCI_Elo')?.min ?? UCI_ELO_FLOOR
  const params = strengthFor(effElo, floor)

  if (params.randomMoveProb > 0 && rng() < params.randomMoveProb) {
    return result(legal[Math.floor(rng() * legal.length)], 'random', params)
  }

  const weights = styleOf(p)
  const hasStyle = Object.values(weights).some((v) => v !== 0)
  await req.engine.setOptions(engineOptionsFor(params))
  const res = await req.engine.search({
    fen: req.fen,
    depth: params.depth ?? undefined,
    movetime: thinkBudgetMs(params.movetimeMs, req.clock),
    multipv: params.mode === 'skill' ? params.multipv : hasStyle ? 4 : 1
  })

  const byLan = new Map(legal.map((m) => [m.lan, m]))
  const candidates: Candidate[] = []
  for (const line of res.lines) {
    const m = byLan.get(line.pv[0])
    if (!m || !line.score || candidates.some((c) => c.uci === m.lan)) continue
    candidates.push({
      uci: m.lan,
      cp: scoreToCp(line.score),
      bonus: hasStyle ? styleBonusCp(moveFeatures(chess, m, ply), weights) : 0
    })
  }
  const pick = pickMove({
    bestmove: res.bestmove,
    candidates,
    params,
    styleWindowCp: styleWindowCp(effElo),
    rng
  })
  const chosen = (pick && byLan.get(pick.uci)) || (res.bestmove && byLan.get(res.bestmove)) || legal[0]
  return result(chosen, pick?.source ?? 'engine', params, res.stopped)
}
