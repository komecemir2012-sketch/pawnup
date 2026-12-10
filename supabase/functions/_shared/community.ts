/**
 * Çevrimiçi topluluk kuralları (Emir, 2026-12-10): hazır sohbet, oyuncu bildirimi, geri bildirim.
 * Saf TypeScript; hem Edge Function (Deno) hem uygulama ve testler (Vitest) kullanır. Tek kaynak.
 *
 * Hazır sohbet: serbest yazı yok. Sunucuda yalnızca mesajın kimliği saklanır (`games.chat`), her istemci
 * kimliği kendi dilinde gösterir. Böylece küfür/taciz yazılamaz ve moderasyon gerekmez.
 */
/** Taraf (liveGame.ts ile aynı; Deno ve Vite içe aktarma uzantıları farklı olduğu için burada tekrar) */
type Color = 'w' | 'b'

/** Hazır mesajlar (sıra = düğme sırası). Yeni kimlik eklemek eski istemcileri bozmaz: tanımadıkları gösterilmez. */
export const QUICK_CHAT = ['hello', 'gl', 'thanks', 'oops', 'nice', 'gg', 'wp', 'rematch', 'bye'] as const
export type QuickChatId = (typeof QUICK_CHAT)[number]
/** Oyun sürerken gösterilenler; oyun bitince `QUICK_CHAT_AFTER` */
export const QUICK_CHAT_DURING: readonly QuickChatId[] = ['hello', 'gl', 'nice', 'oops', 'thanks']
export const QUICK_CHAT_AFTER: readonly QuickChatId[] = ['gg', 'wp', 'thanks', 'rematch', 'bye']

export interface ChatEntry {
  /** gönderenin rengi */
  by: Color
  m: QuickChatId
  /** sunucu zamanı (ms) */
  at: number
}

/** Oyun başına en çok mesaj, aynı oyuncunun iki mesajı arasındaki en kısa süre, oyun bitince açık kalma süresi */
export const CHAT_MAX = 40
export const CHAT_MIN_GAP_MS = 2_500
export const CHAT_AFTER_END_MS = 3 * 60_000

export type ChatError = 'notPlayer' | 'badMessage' | 'chatClosed' | 'tooFast' | 'chatFull'

interface ChatGame {
  white_id: string | null
  black_id: string | null
  status: string
  ended_at: string | null
  /** sunucudan gelen ham değer (cleanChat ile okunur) */
  chat?: unknown
}

export const isQuickChatId = (v: unknown): v is QuickChatId => typeof v === 'string' && (QUICK_CHAT as readonly string[]).includes(v)

/** Mesajı oyuna ekler ya da neden eklenemediğini söyler. Sunucu tek yetkilidir; istemci aynı kuralla düğmeleri kapatır. */
export function appendChat(
  game: ChatGame,
  userId: string,
  msg: unknown,
  nowMs: number
): { ok: true; chat: ChatEntry[] } | { ok: false; error: ChatError } {
  const by: Color | null = game.white_id === userId ? 'w' : game.black_id === userId ? 'b' : null
  if (!by) return { ok: false, error: 'notPlayer' }
  if (!isQuickChatId(msg)) return { ok: false, error: 'badMessage' }
  if (!chatOpen(game, nowMs)) return { ok: false, error: 'chatClosed' }
  const chat = cleanChat(game.chat)
  if (chat.length >= CHAT_MAX) return { ok: false, error: 'chatFull' }
  const mine = chat.filter((c) => c.by === by)
  const last = mine[mine.length - 1]
  if (last && nowMs - last.at < CHAT_MIN_GAP_MS) return { ok: false, error: 'tooFast' }
  return { ok: true, chat: [...chat, { by, m: msg, at: nowMs }] }
}

/** Sohbet oyun sürerken ve bittikten sonra birkaç dakika açık (iki oyuncu da rakibi görmüşken). */
export function chatOpen(game: Pick<ChatGame, 'status' | 'ended_at' | 'white_id' | 'black_id'>, nowMs: number): boolean {
  if (!game.white_id || !game.black_id) return false
  if (game.status === 'active') return true
  if (game.status !== 'finished' && game.status !== 'aborted') return false
  const end = game.ended_at ? Date.parse(game.ended_at) : NaN
  return Number.isFinite(end) && nowMs - end < CHAT_AFTER_END_MS
}

/** Sunucudan gelen değeri güvenle okur: tanınmayan mesajlar ve bozuk kayıtlar atılır. */
export function cleanChat(raw: unknown): ChatEntry[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(
    (c): c is ChatEntry =>
      !!c && typeof c === 'object' && (c.by === 'w' || c.by === 'b') && isQuickChatId(c.m) && typeof c.at === 'number'
  )
}

// ---- oyuncu bildirimi -------------------------------------------------------------

export const REPORT_REASONS = ['cheat', 'abuse', 'stalling', 'other'] as const
export type ReportReason = (typeof REPORT_REASONS)[number]
export const REPORT_NOTE_MAX = 500

// ---- geri bildirim -----------------------------------------------------------------

export const FEEDBACK_KINDS = ['bug', 'idea', 'other'] as const
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number]
export const FEEDBACK_MIN = 10
export const FEEDBACK_MAX = 2000

export interface FeedbackInput {
  kind: FeedbackKind
  message: string
  /** isteğe bağlı: yanıt istiyorsa */
  contact?: string
}

export type FeedbackProblem = 'kind' | 'tooShort' | 'tooLong' | 'contact'

/** Formu gönderilmeden önce denetler (veritabanındaki CHECK kurallarıyla aynı). */
export function checkFeedback(input: FeedbackInput): FeedbackProblem | null {
  if (!(FEEDBACK_KINDS as readonly string[]).includes(input.kind)) return 'kind'
  const msg = input.message.trim()
  if (msg.length < FEEDBACK_MIN) return 'tooShort'
  if (msg.length > FEEDBACK_MAX) return 'tooLong'
  const c = (input.contact ?? '').trim()
  if (c && (c.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c))) return 'contact'
  return null
}
