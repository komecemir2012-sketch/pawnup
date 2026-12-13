/**
 * Game Review: motor değerlendirmelerinden hamle sınıflandırması, doğruluk ve hata nedenleri.
 * Saf fonksiyonlar (Electron/DOM bağımsız) → Vitest ile test edilir.
 *
 * Temel ölçü, hamleyi yapan tarafın kazanma olasılığındaki düşüştür (win%, bkz. evaluation.ts):
 *   kayıp = win%(en iyi hamleyle, hamleden önce) − win%(oynanan hamleden sonra)
 * Eşikler (win% puanı):  en iyi = motorun 1. tercihi · mükemmel < 2 · iyi < 5 · yanlışlık < 10
 *                         hata < 20 · büyük hata ≥ 20
 * Özel sınıflar:
 *  - kitap: oyunun başından beri açılış veritabanındaki satırlarda kalan hamle
 *  - kaçırılan fırsat: rakip hata yapıp fırsat verdi (ya da zorunlu mat vardı) ve hamle bunu kaçırdı,
 *    ama oyun hâlâ kaybedilmiş değil
 *  - harika (!): tek iyi hamle — motorun 2. seçeneği en az 10 puan kötü, basit geri alma değil
 *  - parlak (!!): en iyi (ya da çok yakın) hamle aynı zamanda gerçek bir fedâ (en az 2 piyon değerinde
 *    malzeme veriliyor) ve konum hâlâ iyi
 * Doğruluk formülü Lichess'in açık kaynak formülüdür:
 *   hamle doğruluğu = 103.1668 · e^(−0.04354 · kayıp) − 3.1669 (+1 belirsizlik payı, 0–100 arası)
 *   oyun doğruluğu = (oynaklık ağırlıklı ortalama + harmonik ortalama) / 2
 */
import { Chess } from 'chess.js'
import { winPercent, type EngineScore } from './evaluation'
import { classifyOpening, type OpeningMatch } from './openings'

export type MoveClass =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'book'
  | 'inaccuracy'
  | 'mistake'
  | 'miss'
  | 'blunder'

export const MOVE_CLASSES: readonly MoveClass[] = [
  'brilliant',
  'great',
  'best',
  'excellent',
  'good',
  'book',
  'inaccuracy',
  'mistake',
  'miss',
  'blunder'
]

export const BAD_CLASSES: ReadonlySet<MoveClass> = new Set(['inaccuracy', 'mistake', 'miss', 'blunder'])

/** Motor satırı; skor BEYAZIN bakış açısından. */
export interface LineEval {
  uci: string
  pv: string[]
  score: EngineScore
}

/** Bir pozisyonun analizi (beyaz bakış açısı). Oyun bitmiş pozisyonlarda `lines` boştur. */
export interface PositionEval {
  lines: LineEval[]
  score: EngineScore
  depth: number
}

export type MistakeReason = 'missedMate' | 'allowsMate' | 'hangs' | 'losesMaterial' | 'missedWin' | 'positional'
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q'

export interface MoveReview {
  ply: number
  san: string
  uci: string
  color: 'w' | 'b'
  cls: MoveClass
  /** Hamleyi yapanın bakış açısından win% (en iyi oyunla, hamleden önce) */
  winBefore: number
  winAfter: number
  loss: number
  accuracy: number
  /** Hamleden sonraki pozisyonun değerlendirmesi (beyaz bakış açısı) */
  scoreAfter: EngineScore
  best: string | null
  bestSan: string | null
  /** En iyi devam (SAN, en çok 6 yarım hamle) */
  bestLine: string[]
  /** En iyi devam (UCI, en çok 8 yarım hamle) */
  bestPv: string[]
  /** Motorun 2. satırı en iyiyle neredeyse eşitse onun ilk hamlesi */
  alt?: string
  /** En iyi satır ile 2. satır arasındaki kazanma yüzdesi farkı (hamleyi yapanın açısından; 2. satır yoksa yok) */
  gap?: number
  bestScore: EngineScore
  reason?: MistakeReason
  piece?: PieceType
  mateIn?: number
}

export interface PhaseSplit {
  /** Orta oyunun başladığı hamle sırası (yoksa null) */
  middlegame: number | null
  endgame: number | null
}

