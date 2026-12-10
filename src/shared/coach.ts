/**
 * Akıllı Koç: Game Review sonuçlarından kurallarla "koç yorumu" üretir ve son oyunlardaki tekrar eden
 * hata türlerinden kişisel bir antrenman önerisi çıkarır. Yapay zekâ yok: her yorum tahtadaki somut bir
 * kalıba (çatal, açmaz, korumasız taş, f7 zayıflığı, arka sıra matı …) dayanır ve motorun gösterdiği
 * satırla desteklenir. Saf fonksiyonlar (Electron/DOM bağımsız) → Vitest ile test edilir.
 *
 * Girdi: hamleden önceki FEN, oynanan hamle, motorun o pozisyondaki en iyi satırı (`MoveReview.bestPv`)
 * ve rakibin cevaben en iyi satırı (bir sonraki hamlenin `bestPv`'si). Yorumlar inceleme kaydında
 * saklanmaz; ekranda her seferinde yeniden hesaplanır (eski incelemelerde de çalışır).
 */
import { Chess, type Square } from 'chess.js'
import { BAD_CLASSES, mateFor, see, type GameReview, type MoveReview, type PieceType } from './review'

export type CoachMotif =
  // rakibe verilen fırsatlar
  | 'allowsMate'
  | 'backRank'
  | 'weakF7'
  | 'allowsFork'
  | 'allowsPin'
  | 'allowsSkewer'
  | 'movedIntoAttack'
  | 'removedDefender'
  | 'hangs'
  // kaçırılan fırsatlar
  | 'missedMate'
  | 'missedFork'
  | 'missedPin'
  | 'missedCapture'
  | 'missedPromotion'
  // açılış ilkeleri
  | 'earlyQueen'
  | 'lostCastling'
  // övgü
  | 'playedFork'
  | 'playedPin'

/** Antrenman konusu: birbirine yakın kalıplar tek konuda toplanır (bulmaca teması + ders). */
export type CoachTopic = 'fork' | 'pin' | 'hanging' | 'mate' | 'backRank' | 'f7' | 'opening'

export interface CoachNote {
  motif: CoachMotif
  /** Kalıbın kilit karesi (ör. kaybedilen taşın karesi, çatalın karesi) */
  square?: string
  /** Etkilenen taş (kaybedilen / hedeflenen) */
  piece?: PieceType | 'k'
  /** Kalıbı kuran taş (çatal atan at, açmaz yapan fil …) */
  by?: PieceType | 'k'
  /** Çatal / açmaz hedeflerinin kareleri */
  targets?: string[]
  /** Kilit hamle (SAN): rakibin cevabı ya da kaçırılan hamle */
  move?: string
  /** Mat kaç hamlede */
  mate?: number
}

export const MOTIF_TOPIC: Record<CoachMotif, CoachTopic | null> = {
  allowsMate: 'mate',
  backRank: 'backRank',
  weakF7: 'f7',
  allowsFork: 'fork',
  allowsPin: 'pin',
  allowsSkewer: 'pin',
  movedIntoAttack: 'hanging',
  removedDefender: 'hanging',
  hangs: 'hanging',
  missedMate: 'mate',
  missedFork: 'fork',
  missedPin: 'pin',
  missedCapture: 'hanging',
  missedPromotion: null,
  earlyQueen: 'opening',
  lostCastling: 'opening',
  playedFork: null,
  playedPin: null
}

/** Her konunun bulmaca teması (Lichess) ve ilgili ders. */
export const TOPIC_TRAINING: Record<CoachTopic, { theme: string; lesson: string }> = {
  fork: { theme: 'fork', lesson: 'l2-catal' },
  pin: { theme: 'pin', lesson: 'l2-acmaz-ve-sis' },
  hanging: { theme: 'hangingPiece', lesson: 'l2-askida-taslar' },
  mate: { theme: 'mateIn2', lesson: 'l2-mat-kaliplari' },
  backRank: { theme: 'backRankMate', lesson: 'l2-mat-kaliplari' },
  f7: { theme: 'attackingF2F7', lesson: 'l3-sah-guvenligi' },
  opening: { theme: 'opening', lesson: 'l2-acilis-ilkeleri' }
}

