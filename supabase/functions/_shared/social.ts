/**
 * Rövanş ve meydan okuma kuralları (saf TypeScript). Edge Function (`live-game`) ve uygulama testleri kullanır.
 * Rövanş: biten oyunda bir oyuncu ister (`rematch_offer` = rengi); diğeri de isterse renkler değişmiş yeni
 * oyun açılır ve eski oyunun `rematch_id` alanı ona bağlanır. Reddedilirse `rematch_offer = 'no'`.
 */
// Bağımsız dosya (Deno ve Vite içe aktarma uzantıları farklı): renk yardımcısı burada da var
export type Color = 'w' | 'b'
const colorOf = (row: { white_id: string | null; black_id: string | null }, userId: string): Color | null =>
  row.white_id === userId ? 'w' : row.black_id === userId ? 'b' : null

export type RematchOffer = Color | 'no' | null

export interface RematchRow {
  id: string
  white_id: string | null
  black_id: string | null
  status: string
  rematch_offer: RematchOffer
  rematch_id: string | null
  ended_at: string | null
}

/** Rövanş en çok bu kadar süre sonra istenebilir (oyuncular ekrandan ayrılmış olur) */
export const REMATCH_WINDOW_MS = 10 * 60_000

export type RematchStep =
  /** Rövanş zaten açılmış: o oyuna git */
  | { kind: 'existing'; gameId: string }
  /** İstek kaydedilir (yazımda `rematch_offer` eski değeriyle koşullanmalı) */
  | { kind: 'offer'; offer: Color }
  /** Rakip de istemişti: yeni oyun açılır; ilk taraf eski siyahtır */
  | { kind: 'create'; white_id: string; black_id: string }
  | { kind: 'error'; error: 'notPlayer' | 'notFinished' | 'tooLate' | 'declined' | 'noOpponent' }

export function rematchStep(row: RematchRow, userId: string, nowMs: number): RematchStep {
  const me = colorOf(row, userId)
  if (!me) return { kind: 'error', error: 'notPlayer' }
  if (row.status !== 'finished') return { kind: 'error', error: 'notFinished' }
  if (row.rematch_id) return { kind: 'existing', gameId: row.rematch_id }
  if (!row.white_id || !row.black_id) return { kind: 'error', error: 'noOpponent' }
  if (row.ended_at && nowMs - Date.parse(row.ended_at) > REMATCH_WINDOW_MS) return { kind: 'error', error: 'tooLate' }
  if (row.rematch_offer === 'no') return { kind: 'error', error: 'declined' }
  const opp: Color = me === 'w' ? 'b' : 'w'
  if (row.rematch_offer === opp) return { kind: 'create', white_id: row.black_id, black_id: row.white_id }
  return { kind: 'offer', offer: me }
}

/** Rakibin rövanş isteğini reddetmek: yalnızca rakip istemişse */
export function canDeclineRematch(row: RematchRow, userId: string): boolean {
  const me = colorOf(row, userId)
  if (!me || row.status !== 'finished' || row.rematch_id) return false
  return row.rematch_offer === (me === 'w' ? 'b' : 'w')
}

/** Meydan okumaya cevap: yalnızca meydan okunan kişi, oyun hâlâ bekliyorsa */
export function canAnswerChallenge(row: { status: string; challenged_id: string | null }, userId: string): boolean {
  return row.status === 'waiting' && row.challenged_id === userId
}

/** Paylaşılabilir oyun bağlantısı (web sürümü; giriş yapmadan da izlenir) */
export const GAME_LINK_BASE = 'https://pawnup.net/play/#/online/game/'
export const gameLink = (gameId: string): string => GAME_LINK_BASE + encodeURIComponent(gameId)
