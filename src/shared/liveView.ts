/**
 * Canlı oyun ekranının gösterdiği hamle listesi (saf; `tests/liveView.test.ts`).
 *
 * Hata (2026-12-11, "oyunun ortasında oyun gidiyor"): hamle yapınca tahtada hemen "bekleyen" hamle gösterilir.
 * Sunucunun onayı Realtime'dan, HTTP cevabından önce gelirse liste bir an [..., hamle, hamle] olur; chess.js aynı
 * hamleyi ikinci kez oynatırken istisna atar ve bütün ekran çöker (boş sayfa, oyun "gider"). Bekleyen hamle artık
 * yapıldığı `ply` ile tutulur ve sunucu o ply'ı geçince yok sayılır; ayrıca yeniden oynatma hiçbir zaman istisna atmaz.
 */
import type { Chess } from 'chess.js'
import { replay } from './liveGame'

/** Tahtada gösterilen ama sunucu henüz onaylamamış kendi hamlemiz */
export interface PendingMove {
  uci: string
  /** hamle yapılırken oyunun `ply` değeri */
  ply: number
}

/** Bekleyen hamle hâlâ geçerli mi (sunucu henüz o noktayı geçmediyse) */
export function pendingApplies(game: { ply: number; status: string }, pending: PendingMove | null): pending is PendingMove {
  return !!pending && game.status === 'active' && pending.ply === game.ply
}

/** Gösterilecek hamleler: sunucunun hamleleri + (hâlâ geçerliyse) bekleyen hamle */
export function viewMoves(game: { moves: readonly string[]; ply: number; status: string }, pending: PendingMove | null): string[] {
  return pendingApplies(game, pending) ? [...game.moves, pending.uci] : [...game.moves]
}

/** `replay` gibi, ama yasadışı bir hamlede istisna atmak yerine orada durur. */
export function safeReplay(moves: readonly string[]): Chess {
  try {
    return replay(moves)
  } catch {
    // hangi hamlede bozulduğunu bul, ondan öncesini göster
    for (let n = moves.length - 1; n >= 0; n--) {
      try {
        return replay(moves.slice(0, n))
      } catch {
        /* bir öncekini dene */
      }
    }
    return replay([])
  }
}