/** Ders → "bu konuda bulmaca çöz" teması (Ders → Bulmaca köprüsü). Her ders için tanımlı olmalı (test). */
export const LESSON_PUZZLE_THEME: Record<string, string> = {
  'l1-tahta-ve-degerler': 'hangingPiece',
  'l1-taslar-nasil-oynar': 'oneMove',
  'l1-sah-mat-pat': 'mateIn1',
  'l1-ozel-hamleler': 'promotion',
  'l1-ilk-matlar': 'mateIn1',
  'l2-acilis-ilkeleri': 'opening',
  'l2-askida-taslar': 'hangingPiece',
  'l2-catal': 'fork',
  'l2-acmaz-ve-sis': 'pin',
  'l2-mat-kaliplari': 'mateIn2',
  'l3-acarak-saldiri': 'discoveredAttack',
  'l3-savunucuyu-kaldirma': 'capturingDefender',
  'l3-piyon-yapisi': 'advancedPawn',
  'l3-sah-guvenligi': 'kingsideAttack',
  'l3-piyon-sonlari': 'pawnEndgame',
  'l4-kale-sonlari': 'rookEndgame',
  'l4-zayif-kareler': 'quietMove',
  'l4-acik-hatlar': 'xRayAttack',
  'l4-hesaplama': 'long',
  'l4-plan-yapma': 'quietMove'
}

/** Ders bitince açılan bulmaca oturumunun uzunluğu */
export const LESSON_PUZZLE_COUNT = 10
/** Ana sayfadaki "5 dakikalık özel antrenman"ın bulmaca sayısı */
export const COACH_SESSION_COUNT = 6

// ---------------------------------------------------------------------------
// Tahta yardımcıları

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }
const DIRS: Record<'b' | 'r', [number, number][]> = {
  b: [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1]
  ],
  r: [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1]
  ]
}

const sqName = (f: number, r: number): Square => (String.fromCharCode(97 + f) + (r + 1)) as Square
const other = (c: 'w' | 'b'): 'w' | 'b' => (c === 'w' ? 'b' : 'w')

const uciObj = (uci: string): { from: string; to: string; promotion?: string } => ({
  from: uci.slice(0, 2),
  to: uci.slice(2, 4),
  promotion: uci[4]
})

function tryMove(chess: Chess, uci: string): ReturnType<Chess['move']> | null {
  try {
    return chess.move(uciObj(uci))
  } catch {
    return null
  }
}

/**
 * `sq` karesindeki taşın çatalı: saldırdığı, kazanılabilir (şah, saldırandan değerli ya da korumasız)
 * en az iki rakip taş (piyonlar hariç). Çatal yoksa boş dizi.
 */
export function forkTargets(chess: Chess, sq: string): string[] {
  const piece = chess.get(sq as Square)
  if (!piece) return []
  const them = other(piece.color)
  const out: string[] = []
  for (const row of chess.board()) {
    for (const cell of row) {
      if (!cell || cell.color !== them || cell.type === 'p') continue
      if (!chess.attackers(cell.square, piece.color).includes(sq as Square)) continue
      const valuable = cell.type === 'k' || VALUE[cell.type] > VALUE[piece.type]
      const loose = chess.attackers(cell.square, them).length === 0 && VALUE[cell.type] >= 3
      if (valuable || loose) out.push(cell.square)
    }
  }
  return out.length >= 2 ? out : []
}

export interface LinePin {
  kind: 'pin' | 'skewer'
  /** Öndeki taş */
  front: string
  /** Arkadaki taş */
  back: string
}

