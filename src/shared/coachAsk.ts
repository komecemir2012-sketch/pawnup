/**
 * "Koça sor": incelemedeki bir hamle için sade dille açıklama. Yapay zekâ ya da ağ yok; motorun en iyi hamlesi
 * ile oynanan hamle genel satranç ilkelerine (malzeme, gelişim, merkez, şah güvenliği, tehdit, savunma,
 * taş etkinliği) göre karşılaştırılır. Kalıp yorumları (çatal, açmaz …) `coach.ts`'ten gelir; bu dosya onların
 * üstüne "neden" katmanını ekler. Saf fonksiyonlar → Vitest.
 *
 * Çıktı metin değil, anahtar + parametre: ekran seçili dilde cümleye çevirir (`ask.*` i18n anahtarları).
 */
import { Chess, type Square } from 'chess.js'
import { coachNotes, type CoachInput, type CoachNote } from './coach'
import { BAD_CLASSES, materialBalance, maxSee, type MoveClass, type PieceType } from './review'

export type PrincipleKind =
  | 'mate' // mat ediyor
  | 'check' // şah çekiyor
  | 'capture' // taş alıyor (karşılıksız ya da kârlı)
  | 'promote' // terfi
  | 'castle' // rok yapıyor
  | 'develop' // açılışta taş geliştiriyor
  | 'center' // merkeze oynuyor
  | 'threat' // yeni bir tehdit kuruyor
  | 'defend' // saldırı altındaki taşı kurtarıyor
  | 'activity' // taşlara daha çok hareket alanı
  | 'material' // satırın sonunda malzeme kazancı
  | 'stopsMate' // rakibin tek hamlede mat tehdidini önlüyor
  // oynanan hamlenin kusurları
  | 'allowsMate' // rakibe tek hamlede mat bıraktı
  | 'ignoresThreat' // saldırı altındaki taşı bıraktı
  | 'losesMaterial' // satırın sonunda malzeme kaybı
  | 'weakensKing' // şahın önündeki piyonu oynattı
  | 'kingWalk' // açılışta şahı yürüttü (rok hakkı gitti)
  | 'undevelops' // gelişmiş taşı geri çekti / aynı taşı ikinci kez oynadı
  | 'passive' // taş etkinliği azaldı
  | 'quiet' // somut bir sebep bulunamadı: fark konumsal

export interface Principle {
  kind: PrincipleKind
  /** İlgili taş */
  piece?: PieceType | 'k'
  /** İlgili kare */
  square?: string
  /** Sayı (malzeme farkı, hareket farkı …) */
  n?: number
  /** İlgili hamle (SAN): rakibin mat hamlesi */
  move?: string
}

export interface CoachAnswer {
  cls: MoveClass
  /** Kazanma yüzdesi kaybı */
  loss: number
  played: string
  best: string | null
  /** Oynanan hamle en iyisi mi (ya da neredeyse en iyisi) */
  good: boolean
  /** En iyi hamlenin iyi yanları */
  bestPoints: Principle[]
  /** Oynanan hamlenin iyi (good=true) ya da kötü yanları */
  playedPoints: Principle[]
  /** Somut kalıplar (coach.ts) */
  motifs: CoachNote[]
  /** Oyunun evresine göre genel öğüt */
  tip: 'opening' | 'middlegame' | 'endgame'
}

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
const CENTER = new Set(['d4', 'e4', 'd5', 'e5'])
const EXT_CENTER = new Set(['c3', 'd3', 'e3', 'f3', 'c6', 'd6', 'e6', 'f6', 'c4', 'f4', 'c5', 'f5'])

const uciObj = (uci: string): { from: string; to: string; promotion?: string } => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })

function tryMove(chess: Chess, uci: string): ReturnType<Chess['move']> | null {
  try {
    return chess.move(uciObj(uci))
  } catch {
    return null
  }
}