export type GamePhase = 'opening' | 'middlegame' | 'endgame'

export interface SideSummary {
  accuracy: number
  counts: Record<MoveClass, number>
  phases: Record<GamePhase, number | null>
}

export interface GameReview {
  version: 1
  depth: number
  createdAt: number
  startFen: string
  moves: MoveReview[]
  /** Her pozisyonun beyaz bakış açısından değerlendirmesi (hamle sayısı + 1) */
  evals: EngineScore[]
  white: SideSummary
  black: SideSummary
  split: PhaseSplit
  opening: OpeningMatch | null
  bookPlies: number
  /** Oyunun dönüm noktaları (en büyük kayıplar), hamle sırasına göre */
  critical: number[]
}

export interface ReviewInput {
  startFen?: string | null
  /** UCI hamleler */
  moves: string[]
  /** moves.length + 1 pozisyon analizi */
  positions: PositionEval[]
  depth: number
  now?: number
}

export const THRESHOLDS = { excellent: 2, good: 5, inaccuracy: 10, mistake: 20 } as const

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v))

/** Skoru verilen rengin bakış açısından win%'ye çevirir. */
export function povWin(score: EngineScore, color: 'w' | 'b'): number {
  const w = winPercent(score)
  return color === 'w' ? w : 100 - w
}

/** Verilen renk için zorunlu mat varsa kaç hamlede (yoksa null). */
export function mateFor(score: EngineScore, color: 'w' | 'b'): number | null {
  if (score.type !== 'mate' || score.value === 0) return null
  const v = color === 'w' ? score.value : -score.value
  return v > 0 ? v : null
}

export function moveAccuracy(winBefore: number, winAfter: number): number {
  const d = Math.max(0, winBefore - winAfter)
  return clamp(103.1668 * Math.exp(-0.04354 * d) - 3.1669 + 1, 0, 100)
}

function stdev(xs: number[]): number {
  if (xs.length < 2) return 0
  const m = xs.reduce((a, b) => a + b, 0) / xs.length
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length)
}

/**
 * Oyun doğruluğu: oynak (değerlendirmenin hızla değiştiği) anlardaki hamleler daha ağır basar;
 * harmonik ortalama tek bir büyük hatanın gizlenmesini önler.
 */
export function gameAccuracy(whiteWins: number[], moves: { color: 'w' | 'b'; accuracy: number }[], color: 'w' | 'b'): number {
  const size = clamp(Math.floor(moves.length / 10), 2, 8)
  let wSum = 0
  let wTot = 0
  let hSum = 0
  let n = 0
  moves.forEach((m, i) => {
    if (m.color !== color) return
    const lo = Math.max(0, Math.min(i + 1 - size, whiteWins.length - size))
    const weight = clamp(stdev(whiteWins.slice(lo, lo + size)), 0.5, 12)
    wSum += m.accuracy * weight
    wTot += weight
    hSum += 1 / Math.max(m.accuracy, 1)
    n++
  })
  if (n === 0) return 100
  return clamp((wSum / wTot + n / hSum) / 2, 0, 100)
}

// ---------------------------------------------------------------------------
// Malzeme yardımcıları

const uciObj = (uci: string): { from: string; to: string; promotion?: string } => ({
  from: uci.slice(0, 2),
  to: uci.slice(2, 4),
  promotion: uci[4]
})

/** Sıradaki tarafın `sq` karesinde yapabileceği karşılıklı almaların net kazancı (statik değişim). */
export function see(chess: Chess, sq: string): number {
  const caps = chess.moves({ verbose: true }).filter((m) => m.to === sq && m.captured)
  if (caps.length === 0) return 0
  caps.sort((a, b) => VALUE[a.piece] - VALUE[b.piece])
  const m = caps[0]
  const gain = VALUE[m.captured!] + (m.promotion ? VALUE[m.promotion] - 1 : 0)
  chess.move(m)
  const reply = see(chess, sq)
  chess.undo()
  return Math.max(0, gain - reply)
}

