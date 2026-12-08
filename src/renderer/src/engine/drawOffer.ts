import type { Phase } from './personalities'

/**
 * Botun beraberlik teklifine yanıtı. `evalCp` botun bakış açısından tam güçteki motor değerlendirmesidir.
 *
 *  1. Bot açıkça kaybediyorsa (≤ −150 cp): her zaman kabul.
 *  2. İlk 20 ply'da (10 hamle): kabul etmez — oyun henüz başlamadı.
 *  3. Oyun sonunda ve pozisyon eşitse (|değ| ≤ 50): kabul.
 *  4. Uzun bir oyunda (≥ 60 ply) pozisyon eşitse (|değ| ≤ 30): kabul.
 *  5. Diğer tüm durumlarda: ret (bot kazanmaya ya da oynamaya devam etmek ister).
 */
export function botAcceptsDraw(input: { evalCp: number; ply: number; phase: Phase }): boolean {
  const { evalCp, ply, phase } = input
  if (evalCp <= -150) return true
  if (ply < 20) return false
  if (phase === 'endgame' && Math.abs(evalCp) <= 50) return true
  if (ply >= 60 && Math.abs(evalCp) <= 30) return true
  return false
}

/** Aynı oyunda art arda teklif engeli: bir sonraki teklif için gereken ply sayısı. */
export const DRAW_OFFER_COOLDOWN_PLIES = 10