/** `sq` karesindeki uzun menzilli taşın kurduğu açmaz ya da şiş (yoksa null). */
export function linePin(chess: Chess, sq: string): LinePin | null {
  const piece = chess.get(sq as Square)
  if (!piece || !'brq'.includes(piece.type)) return null
  const them = other(piece.color)
  const dirs = piece.type === 'q' ? [...DIRS.b, ...DIRS.r] : DIRS[piece.type as 'b' | 'r']
  const f0 = sq.charCodeAt(0) - 97
  const r0 = Number(sq[1]) - 1
  for (const [df, dr] of dirs) {
    const hits: { sq: string; type: string; color: 'w' | 'b' }[] = []
    let f = f0 + df
    let r = r0 + dr
    while (f >= 0 && f < 8 && r >= 0 && r < 8 && hits.length < 2) {
      const s = sqName(f, r)
      const p = chess.get(s)
      if (p) hits.push({ sq: s, type: p.type, color: p.color })
      f += df
      r += dr
    }
    if (hits.length < 2 || hits[0].color !== them || hits[1].color !== them) continue
    const [a, b] = hits
    // açmaz: öndeki taş arkadakinden değersiz; arkadaki şah, vezir ya da kale ve saldırandan değerli
    if (a.type !== 'k' && VALUE[b.type] > VALUE[a.type] && 'kqr'.includes(b.type) && VALUE[b.type] > VALUE[piece.type] && a.type !== 'p') {
      return { kind: 'pin', front: a.sq, back: b.sq }
    }
    if (b.type === 'p') continue
    // açmaz (şaha): öndeki taş ne olursa olsun kıpırdayamaz
    if (b.type === 'k' && a.type !== 'p') return { kind: 'pin', front: a.sq, back: b.sq }
    // şiş: öndeki şah ya da vezir kaçınca arkadaki düşer
    if ((a.type === 'k' || (a.type === 'q' && piece.type !== 'q')) && VALUE[b.type] >= 3 && b.type !== 'k') {
      const loose = chess.attackers(b.sq as Square, them).length === 0
      if (loose || VALUE[b.type] > VALUE[piece.type]) return { kind: 'skewer', front: a.sq, back: b.sq }
    }
  }
  return null
}

/** Bir hamlenin kazandırdığı malzeme (statik değişimle): alınan − karşılık. */
function captureGain(fen: string, uci: string): { gain: number; captured: PieceType | null } {
  const chess = new Chess(fen)
  const mv = tryMove(chess, uci)
  if (!mv || !mv.captured) return { gain: 0, captured: null }
  const taken = VALUE[mv.captured] + (mv.promotion ? VALUE[mv.promotion] - 1 : 0)
  return { gain: taken - see(chess, mv.to), captured: mv.captured as PieceType }
}

/** Satırı oynatır; her hamlenin SAN'ı, rengi, hedef karesi ve alınan taşıyla. */
function playLine(fen: string, pv: string[], max: number): { chess: Chess; moves: ReturnType<Chess['move']>[] } {
  const chess = new Chess(fen)
  const moves: ReturnType<Chess['move']>[] = []
  for (const u of pv.slice(0, max)) {
    const mv = tryMove(chess, u)
    if (!mv) break
    moves.push(mv)
  }
  return { chess, moves }
}

// ---------------------------------------------------------------------------
// Tek hamle için koç yorumu

export interface CoachInput {
  /** Hamleden önceki pozisyon */
  fenBefore: string
  /** Oynanan hamle (UCI) */
  uci: string
  /** İnceleme sonucu */
  move: MoveReview
  /** Rakibin cevaben en iyi satırı (bir sonraki hamlenin `bestPv`'si); yoksa boş */
  replyPv: string[]
}