/** Sıra karşı tarafa geçmiş gibi (boş hamle); şah çekilmiş pozisyonda geçersiz → null */
function flipped(fen: string): Chess | null {
  const p = fen.split(' ')
  p[1] = p[1] === 'w' ? 'b' : 'w'
  p[3] = '-'
  try {
    const c = new Chess(p.join(' '))
    return c.isCheck() ? null : c
  } catch {
    return null
  }
}

/** Sıradaki tarafın yasal hamle sayısı (taş etkinliğinin kaba ölçüsü) */
function mobility(fen: string, color: 'w' | 'b'): number {
  const c = new Chess(fen)
  if (c.turn() === color) return c.moves().length
  const f = flipped(fen)
  return f ? f.moves().length : 0
}

/** `color` için bekleyen tehdit: rakip sıradaymış gibi tek almayla kazanabileceği en fazla malzeme */
function threatAgainst(fen: string, color: 'w' | 'b'): { gain: number; piece: PieceType | null; square: string | null } {
  const c = new Chess(fen)
  const view = c.turn() === color ? flipped(fen) : c
  if (!view) return { gain: 0, piece: null, square: null }
  const best = maxSee(view)
  if (best.gain <= 0) return { gain: 0, piece: null, square: null }
  // tehdit altındaki kareyi bul (aynı kazancı veren ilk alma)
  let square: string | null = null
  for (const m of view.moves({ verbose: true })) {
    if (m.captured === best.piece) {
      square = m.to
      break
    }
  }
  return { ...best, square }
}

/** `color` aleyhine tek hamlede mat var mı (rakip sıradaymış gibi): mat hamlesinin SAN'ı ya da null */
function mateInOneAgainst(fen: string, color: 'w' | 'b'): string | null {
  const c = new Chess(fen)
  const view = c.turn() === color ? flipped(fen) : c
  if (!view) return null
  for (const m of view.moves({ verbose: true })) {
    view.move(m)
    const mate = view.isCheckmate()
    view.undo()
    if (mate) return m.san
  }
  return null
}

/** Satırı (en çok `max` yarım hamle) oynatıp malzeme dengesini `color` açısından döner */
function materialAfter(fen: string, line: string[], max: number, color: 'w' | 'b'): number {
  const c = new Chess(fen)
  for (const u of line.slice(0, max)) if (!tryMove(c, u)) break
  // satır bir almanın ortasında bitmesin: sıradaki tarafın kârlı tek alması da hesaba katılır
  const bal = materialBalance(c.fen())
  const hang = maxSee(c).gain
  const signed = c.turn() === 'w' ? bal + hang : bal - hang
  return color === 'w' ? signed : -signed
}

function kingFile(chess: Chess, color: 'w' | 'b'): string | null {
  for (const row of chess.board()) for (const cell of row) if (cell && cell.type === 'k' && cell.color === color) return cell.square[0]
  return null
}