/** Sıradaki tarafın tek bir almayla kazanabileceği en fazla malzeme. */
export function maxSee(chess: Chess): { gain: number; piece: PieceType | null } {
  let best = { gain: 0, piece: null as PieceType | null }
  const targets = new Map<string, string>()
  for (const m of chess.moves({ verbose: true })) if (m.captured) targets.set(m.to, m.captured)
  for (const [sq, captured] of targets) {
    const g = see(chess, sq)
    if (g > best.gain) best = { gain: g, piece: captured as PieceType }
  }
  return best
}

function withTurnFlipped(fen: string): Chess | null {
  const p = fen.split(' ')
  p[1] = p[1] === 'w' ? 'b' : 'w'
  p[3] = '-'
  try {
    return new Chess(p.join(' '))
  } catch {
    return null
  }
}

/** Hamle gerçek bir fedâ mı? (en az 2 piyon değerinde malzeme bırakılıyor) */
export function isSacrifice(fenBefore: string, uci: string): boolean {
  const chess = new Chess(fenBefore)
  if (chess.inCheck()) return false
  let mv
  try {
    mv = chess.move(uciObj(uci))
  } catch {
    return false
  }
  if (chess.isCheckmate()) return false
  const gained = (mv.captured ? VALUE[mv.captured] : 0) + (mv.promotion ? VALUE[mv.promotion] - 1 : 0)
  if (gained - see(chess, mv.to) <= -2) return true
  // hamle başka bir taşı savunmasız bıraktıysa (öncesinde öyle değilken)
  const after = maxSee(chess).gain
  if (after < 3) return false
  const flipped = withTurnFlipped(fenBefore)
  const before = flipped ? maxSee(flipped).gain : 0
  return after - before >= 2
}

/** Taşların toplam değeri (beyaz − siyah). */
export function materialBalance(fen: string): number {
  let s = 0
  for (const ch of fen.split(' ')[0]) {
    const v = VALUE[ch.toLowerCase()]
    if (v === undefined) continue
    s += ch === ch.toUpperCase() ? v : -v
  }
  return s
}

/** Şah ve piyonlar dışındaki taş sayısı + arka sıra seyrekliği → oyun evresi bölünmesi. */
export function phaseSplit(fens: string[]): PhaseSplit {
  let middlegame: number | null = null
  let endgame: number | null = null
  fens.forEach((fen, i) => {
    const board = fen.split(' ')[0]
    const pieces = board.replace(/[^nbrqNBRQ]/g, '').length
    const ranks = board.split('/')
    const backW = ranks[7].replace(/[^A-Z]/g, '').length
    const backB = ranks[0].replace(/[^a-z]/g, '').length
    if (middlegame === null && (pieces <= 10 || backW < 4 || backB < 4)) middlegame = i
    if (endgame === null && pieces <= 6) endgame = i
  })
  if (endgame !== null && (middlegame === null || middlegame > endgame)) middlegame = endgame
  return { middlegame, endgame }
}

export function phaseOf(index: number, split: PhaseSplit): GamePhase {
  if (split.endgame !== null && index >= split.endgame) return 'endgame'
  if (split.middlegame !== null && index >= split.middlegame) return 'middlegame'
  return 'opening'
}

const emptyCounts = (): Record<MoveClass, number> =>
  Object.fromEntries(MOVE_CLASSES.map((c) => [c, 0])) as Record<MoveClass, number>

function sanLine(fen: string, pv: string[], max = 6): string[] {
  const chess = new Chess(fen)
  const out: string[] = []
  for (const u of pv.slice(0, max)) {
    try {
      out.push(chess.move(uciObj(u)).san)
    } catch {
      break
    }
  }
  return out
}

