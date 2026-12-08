/**
 * Motor değerlendirmesi yardımcıları.
 *
 * Kazanma olasılığı (win%) dönüşümü Lichess'in açık kaynak formülüdür:
 *   win% = 50 + 50 · (2 / (1 + e^(−0.00368208 · cp)) − 1)
 * cp: beyazın bakış açısından santipiyon. Mat skorları ±10000'e yakın cp'ye çevrilir.
 * Bu fonksiyon değerlendirme çubuğunda ve (Aşama 3'te) hamle sınıflandırmasında kullanılır.
 */

export interface EngineScore {
  /** 'cp' = santipiyon, 'mate' = mat'a kalan hamle (pozitif: değerlendiren taraf mat ediyor) */
  type: 'cp' | 'mate'
  value: number
}

export const MATE_CP = 10000

/** Mat skorunu sıralanabilir bir santipiyon değerine çevirir (yakın mat daha büyük). */
export function scoreToCp(score: EngineScore): number {
  if (score.type === 'cp') return score.value
  if (score.value === 0) return -MATE_CP // mat olmuş (sıradaki taraf kaybetti)
  return score.value > 0 ? MATE_CP - score.value : -MATE_CP - score.value
}

export function winPercentFromCp(cp: number): number {
  const clamped = Math.max(-1000, Math.min(1000, cp))
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1)
}

export function winPercent(score: EngineScore): number {
  if (score.type === 'mate') return score.value > 0 ? 100 : 0
  if (Math.abs(score.value) >= MATE_CP) return score.value > 0 ? 100 : 0
  return winPercentFromCp(score.value)
}

/** Sıradaki tarafın bakış açısındaki skoru beyazın bakış açısına çevirir. */
export function toWhitePov(score: EngineScore, sideToMove: 'w' | 'b'): EngineScore {
  return sideToMove === 'w' ? score : { type: score.type, value: -score.value }
}

/** "+1.25", "−0.40", "M3", "−M2" biçiminde kısa gösterim (beyaz bakış açısı). */
export function formatScore(score: EngineScore): string {
  if (score.type === 'mate') {
    if (score.value === 0) return '#'
    return score.value > 0 ? `M${score.value}` : `-M${Math.abs(score.value)}`
  }
  if (Math.abs(score.value) >= MATE_CP) return score.value > 0 ? '#' : '-#'
  const pawns = score.value / 100
  const s = Math.abs(pawns).toFixed(Math.abs(pawns) >= 10 ? 0 : 1)
  if (pawns > 0) return `+${s}`
  if (pawns < 0) return `-${s}`
  return '0.0'
}
