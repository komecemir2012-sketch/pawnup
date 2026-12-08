import type { Chess } from 'chess.js'

export function pgnDate(d = new Date()): string {
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())}`
}

/** chess.js örneğine başlıkları yazar ve PGN metnini döndürür (FEN/SetUp başlıklarını chess.js ekler). */
export function buildPgn(chess: Chess, headers: Record<string, string | number | null | undefined>): string {
  for (const [k, v] of Object.entries(headers)) {
    if (v === null || v === undefined || v === '') continue
    chess.setHeader(k, String(v))
  }
  return chess.pgn({ maxWidth: 80 })
}

/** Dosya adı için güvenli kısa ad: "2026-12-08_Oyuncu_vs_Bot-1200.pgn" */
export function pgnFileName(white: string, black: string, d = new Date()): string {
  const clean = (s: string): string => s.replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/-+/g, '-').slice(0, 30)
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  return `${date}_${clean(white)}_vs_${clean(black)}.pgn`
}
