/**
 * Aralıklı tekrar (spaced repetition) — SM-2 algoritması.
 *
 * Kaynak: P. Woźniak, "SuperMemo 2" (1987). Her kartın kolaylık katsayısı (ease, EF),
 * tekrar sayısı (reps) ve aralığı (gün) vardır. Cevap kalitesi 0-5:
 *   5 = kusursuz ve hızlı, 4 = doğru, 3 = zorlanarak doğru (ipucu), 0-2 = yanlış.
 *
 * Kurallar:
 *  - q ≥ 3: reps 1 → 1 gün, reps 2 → 6 gün, sonra aralık = önceki aralık × EF.
 *           EF' = EF + (0.1 − (5 − q) × (0.08 + (5 − q) × 0.02)), en az 1.3.
 *  - q < 3: kart baştan başlar (reps = 0), aralık 1 gün, lapses + 1, EF − 0.2 (en az 1.3).
 *    (Orijinal SM-2 yanlışta EF'yi değiştirmez; Anki gibi küçük bir ceza uygulamak sık
 *    unutulan kartların daha sık gelmesini sağlar.)
 *  - Yeni kart (ör. yanlış çözülen bulmaca) hemen "vadesi gelmiş" olarak kutuya girer.
 *  - Aralığı LEARNED_DAYS gün ve üstüne çıkan kart "öğrenildi" sayılır.
 */

export const DAY_MS = 24 * 60 * 60 * 1000
export const MIN_EASE = 1.3
export const START_EASE = 2.5
export const LEARNED_DAYS = 21

export interface SrsState {
  ease: number
  intervalDays: number
  reps: number
  lapses: number
  dueAt: number
  lastAt: number | null
}

export type Quality = 0 | 1 | 2 | 3 | 4 | 5

export function newCard(now: number): SrsState {
  return { ease: START_EASE, intervalDays: 0, reps: 0, lapses: 0, dueAt: now, lastAt: null }
}

export function review(card: SrsState, quality: Quality, now: number): SrsState {
  if (quality < 3) {
    return {
      ease: Math.max(MIN_EASE, round2(card.ease - 0.2)),
      intervalDays: 1,
      reps: 0,
      lapses: card.lapses + 1,
      dueAt: now + DAY_MS,
      lastAt: now
    }
  }
  const reps = card.reps + 1
  const ease = Math.max(MIN_EASE, round2(card.ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))))
  let intervalDays: number
  if (reps === 1) intervalDays = 1
  else if (reps === 2) intervalDays = 6
  else intervalDays = Math.round(Math.max(1, card.intervalDays) * ease)
  return { ease, intervalDays, reps, lapses: card.lapses, dueAt: now + intervalDays * DAY_MS, lastAt: now }
}

export const isDue = (card: SrsState, now: number): boolean => card.dueAt <= now
export const isLearned = (card: SrsState): boolean => card.intervalDays >= LEARNED_DAYS

/** Bulmaca sonucunu SM-2 kalitesine çevirir. */
export function puzzleQuality(success: boolean, hints: number, timeMs: number): Quality {
  if (!success) return 1
  if (hints > 0) return 3
  return timeMs <= 20_000 ? 5 : 4
}

function round2(x: number): number {
  return Math.round(x * 100) / 100
}
