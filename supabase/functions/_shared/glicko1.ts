/**
 * Glicko (Glicko-1) puanlama — chess.com'un çevrimiçi puanları bu sistemle hesaplanır (Emir, 2026-12-09:
 * "elo sistemi chess.com ile aynı olsun"). Mark Glickman, "The Glicko system" (1995).
 *
 * Her oyun ayrı bir derecelendirme dönemi sayılır (puan oyun biter bitmez değişir):
 *  1. Oyunlar arası geçen süre kadar belirsizlik artar: RD = min(√(RD² + c²·t), 350), t = gün
 *  2. q = ln10 / 400,  g(RD) = 1 / √(1 + 3q²RD² / π²),  E = 1 / (1 + 10^(−g(RDj)(r − rj) / 400))
 *  3. d² = [q² g(RDj)² E (1 − E)]⁻¹
 *  4. r' = r + q / (1/RD² + 1/d²) · g(RDj)(s − E),  RD' = √(1 / (1/RD² + 1/d²))
 */

export interface GlickoRating {
  rating: number
  rd: number
}

export const GLICKO = {
  /** Yeni (hiç oynamamış) bir kategorinin belirsizliği */
  maxRd: 350,
  /** Çok oynayan birinin puanı yine de oynayabilsin diye RD alt sınırı */
  minRd: 45,
  /** Gün başına belirsizlik artışı: ~1 yıl oynamayan RD 50'den 350'ye döner */
  c: 18,
  minRating: 100
} as const

const Q = Math.LN10 / 400
const g = (rd: number): number => 1 / Math.sqrt(1 + (3 * Q * Q * rd * rd) / (Math.PI * Math.PI))
const expected = (r: number, rj: number, rdj: number): number => 1 / (1 + Math.pow(10, (-g(rdj) * (r - rj)) / 400))

/** Son oyundan bu yana geçen güne göre RD'yi büyütür (adım 1). */
export function ageRd(rd: number, days: number): number {
  if (!(days > 0)) return Math.min(rd, GLICKO.maxRd)
  return Math.min(Math.sqrt(rd * rd + GLICKO.c * GLICKO.c * days), GLICKO.maxRd)
}

/** Tek rakibe karşı tek oyun. score: 1 galibiyet, 0.5 beraberlik, 0 mağlubiyet. */
export function rateSingle(me: GlickoRating, opp: GlickoRating, score: number): GlickoRating {
  const E = expected(me.rating, opp.rating, opp.rd)
  const gj = g(opp.rd)
  const d2 = 1 / (Q * Q * gj * gj * E * (1 - E))
  const denom = 1 / (me.rd * me.rd) + 1 / d2
  const rating = Math.max(GLICKO.minRating, me.rating + (Q / denom) * gj * (score - E))
  const rd = Math.min(GLICKO.maxRd, Math.max(GLICKO.minRd, Math.sqrt(1 / denom)))
  return { rating, rd }
}

/** Biten oyun için iki tarafın yeni puanı ve farkları (RD'ler önceden `ageRd` ile yaşlandırılmış olmalı). */
export function rateGame(
  white: GlickoRating,
  black: GlickoRating,
  result: '1-0' | '0-1' | '1/2-1/2'
): { white: GlickoRating; black: GlickoRating; whiteDelta: number; blackDelta: number } {
  const ws = result === '1-0' ? 1 : result === '0-1' ? 0 : 0.5
  const w = rateSingle(white, black, ws)
  const b = rateSingle(black, white, 1 - ws)
  return { white: w, black: b, whiteDelta: w.rating - white.rating, blackDelta: b.rating - black.rating }
}

/** chess.com'daki gibi kayıtta seçilen seviyeye göre başlangıç puanı */
export const START_LEVELS = [
  { id: 'new', rating: 400 },
  { id: 'beginner', rating: 800 },
  { id: 'intermediate', rating: 1200 },
  { id: 'advanced', rating: 1600 }
] as const
export type StartLevel = (typeof START_LEVELS)[number]['id']
export const DEFAULT_START = 800

/** Süre türleri hızdan yavaşa; yeni bir türün ilk puanı en yakın oynanmış türden alınır (chess.com kuralı) */
export const CATEGORY_ORDER = ['bullet', 'blitz', 'rapid'] as const
export type Category = (typeof CATEGORY_ORDER)[number]

/**
 * Bu türde hiç oyun yoksa başlangıç puanı: en yakın (eşitse daha hızlı olan değil, daha yavaş olan önce —
 * chess.com örneği "Rapid önce Blitz'ten, sonra Bullet'tan") oynanmış türün puanı; hiç yoksa kayıttaki seviye.
 */
export function seedRating(
  category: Category,
  all: Partial<Record<Category, { rating: number; games: number }>>,
  start: number
): number {
  const i = CATEGORY_ORDER.indexOf(category)
  for (let dist = 1; dist < CATEGORY_ORDER.length; dist++) {
    for (const j of [i + dist, i - dist]) {
      const c = CATEGORY_ORDER[j]
      const r = c ? all[c] : undefined
      if (r && r.games > 0) return r.rating
    }
  }
  return start
}