/** Tek bir hamlenin ilkelere göre özellikleri (iyi ya da kötü) */
export function movePrinciples(fenBefore: string, uci: string, follow: string[] = []): Principle[] {
  const before = new Chess(fenBefore)
  const color = before.turn()
  const fullmove = Number(fenBefore.split(' ')[5] ?? '1')
  const chess = new Chess(fenBefore)
  const mv = tryMove(chess, uci)
  if (!mv) return []
  const fenAfter = chess.fen()
  const out: Principle[] = []
  const piece = mv.piece as PieceType | 'k'

  if (chess.isCheckmate()) return [{ kind: 'mate', piece, square: mv.to }]
  if (mv.promotion) out.push({ kind: 'promote', square: mv.to })
  if (mv.captured) {
    const view = new Chess(fenAfter)
    // karşılık alma yoksa ya da alınan taş alandan değerliyse kârlı alma
    const recapture = view.moves({ verbose: true }).some((m) => m.to === mv.to && m.captured)
    if (!recapture || VALUE[mv.captured] > VALUE[mv.piece]) out.push({ kind: 'capture', piece: mv.captured as PieceType, square: mv.to })
  }
  if (mv.san.includes('O-O')) out.push({ kind: 'castle' })
  else if (chess.isCheck()) out.push({ kind: 'check', piece, square: mv.to })

  const opening = fullmove <= 12
  const homeRank = color === 'w' ? '1' : '8'
  if (opening && (mv.piece === 'n' || mv.piece === 'b') && mv.from[1] === homeRank) out.push({ kind: 'develop', piece, square: mv.to })
  if (opening && (mv.piece === 'n' || mv.piece === 'b') && mv.to[1] === homeRank) out.push({ kind: 'undevelops', piece, square: mv.to })
  if (CENTER.has(mv.to) && (mv.piece === 'p' || opening)) out.push({ kind: 'center', piece, square: mv.to })
  else if (opening && mv.piece === 'p' && EXT_CENTER.has(mv.to) && 'cdef'.includes(mv.to[0])) out.push({ kind: 'center', piece, square: mv.to })

  // şah güvenliği
  if (mv.piece === 'k' && !mv.san.includes('O-O') && opening) {
    const r = before.getCastlingRights(color)
    if (r.k || r.q) out.push({ kind: 'kingWalk' })
  }
  // rok yapmış (hakkı kalmamış) şahın önündeki piyonu ilerletmek: şah açılır (a/h piyonu açılışta sayılmaz)
  const kf = kingFile(before, color)
  const rights = before.getCastlingRights(color)
  if (mv.piece === 'p' && kf && !mv.captured && !rights.k && !rights.q) {
    const shield = kf >= 'f' ? 'fgh' : kf <= 'c' ? 'abc' : ''
    const edge = mv.from[0] === 'h' || mv.from[0] === 'a'
    if (shield.includes(mv.from[0]) && !(opening && edge)) out.push({ kind: 'weakensKing', square: mv.to })
  }

  // tek hamlede mat tehdidi: bırakmak ya da önlemek
  const mateBefore = mateInOneAgainst(fenBefore, color)
  const mateAfter = mateInOneAgainst(fenAfter, color)
  if (mateAfter) out.push({ kind: 'allowsMate', move: mateAfter })
  else if (mateBefore) out.push({ kind: 'stopsMate', move: mateBefore })

  // tehdit ve savunma
  const threatBefore = threatAgainst(fenBefore, color)
  const threatAfter = threatAgainst(fenAfter, color)
  if (threatBefore.gain >= 2 && threatAfter.gain < threatBefore.gain && !mv.captured) {
    out.push({ kind: 'defend', piece: threatBefore.piece ?? undefined, square: threatBefore.square ?? undefined })
  } else if (threatBefore.gain >= 2 && threatAfter.gain >= threatBefore.gain && !(mv.captured && VALUE[mv.captured] >= threatBefore.gain)) {
    out.push({ kind: 'ignoresThreat', piece: threatBefore.piece ?? undefined, square: threatBefore.square ?? undefined })
  }
  if (!chess.isCheck()) {
    const mine = flipped(fenAfter)
    if (mine) {
      const t = maxSee(mine)
      if (t.gain >= 2 && !out.some((p) => p.kind === 'capture')) {
        let sq: string | undefined
        for (const m of mine.moves({ verbose: true })) if (m.captured === t.piece && m.from === mv.to) sq = m.to
        if (sq) out.push({ kind: 'threat', piece: t.piece ?? undefined, square: sq })
      }
    }
  }

  // malzeme, satırın sonunda
  if (follow.length > 0) {
    const bal = materialBalance(fenBefore)
    const now = color === 'w' ? bal : -bal
    const later = materialAfter(fenAfter, follow, 6, color)
    const d = later - now
    if (d >= 2) out.push({ kind: 'material', n: d })
    else if (d <= -2) out.push({ kind: 'losesMaterial', n: -d })
  }
  return out
}