function mistakeReason(
  fenBefore: string,
  fenAfter: string,
  color: 'w' | 'b',
  best: PositionEval,
  after: PositionEval
): Pick<MoveReview, 'reason' | 'piece' | 'mateIn'> {
  const bestMate = mateFor(best.score, color)
  const afterMateUs = mateFor(after.score, color)
  if (bestMate !== null && afterMateUs === null) return { reason: 'missedMate', mateIn: bestMate }
  const them = color === 'w' ? 'b' : 'w'
  const theirMate = mateFor(after.score, them)
  if (theirMate !== null && mateFor(best.score, them) === null) return { reason: 'allowsMate', mateIn: theirMate }

  const reply = after.lines[0]
  const chess = new Chess(fenAfter)
  if (reply) {
    try {
      const mv = chess.move(uciObj(reply.uci))
      chess.undo()
      if (mv.captured && VALUE[mv.captured] >= 3 && see(chess, mv.to) >= 2) {
        return { reason: 'hangs', piece: mv.captured as PieceType }
      }
    } catch {
      // yoksay
    }
    // rakibin en iyi devamından sonra (3 yarım hamle) malzeme kaybı
    const sign = color === 'w' ? 1 : -1
    const start = materialBalance(fenBefore) * sign
    const line = new Chess(fenAfter)
    let lost: PieceType | null = null
    for (const u of reply.pv.slice(0, 4)) {
      try {
        const mv = line.move(uciObj(u))
        if (mv.color === them && mv.captured && (!lost || VALUE[mv.captured] > VALUE[lost])) lost = mv.captured as PieceType
      } catch {
        break
      }
    }
    // en iyi hamlenin de malzeme kaybettirdiği durumları ayır
    const bestLine = new Chess(fenBefore)
    for (const u of (best.lines[0]?.pv ?? []).slice(0, 5)) {
      try {
        bestLine.move(uciObj(u))
      } catch {
        break
      }
    }
    const diff = materialBalance(line.fen()) * sign - start
    const bestDiff = materialBalance(bestLine.fen()) * sign - start
    if (diff - bestDiff <= -2 && lost) return { reason: 'losesMaterial', piece: lost }
  }
  if (povWin(best.score, color) >= 70 && povWin(after.score, color) < 60) return { reason: 'missedWin' }
  return { reason: 'positional' }
}