/** Hamleyi yapanın "rakibe verdiği" fırsatlar (rakibin en iyi cevabına göre). */
function allowedNotes(input: CoachInput, fenAfter: string): CoachNote[] {
  const { move: m, replyPv } = input
  const me = m.color
  const them = other(me)
  const notes: CoachNote[] = []
  const line = playLine(fenAfter, replyPv, 12)
  const reply = line.moves[0]

  // mat: arka sıra mı, f7 mi, yoksa genel
  if (m.reason === 'allowsMate' || mateFor(m.scoreAfter, them) !== null) {
    const mate = m.mateIn ?? mateFor(m.scoreAfter, them) ?? undefined
    const last = line.chess.isCheckmate() ? line.moves.at(-1) : undefined
    const backRank = me === 'w' ? '1' : '8'
    const king = line.chess.board().flat().find((c) => c && c.type === 'k' && c.color === me)
    if (last && king && last.to[1] === backRank && king.square[1] === backRank && (last.piece === 'r' || last.piece === 'q')) {
      notes.push({ motif: 'backRank', square: last.to, move: last.san, mate })
      return notes
    }
    const weak = me === 'w' ? 'f2' : 'f7'
    if (last && last.to === weak) {
      notes.push({ motif: 'weakF7', square: weak, move: last.san, mate })
      return notes
    }
    if (reply) notes.push({ motif: 'allowsMate', move: reply.san, mate })
    return notes
  }
  if (!reply) return notes

  // f7 / f2 zayıflığı: rakip hemen f7'ye vuruyor
  const weak = me === 'w' ? 'f2' : 'f7'
  if (reply.to === weak && (reply.captured || reply.san.includes('+'))) {
    notes.push({ motif: 'weakF7', square: weak, move: reply.san, by: reply.piece as PieceType })
    return notes
  }

  const afterReply = new Chess(fenAfter)
  tryMove(afterReply, reply.lan ?? reply.from + reply.to + (reply.promotion ?? ''))

  // çatal
  const fork = forkTargets(afterReply, reply.to)
  if (fork.length >= 2 && line.moves.slice(1, 4).some((x) => x.color === them && x.captured)) {
    notes.push({ motif: 'allowsFork', square: reply.to, by: reply.piece as PieceType, targets: fork, move: reply.san })
    return notes
  }

  // açmaz / şiş
  const pin = linePin(afterReply, reply.to)
  if (pin && m.loss >= 10) {
    const front = afterReply.get(pin.front as Square)
    notes.push({
      motif: pin.kind === 'pin' ? 'allowsPin' : 'allowsSkewer',
      square: pin.front,
      piece: front?.type as PieceType,
      by: reply.piece as PieceType,
      targets: [pin.front, pin.back],
      move: reply.san
    })
    return notes
  }

  // korumasız taş: rakibin cevabı malzeme kazanan bir alma
  if (reply.captured && VALUE[reply.captured] >= 3) {
    const gain = captureGain(fenAfter, reply.lan ?? reply.from + reply.to)
    if (gain.gain >= 2) {
      const sq = reply.to
      const piece = reply.captured as PieceType
      if (sq === input.uci.slice(2, 4)) {
        notes.push({ motif: 'movedIntoAttack', square: sq, piece, move: reply.san })
        return notes
      }
      // hamleden önce bu taşı oynanan taş koruyordu ve artık korumuyor
      const before = new Chess(input.fenBefore)
      const from = input.uci.slice(0, 2) as Square
      const defended = before.attackers(sq as Square, me).includes(from)
      if (defended) {
        const mover = before.get(from)
        notes.push({ motif: 'removedDefender', square: sq, piece, by: mover?.type as PieceType, move: reply.san })
        return notes
      }
      notes.push({ motif: 'hangs', square: sq, piece, move: reply.san })
      return notes
    }
  }
  return notes
}

