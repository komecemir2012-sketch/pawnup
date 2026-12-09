/**
 * "Tehdit nerede?" yardımı: sıra rakibe geçmiş gibi (boş hamle) pozisyon kurulur; motorun bu
 * pozisyondaki en iyi hamlesi rakibin tehdididir. Saf fonksiyonlar, chess.js ile.
 */
import { Chess } from 'chess.js'

export const HINT_LIMIT = 3

/** Sırayı karşı tarafa veren FEN (geçerken alma hakkı silinir). Şah çekiliyorsa ya da kurulamazsa null. */
export function nullMoveFen(fen: string): string | null {
  const c = new Chess(fen)
  if (c.inCheck()) return null
  const parts = fen.trim().split(/\s+/)
  if (parts.length < 4) return null
  parts[1] = parts[1] === 'w' ? 'b' : 'w'
  parts[3] = '-'
  const next = parts.join(' ')
  try {
    const n = new Chess(next)
    // sıra kendisine geçen taraf rakip şahı hemen alabiliyorsa (imkânsız konum) kullanma
    return n.fen() ? next : null
  } catch {
    return null
  }
}

export interface Threat {
  from: string
  to: string
  san: string
  kind: 'mate' | 'check' | 'capture'
}

/** Boş hamle pozisyonundaki hamle gerçek bir tehdit mi (mat, şah ya da taş alma)? Değilse null. */
export function describeThreat(nullFen: string, uci: string): Threat | null {
  const c = new Chess(nullFen)
  let m
  try {
    m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
  } catch {
    return null
  }
  const kind = c.isCheckmate() ? 'mate' : c.inCheck() ? 'check' : m.captured ? 'capture' : null
  return kind ? { from: m.from, to: m.to, san: m.san, kind } : null
}