/** Analizden tam inceleme raporu üretir. */
export function buildReview(input: ReviewInput): GameReview {
  const chess = new Chess(input.startFen ?? undefined)
  const startFen = chess.fen()
  const fens = [startFen]
  const sans: string[] = []
  const captureSquares: (string | null)[] = []
  const forced: boolean[] = []
  for (const u of input.moves) {
    forced.push(chess.moves().length === 1)
    const mv = chess.move(uciObj(u))
    sans.push(mv.san)
    captureSquares.push(mv.captured ? mv.to : null)
    fens.push(chess.fen())
  }
  if (input.positions.length !== fens.length) throw new Error('positions.length must be moves.length + 1')

  const { opening, bookPlies } = classifyOpening(input.startFen, input.moves, fens.slice(1))
  const evals = input.positions.map((p) => p.score)
  const whiteWins = evals.map((s) => winPercent(s))
  const split = phaseSplit(fens)

  const moves: MoveReview[] = []
  input.moves.forEach((uci, i) => {
    const color = fens[i].split(' ')[1] as 'w' | 'b'
    const pos = input.positions[i]
    const next = input.positions[i + 1]
    const top = pos.lines[0]
    const best = top?.uci ?? null
    const isBest = best === uci
    const winBefore = povWin(pos.score, color)
    const winAfterRaw = povWin(next.score, color)
    const winAfter = isBest ? Math.max(winAfterRaw, winBefore) : winAfterRaw
    const loss = isBest ? 0 : Math.max(0, winBefore - winAfter)

    let cls: MoveClass
    if (forced[i]) cls = 'best'
    else if (i < bookPlies) cls = 'book'
    else if (isBest) cls = 'best'
    else if (loss < THRESHOLDS.excellent) cls = 'excellent'
    else if (loss < THRESHOLDS.good) cls = 'good'
    else if (loss < THRESHOLDS.inaccuracy) cls = 'inaccuracy'
    else if (loss < THRESHOLDS.mistake) cls = 'mistake'
    else cls = 'blunder'

    if (!forced[i] && i >= bookPlies) {
      const bestMate = mateFor(pos.score, color)
      const prev = moves[i - 1]
      const opportunity = prev !== undefined && prev.loss >= THRESHOLDS.inaccuracy && winBefore >= 60
      const missedMate = bestMate !== null && mateFor(next.score, color) === null && loss >= THRESHOLDS.good
      if (!isBest && (missedMate || (opportunity && loss >= THRESHOLDS.inaccuracy)) && winAfter >= 40) cls = 'miss'

      const second = pos.lines[1]
      if ((isBest || loss < THRESHOLDS.excellent) && winBefore < 90 && winAfter >= 45 && isSacrifice(fens[i], uci)) {
        cls = 'brilliant'
      } else if (isBest && second) {
        const gap = povWin(top.score, color) - povWin(second.score, color)
        const recapture = i > 0 && captureSquares[i - 1] !== null && captureSquares[i - 1] === uci.slice(2, 4)
        if (gap >= 10 && povWin(second.score, color) < 85 && !recapture) cls = 'great'
      }
    }

    const accuracy = forced[i] ? 100 : moveAccuracy(winBefore, winAfter)
    const review: MoveReview = {
      ply: i,
      san: sans[i],
      uci,
      color,
      cls,
      winBefore,
      winAfter,
      loss,
      accuracy,
      scoreAfter: next.score,
      best,
      bestSan: best ? (sanLine(fens[i], [best])[0] ?? null) : null,
      bestLine: top ? sanLine(fens[i], top.pv) : [],
      bestPv: top ? top.pv.slice(0, 8) : [],
      bestScore: top?.score ?? pos.score
    }
    const alt = pos.lines[1]
    if (top && alt && Math.abs(povWin(top.score, color) - povWin(alt.score, color)) < 2) review.alt = alt.uci
    if (top && alt) review.gap = Math.round((povWin(top.score, color) - povWin(alt.score, color)) * 10) / 10
    if (BAD_CLASSES.has(cls)) Object.assign(review, mistakeReason(fens[i], fens[i + 1], color, pos, next))
    moves.push(review)
  })

  const side = (color: 'w' | 'b'): SideSummary => {
    const counts = emptyCounts()
    const acc: Record<GamePhase, number[]> = { opening: [], middlegame: [], endgame: [] }
    for (const m of moves) {
      if (m.color !== color) continue
      counts[m.cls]++
      acc[phaseOf(m.ply, split)].push(m.accuracy)
    }
    const avg = (xs: number[]): number | null => (xs.length >= 2 ? xs.reduce((a, b) => a + b, 0) / xs.length : null)
    return {
      accuracy: gameAccuracy(whiteWins, moves, color),
      counts,
      phases: { opening: avg(acc.opening), middlegame: avg(acc.middlegame), endgame: avg(acc.endgame) }
    }
  }

  const critical = moves
    .filter((m) => m.cls === 'blunder' || m.cls === 'mistake' || m.cls === 'miss')
    .sort((a, b) => b.loss - a.loss)
    .slice(0, 5)
    .map((m) => m.ply)
    .sort((a, b) => a - b)

  return {
    version: 1,
    depth: input.depth,
    createdAt: input.now ?? Date.now(),
    startFen,
    moves,
    evals,
    white: side('w'),
    black: side('b'),
    split,
    opening,
    bookPlies,
    critical
  }
}

// ---------------------------------------------------------------------------
// Özet ve "Kendini test et"

export interface SummaryItem {
  key: string
  params?: Record<string, string | number>
}

/** "12. Fxe5" / "12… Fxe5" biçiminde hamle etiketi. */
export function moveLabel(review: GameReview, ply: number): string {
  const startNo = Number(review.startFen.split(' ')[5]) || 1
  const blackFirst = review.startFen.split(' ')[1] === 'b'
  const idx = ply + (blackFirst ? 1 : 0)
  const no = startNo + Math.floor(idx / 2)
  const m = review.moves[ply]
  return `${no}${m.color === 'w' ? '.' : '…'} ${m.san}`
}

/**
 * Oyunun Türkçe/İngilizce özetinin yapısı (metinler i18n anahtarlarıyla renderer'da kurulur).
 * `color` verilirse özet o oyuncuya hitap eder (bota karşı oyunlar); null → iki taraf için genel.
 */