const GOOD_CLASSES: ReadonlySet<MoveClass> = new Set(['brilliant', 'great', 'best', 'excellent', 'book'])
const BAD_KINDS: ReadonlySet<PrincipleKind> = new Set(['allowsMate', 'ignoresThreat', 'losesMaterial', 'weakensKing', 'kingWalk', 'undevelops', 'passive'])

/**
 * Koça sor: seçili hamlenin açıklaması. `input` coach.ts'in girdisiyle aynı (önceki FEN, inceleme kaydı, rakibin
 * en iyi cevabı). En iyi hamlenin ve oynanan hamlenin ilkeleri karşılaştırılır; ortak olanlar atılır.
 */
export function askCoach(input: CoachInput, phase: 'opening' | 'middlegame' | 'endgame' = 'middlegame'): CoachAnswer {
  const m = input.move
  const good = GOOD_CLASSES.has(m.cls) || m.best === input.uci || (!BAD_CLASSES.has(m.cls) && m.loss < 5)
  const color = new Chess(input.fenBefore).turn()
  const played = movePrinciples(input.fenBefore, input.uci, input.replyPv)
  const best = m.best && m.best !== input.uci ? movePrinciples(input.fenBefore, m.best, m.bestPv.slice(1)) : []
  const motifs = coachNotes(input)

  const has = (list: Principle[], k: PrincipleKind): boolean => list.some((p) => p.kind === k)
  let bestPoints = best.filter((p) => !BAD_KINDS.has(p.kind) && !has(played, p.kind))
  let playedPoints = good ? played.filter((p) => !BAD_KINDS.has(p.kind)) : played.filter((p) => BAD_KINDS.has(p.kind) && !has(best, p.kind))

  // taş etkinliği: en iyi hamleden sonra belirgin biçimde daha çok hareket alanı
  if (!good && m.best && m.best !== input.uci) {
    const after = (u: string): number => {
      const c = new Chess(input.fenBefore)
      return tryMove(c, u) ? mobility(c.fen(), color) : 0
    }
    const diff = after(m.best) - after(input.uci)
    if (diff >= 6 && bestPoints.length < 3) bestPoints.push({ kind: 'activity', n: diff })
    if (diff >= 6 && playedPoints.length === 0) playedPoints.push({ kind: 'passive', n: diff })
  }
  // somut bir neden yoksa (ve koç kalıbı da yoksa) "konumsal"
  if (!good && bestPoints.length === 0 && playedPoints.length === 0 && motifs.length === 0) playedPoints = [{ kind: 'quiet' }]
  // en fazla üçer madde; mat/alma/tehdit önce
  const ORDER: PrincipleKind[] = ['mate', 'stopsMate', 'promote', 'capture', 'material', 'defend', 'threat', 'check', 'castle', 'develop', 'center', 'activity']
  const rank = (p: Principle): number => {
    const i = ORDER.indexOf(p.kind)
    return i < 0 ? ORDER.length : i
  }
  bestPoints = bestPoints.sort((a, b) => rank(a) - rank(b)).slice(0, 3)
  const BAD_ORDER: PrincipleKind[] = ['allowsMate', 'losesMaterial', 'ignoresThreat', 'kingWalk', 'weakensKing', 'undevelops', 'passive', 'quiet']
  if (!good) playedPoints.sort((a, b) => BAD_ORDER.indexOf(a.kind) - BAD_ORDER.indexOf(b.kind))
  playedPoints = playedPoints.slice(0, 3)
  return { cls: m.cls, loss: Math.round(m.loss), played: m.san, best: m.bestSan, good, bestPoints, playedPoints, motifs, tip: phase }
}

/** Kare adı geçerli mi (UI'da kare vurgusu için) */
export const isSquare = (s: string | undefined): s is Square => !!s && /^[a-h][1-8]$/.test(s)