/** Kaçırılan fırsat (motorun en iyi hamlesine göre). */
function missedNotes(input: CoachInput): CoachNote[] {
  const { move: m, fenBefore } = input
  if (!m.best || m.best === input.uci) return []
  const mate = mateFor(m.bestScore, m.color)
  const chess = new Chess(fenBefore)
  const best = tryMove(chess, m.best)
  if (!best) return []
  if (mate !== null && m.reason === 'missedMate') return [{ motif: 'missedMate', move: best.san, mate }]
  const fork = forkTargets(chess, best.to)
  if (fork.length >= 2 && !best.captured) return [{ motif: 'missedFork', square: best.to, by: best.piece as PieceType, targets: fork, move: best.san }]
  const gain = captureGain(fenBefore, m.best)
  if (gain.gain >= 2 && gain.captured) return [{ motif: 'missedCapture', square: best.to, piece: gain.captured, move: best.san }]
  if (fork.length >= 2) return [{ motif: 'missedFork', square: best.to, by: best.piece as PieceType, targets: fork, move: best.san }]
  const pin = linePin(chess, best.to)
  if (pin) return [{ motif: 'missedPin', square: pin.front, piece: chess.get(pin.front as Square)?.type as PieceType, by: best.piece as PieceType, targets: [pin.front, pin.back], move: best.san }]
  if (best.promotion) return [{ motif: 'missedPromotion', square: best.to, move: best.san }]
  return []
}

/** Açılış ilkeleri: erken vezir, rok hakkını gereksiz yere kaybetmek. */
function openingNotes(input: CoachInput): CoachNote[] {
  const { move: m, fenBefore } = input
  const moveNo = Number(fenBefore.split(' ')[5]) || 1
  if (moveNo > 10) return []
  const chess = new Chess(fenBefore)
  const mv = tryMove(chess, input.uci)
  if (!mv) return []
  if (mv.piece === 'q' && !mv.captured && moveNo <= 6 && !mv.san.includes('#')) return [{ motif: 'earlyQueen', square: mv.to }]
  const rights = fenBefore.split(' ')[2]
  const mine = m.color === 'w' ? /[KQ]/ : /[kq]/
  const before = new Chess(fenBefore)
  if (mv.piece === 'k' && !mv.san.startsWith('O-O') && mine.test(rights) && !before.inCheck()) return [{ motif: 'lostCastling', square: mv.to }]
  return []
}

/** Hamle için en çok iki koç yorumu (önemliden önemsize). */
export function coachNotes(input: CoachInput): CoachNote[] {
  const { move: m } = input
  const after = new Chess(input.fenBefore)
  const played = tryMove(after, input.uci)
  if (!played) return []
  const fenAfter = after.fen()

  if (m.cls === 'best' || m.cls === 'great' || m.cls === 'brilliant' || m.cls === 'excellent') {
    const fork = forkTargets(after, played.to)
    if (fork.length >= 2) return [{ motif: 'playedFork', square: played.to, by: played.piece as PieceType, targets: fork, move: played.san }]
    const pin = linePin(after, played.to)
    if (pin && pin.kind === 'pin' && after.get(pin.back as Square)?.type === 'k') {
      return [{ motif: 'playedPin', square: pin.front, piece: after.get(pin.front as Square)?.type as PieceType, by: played.piece as PieceType, targets: [pin.front, pin.back], move: played.san }]
    }
    return []
  }
  if (!BAD_CLASSES.has(m.cls)) return []

  const out: CoachNote[] = []
  if (m.cls === 'miss' || m.reason === 'missedMate' || m.reason === 'missedWin') {
    out.push(...missedNotes(input))
    if (out.length === 0) out.push(...allowedNotes(input, fenAfter))
  } else {
    out.push(...allowedNotes(input, fenAfter))
    out.push(...missedNotes(input))
  }
  if (out.length < 2) out.push(...openingNotes(input))
  // aynı konuyu iki kez söyleme
  const seen = new Set<string>()
  return out
    .filter((n) => {
      const k = MOTIF_TOPIC[n.motif] ?? n.motif
      if (seen.has(k)) return false
      seen.add(k)
      return true
    })
    .slice(0, 2)
}

/** İncelemedeki her hamlenin FEN'i (hamleden önce). */
export function fensOf(review: GameReview, uciMoves: string[]): string[] {
  const chess = new Chess(review.startFen)
  const fens = [chess.fen()]
  for (const u of uciMoves) {
    if (!tryMove(chess, u)) break
    fens.push(chess.fen())
  }
  return fens
}

