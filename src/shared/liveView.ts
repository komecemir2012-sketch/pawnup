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

/** Sunucudan gelen oyun satırının karşılaştırılan alanları */
export interface GameVersion {
  id?: string
  /** 1.3.3: her güncellemede bir artan sürüm (migration 20261213000101); eski veritabanında yok */
  revision?: number | null
  ply: number
  status: string
}

const FINAL = new Set(['finished', 'aborted'])

/**
 * Gelen satır gösterilenden yeni mi? (1.3.3, "gecikmiş sunucu cevabı güncel durumun üzerine yazıyordu")
 * Aynı oyunun bilgisi üç yoldan gelir (HTTP cevabı, Realtime, yoklama) ve sıraları karışabilir. `revision` varsa o
 * karar verir (eşit = aynı durum, kabul); yoksa ply geri gidemez ve biten oyun yeniden "süren" olamaz.
 */
export function isNewer(prev: GameVersion | null | undefined, next: GameVersion): boolean {
  if (!prev || prev.id !== next.id) return true
  if (typeof prev.revision === 'number' && typeof next.revision === 'number') return next.revision >= prev.revision
  if (FINAL.has(prev.status) && !FINAL.has(next.status)) return false
  return next.ply >= prev.ply
}

/** `setState` için: yalnızca daha yeniyse değiştir */
export const keepNewer =
  <T extends GameVersion>(next: T) =>
  (prev: T | null): T =>
    isNewer(prev, next) ? next : (prev as T)