export function reviewSummary(review: GameReview, color: 'w' | 'b' | null): SummaryItem[] {
  const items: SummaryItem[] = []
  const me = color ?? 'w'
  const mine = me === 'w' ? review.white : review.black
  const theirs = me === 'w' ? review.black : review.white
  if (color) {
    items.push({ key: 'rev.sum.accuracy', params: { acc: Math.round(mine.accuracy), opp: Math.round(theirs.accuracy) } })
  } else {
    items.push({ key: 'rev.sum.accuracyBoth', params: { w: Math.round(review.white.accuracy), b: Math.round(review.black.accuracy) } })
  }
  const bad = review.moves.filter((m) => (color ? m.color === color : true) && BAD_CLASSES.has(m.cls))
  const blunders = bad.filter((m) => m.cls === 'blunder').length
  const mistakes = bad.filter((m) => m.cls === 'mistake' || m.cls === 'miss').length
  const inacc = bad.filter((m) => m.cls === 'inaccuracy').length
  if (blunders + mistakes + inacc === 0) items.push({ key: 'rev.sum.clean' })
  else items.push({ key: 'rev.sum.counts', params: { blunders, mistakes, inacc } })

  if (color) {
    const phases = (Object.entries(mine.phases) as [GamePhase, number | null][]).filter(([, v]) => v !== null) as [GamePhase, number][]
    if (phases.length >= 2) {
      phases.sort((a, b) => b[1] - a[1])
      items.push({ key: 'rev.sum.phases', params: { best: phases[0][0], worst: phases[phases.length - 1][0] } })
    }
  }

  const worst = [...bad].sort((a, b) => b.loss - a.loss).slice(0, 3)
  for (const m of worst) {
    items.push({
      key: `rev.reason.${m.reason ?? 'positional'}`,
      params: {
        move: moveLabel(review, m.ply),
        best: m.bestSan ?? '—',
        piece: m.piece ?? '',
        mate: m.mateIn ?? 0,
        before: Math.round(m.winBefore),
        after: Math.round(m.winAfter)
      }
    })
  }
  const brill = review.moves.filter((m) => (color ? m.color === color : true) && (m.cls === 'brilliant' || m.cls === 'great'))
  if (brill.length > 0) items.push({ key: 'rev.sum.highlight', params: { move: moveLabel(review, brill[0].ply) } })
  return items
}

export interface SelfTestItem {
  ply: number
  /** Rakibin son hamlesinden ÖNCEKİ pozisyon (bulmaca biçimi: ilk hamle rakibin) */
  fen: string
  moves: string[]
  /** Kabul edilen diğer ilk hamleler (motorun 2. satırı neredeyse eşitse) */
  alts: string[]
  cls: MoveClass
}

/** Oyuncunun hata yaptığı anlardan "Kendini test et" soruları ve otomatik bulmacalar. */
export function selfTestItems(review: GameReview, uciMoves: string[], color: 'w' | 'b' | null): SelfTestItem[] {
  const chess = new Chess(review.startFen)
  const fens = [chess.fen()]
  for (const u of uciMoves) {
    chess.move(uciObj(u))
    fens.push(chess.fen())
  }
  const out: SelfTestItem[] = []
  for (const m of review.moves) {
    if (m.ply === 0 || !m.best) continue
    if (color && m.color !== color) continue
    if (m.cls !== 'mistake' && m.cls !== 'blunder' && m.cls !== 'miss') continue
    const solution = [m.best]
    const mate = mateFor(m.bestScore, m.color)
    if (mate !== null && mate <= 3) {
      // zorunlu mat: tüm satır (kullanıcı + rakip cevapları)
      if (m.bestPv.length >= mate * 2 - 1) solution.splice(0, 1, ...m.bestPv.slice(0, mate * 2 - 1))
    }
    const alts = m.alt && solution.length === 1 ? [m.alt] : []
    out.push({ ply: m.ply, fen: fens[m.ply - 1], moves: [uciMoves[m.ply - 1], ...solution], alts, cls: m.cls })
  }
  return out
}

export const MOVE_SYMBOL: Record<MoveClass, string> = {
  brilliant: '!!',
  great: '!',
  best: '★',
  excellent: '✓',
  good: '✓',
  book: '◆',
  inaccuracy: '?!',
  mistake: '?',
  miss: '✕',
  blunder: '??'
}