/** İncelenmiş bir oyunun bütün hamleleri için koç yorumları (ply → yorumlar). */
export function gameCoachNotes(review: GameReview, uciMoves: string[]): CoachNote[][] {
  const fens = fensOf(review, uciMoves)
  return review.moves.map((m, i) =>
    fens[i] ? coachNotes({ fenBefore: fens[i], uci: uciMoves[i], move: m, replyPv: review.moves[i + 1]?.bestPv ?? [] }) : []
  )
}

/** Oyuncunun (renk) hatalarından çıkan kalıplar — antrenman önerisinin girdisi. */
export function playerMotifs(review: GameReview, uciMoves: string[], color: 'w' | 'b'): CoachMotif[] {
  const all = gameCoachNotes(review, uciMoves)
  const out: CoachMotif[] = []
  review.moves.forEach((m, i) => {
    if (m.color !== color || !BAD_CLASSES.has(m.cls) || m.cls === 'inaccuracy') return
    for (const n of all[i]) if (MOTIF_TOPIC[n.motif]) out.push(n.motif)
  })
  return out
}

// ---------------------------------------------------------------------------
// Kişisel antrenman döngüsü

export interface CoachGame {
  id: number
  motifs: CoachMotif[]
}

export interface CoachThemeStat {
  theme: string
  attempts: number
  solved: number
}

export type CoachFocus =
  | {
      source: 'games'
      topic: CoachTopic
      /** Bu konunun hatası kaç oyunda görüldü */
      games: number
      /** Bakılan (incelenmiş) oyun sayısı */
      of: number
      /** Toplam kaç kez */
      count: number
      theme: string
      lesson: string
      /** Örnek oyun (incelemeye gitmek için) */
      gameId: number
    }
  | {
      source: 'puzzles'
      theme: string
      rate: number
      attempts: number
    }
  | { source: 'none'; reviewed: number }

const TOPIC_ORDER: CoachTopic[] = ['mate', 'backRank', 'f7', 'hanging', 'fork', 'pin', 'opening']

/**
 * Son incelenen oyunlardan (en yeni önce, en çok 5) en sık tekrarlanan hata konusunu bulur.
 * En az 2 oyunda görülen konu öne çıkar; yoksa bulmaca istatistiğindeki en zayıf tema; o da yoksa
 * "önce oyna ve incele".
 */
export function coachFocus(games: CoachGame[], themes: CoachThemeStat[] = []): CoachFocus {
  const recent = games.slice(0, 5)
  const tally = new Map<CoachTopic, { games: number; count: number; gameId: number }>()
  for (const g of recent) {
    const topics = new Set<CoachTopic>()
    for (const motif of g.motifs) {
      const t = MOTIF_TOPIC[motif]
      if (!t) continue
      const cur = tally.get(t) ?? { games: 0, count: 0, gameId: g.id }
      cur.count++
      if (!topics.has(t)) cur.games++
      topics.add(t)
      tally.set(t, cur)
    }
  }
  const ranked = [...tally.entries()]
    .filter(([, v]) => v.games >= 2 || (recent.length <= 2 && v.count >= 2))
    .sort((a, b) => b[1].games - a[1].games || b[1].count - a[1].count || TOPIC_ORDER.indexOf(a[0]) - TOPIC_ORDER.indexOf(b[0]))
  if (ranked.length > 0) {
    const [topic, v] = ranked[0]
    return { source: 'games', topic, games: v.games, of: recent.length, count: v.count, ...TOPIC_TRAINING[topic], gameId: v.gameId }
  }
  const weak = themes
    .filter((x) => x.attempts >= 5 && Object.values(TOPIC_TRAINING).some((tt) => tt.theme === x.theme))
    .map((x) => ({ theme: x.theme, rate: Math.round((x.solved / x.attempts) * 100), attempts: x.attempts }))
    .filter((x) => x.rate < 70)
    .sort((a, b) => a.rate - b.rate)[0]
  if (weak) return { source: 'puzzles', ...weak }
  return { source: 'none', reviewed: recent.length }
}
