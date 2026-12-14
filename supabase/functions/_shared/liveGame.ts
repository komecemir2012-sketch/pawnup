/**
 * Canlı oyunun kuralları: hamle doğrulama, satranç saati, oyun sonu. Saf TypeScript; hem Edge Function
 * (Deno, `chess.js` deno.json ile npm'den) hem uygulama testleri (Vitest) bunu kullanır.
 * Sunucu tek yetkilidir: istemci yalnızca "şu hamleyi yapmak istiyorum" der.
 */
import { Chess } from 'chess.js'

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

export type Color = 'w' | 'b'
export type GameStatus = 'waiting' | 'active' | 'finished' | 'aborted'
export type GameResultStr = '1-0' | '0-1' | '1/2-1/2'
export type Termination =
  | 'mate'
  | 'resign'
  | 'timeout'
  | 'stalemate'
  | 'insufficient'
  | 'repetition'
  | 'fiftyMoves'
  | 'agreement'
  | 'timeoutVsInsufficient'
  | 'abort'
  | 'cancel'
  /** arkadaş meydan okumayı reddetti */
  | 'declined'
  /** sırası gelen oyuncu oyunu bıraktı (sayfayı kapattı, bağlantısı koptu) */
  | 'abandon'

/** `games` tablosunun bu mantığın kullandığı sütunları */
export interface GameRow {
  id: string
  /** Her veritabanı güncellemesinde artar. Eski sunucularda gelmeyebilir. */
  revision?: number
  white_id: string | null
  black_id: string | null
  status: GameStatus
  initial_ms: number
  increment_ms: number
  fen: string
  moves: string[]
  ply: number
  white_ms: number
  black_ms: number
  /** saat bu andan itibaren sıradaki taraf için işler (ISO) */
  last_move_at: string | null
  draw_offer: Color | null
  result: GameResultStr | null
  termination: Termination | null
  ended_at: string | null
  /**
   * Oyuncunun en son "buradayım" dediği an (ISO; hamle ya da 20 sn'de bir `ping`). Migration 6'dan önce yoktur
   * (`undefined`): o zaman terk kuralları devre dışı kalır, yalnızca süre/başlamama kuralları çalışır.
   */
  white_seen_at?: string | null
  black_seen_at?: string | null
}

/** HTTP yanıtları, anlık bildirimler ve yoklama sonuçları farklı sıralarda gelebilir. */
export function latestGame<T extends Pick<GameRow, 'id' | 'status' | 'ply' | 'revision'>>(previous: T | null, next: T): T {
  if (!previous) return next
  if (previous.id !== next.id || previous.ply > next.ply) return previous
  if (previous.revision !== undefined && (next.revision === undefined || next.revision < previous.revision)) return previous
  if (previous.status !== 'waiting' && next.status === 'waiting') return previous
  if ((previous.status === 'finished' || previous.status === 'aborted') && previous.status !== next.status) return previous
  return next
}

export type GameAction =
  | { type: 'move'; uci: string; ply: number }
  | { type: 'resign' }
  | { type: 'offerDraw' }
  | { type: 'acceptDraw' }
  | { type: 'declineDraw' }
  | { type: 'claimTimeout' }
  | { type: 'abort' }
  /** rakip (sırası onda) uzun süredir yok: galibiyeti al */
  | { type: 'claimAbandon' }

export type ActionError =
  | 'notPlayer'
  | 'notActive'
  | 'notYourTurn'
  | 'stale'
  | 'illegal'
  | 'noOffer'
  | 'notFlagged'
  | 'tooLate'
  | 'badAction'
  | 'notAbandoned'

export type GamePatch = Partial<
  Pick<
    GameRow,
    | 'status'
    | 'fen'
    | 'moves'
    | 'ply'
    | 'white_ms'
    | 'black_ms'
    | 'last_move_at'
    | 'draw_offer'
    | 'result'
    | 'termination'
    | 'ended_at'
    | 'white_seen_at'
    | 'black_seen_at'
  >
>

export type ActionResult = { ok: true; patch: GamePatch } | { ok: false; error: ActionError }

const UCI_RE = /^[a-h][1-8][a-h][1-8][qrbn]?$/

/** Süre kontrolüne göre puan kategorisi (tahmini süre = başlangıç + 40 × artış). */
/**
 * Süre türü chess.com'daki gibi: tahmini süre = başlangıç + 40 × artış;
 * 3 dakikanın altı Bullet, 10 dakikanın altı Blitz, gerisi Rapid.
 */
export function categoryOf(initialMs: number, incrementMs: number): 'bullet' | 'blitz' | 'rapid' {
  const est = initialMs / 1000 + (40 * incrementMs) / 1000
  if (est < 180) return 'bullet'
  if (est < 600) return 'blitz'
  return 'rapid'
}

/** Çevrimiçi oyunda seçilebilen süre kontrolleri (chess.com'daki gibi Bullet / Blitz / Rapid). */
export const LIVE_TIME_CONTROLS: readonly { id: string; initialMs: number; incrementMs: number }[] = [
  { id: '1+0', initialMs: 60_000, incrementMs: 0 },
  { id: '2+1', initialMs: 120_000, incrementMs: 1_000 },
  { id: '3+0', initialMs: 180_000, incrementMs: 0 },
  { id: '3+2', initialMs: 180_000, incrementMs: 2_000 },
  { id: '5+0', initialMs: 300_000, incrementMs: 0 },
  { id: '5+3', initialMs: 300_000, incrementMs: 3_000 },
  { id: '10+0', initialMs: 600_000, incrementMs: 0 },
  { id: '10+5', initialMs: 600_000, incrementMs: 5_000 },
  { id: '15+10', initialMs: 900_000, incrementMs: 10_000 },
  { id: '30+0', initialMs: 1_800_000, incrementMs: 0 }
]

export function colorOf(row: Pick<GameRow, 'white_id' | 'black_id'>, userId: string): Color | null {
  if (row.white_id === userId) return 'w'
  if (row.black_id === userId) return 'b'
  return null
}

const other = (c: Color): Color => (c === 'w' ? 'b' : 'w')
const winFor = (c: Color): GameResultStr => (c === 'w' ? '1-0' : '0-1')

/** Hamle listesini baştan oynatır (üçlü tekrar için geçmiş gerekir). */
export function replay(moves: readonly string[], startFen: string = START_FEN): Chess {
  const chess = new Chess(startFen)
  for (const m of moves) chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] })
  return chess
}

/** Bu renk tek başına mat edebilir mi? (yalnız şah ya da şah + tek fil/at → hayır) */
export function canMate(chess: Chess, color: Color): boolean {
  const pieces = chess
    .board()
    .flat()
    .filter((p): p is NonNullable<typeof p> => !!p && p.color === color && p.type !== 'k')
  if (pieces.length === 0) return false
  if (pieces.length === 1 && (pieces[0].type === 'b' || pieces[0].type === 'n')) return false
  return true
}

/** Sıradaki tarafın şu anda kalan süresi (ms). Saat yalnızca oyun aktifken işler. */
export function remainingMs(row: GameRow, color: Color, turn: Color, nowMs: number): number {
  const stored = color === 'w' ? row.white_ms : row.black_ms
  if (row.status !== 'active' || color !== turn || !row.last_move_at) return stored
  return stored - Math.max(0, nowMs - Date.parse(row.last_move_at))
}

function finish(result: GameResultStr, termination: Termination, nowIso: string, extra: GamePatch = {}): GamePatch {
  return { ...extra, status: 'finished', result, termination, draw_offer: null, ended_at: nowIso }
}

/** Süresi biten taraf kaybeder; rakibi mat edemiyorsa berabere. */
function timeoutPatch(chess: Chess, flagged: Color, nowIso: string): GamePatch {
  const clock = flagged === 'w' ? { white_ms: 0 } : { black_ms: 0 }
  return canMate(chess, other(flagged))
    ? finish(winFor(other(flagged)), 'timeout', nowIso, clock)
    : finish('1/2-1/2', 'timeoutVsInsufficient', nowIso, clock)
}

/**
 * Bir oyuncunun eylemini uygular ve veritabanına yazılacak değişikliği döner.
 * Yazarken `ply` ile koşullu güncelleme yapılmalı (aynı anda iki istek gelirse biri `stale` olur).
 */
export function applyAction(row: GameRow, action: GameAction, userId: string, nowMs: number): ActionResult {
  const me = colorOf(row, userId)
  if (!me) return { ok: false, error: 'notPlayer' }
  if (row.status !== 'active') return { ok: false, error: 'notActive' }
  const nowIso = new Date(nowMs).toISOString()
  // İlk hamledeki aynı 60 saniyelik sınır hem cron hem açık istemci için puansızdır.
  if (row.ply < 2 && row.last_move_at && nowMs - Date.parse(row.last_move_at) >= NO_START_MS) {
    return { ok: true, patch: { status: 'aborted', termination: 'abort', draw_offer: null, ended_at: nowIso } }
  }
  const chess = replay(row.moves)
  const turn = chess.turn() as Color

  switch (action.type) {
    case 'move': {
      if (action.ply !== row.ply) return { ok: false, error: 'stale' }
      if (turn !== me) return { ok: false, error: 'notYourTurn' }
      if (typeof action.uci !== 'string' || !UCI_RE.test(action.uci)) return { ok: false, error: 'illegal' }
      const left = remainingMs(row, me, turn, nowMs)
      if (left <= 0) return { ok: true, patch: timeoutPatch(chess, me, nowIso) }
      try {
        chess.move({ from: action.uci.slice(0, 2), to: action.uci.slice(2, 4), promotion: action.uci[4] })
      } catch {
        return { ok: false, error: 'illegal' }
      }
      const clock = me === 'w' ? { white_ms: left + row.increment_ms } : { black_ms: left + row.increment_ms }
      const patch: GamePatch = {
        ...clock,
        fen: chess.fen(),
        moves: [...row.moves, action.uci],
        ply: row.ply + 1,
        last_move_at: nowIso,
        draw_offer: null
      }
      if (chess.isCheckmate()) return { ok: true, patch: finish(winFor(me), 'mate', nowIso, patch) }
      if (chess.isStalemate()) return { ok: true, patch: finish('1/2-1/2', 'stalemate', nowIso, patch) }
      if (chess.isInsufficientMaterial()) return { ok: true, patch: finish('1/2-1/2', 'insufficient', nowIso, patch) }
      if (chess.isThreefoldRepetition()) return { ok: true, patch: finish('1/2-1/2', 'repetition', nowIso, patch) }
      if (chess.isDrawByFiftyMoves()) return { ok: true, patch: finish('1/2-1/2', 'fiftyMoves', nowIso, patch) }
      return { ok: true, patch }
    }
    case 'resign':
      return { ok: true, patch: finish(winFor(other(me)), 'resign', nowIso, stopClock(row, turn, nowMs)) }
    case 'offerDraw':
      if (row.draw_offer === other(me)) return applyAction(row, { type: 'acceptDraw' }, userId, nowMs)
      return { ok: true, patch: { draw_offer: me } }
    case 'acceptDraw':
      if (row.draw_offer !== other(me)) return { ok: false, error: 'noOffer' }
      return { ok: true, patch: finish('1/2-1/2', 'agreement', nowIso, stopClock(row, turn, nowMs)) }
    case 'declineDraw':
      if (row.draw_offer !== other(me)) return { ok: false, error: 'noOffer' }
      return { ok: true, patch: { draw_offer: null } }
    case 'claimTimeout':
      if (remainingMs(row, turn, turn, nowMs) > 0) return { ok: false, error: 'notFlagged' }
      return { ok: true, patch: timeoutPatch(chess, turn, nowIso) }
    case 'abort':
      if (row.ply >= 2) return { ok: false, error: 'tooLate' }
      return { ok: true, patch: { status: 'aborted', termination: 'abort', draw_offer: null, ended_at: nowIso } }
    case 'claimAbandon':
      if (turn === me || !opponentGone(row, nowMs)) return { ok: false, error: 'notAbandoned' }
      return { ok: true, patch: abandonPatch(chess, turn, nowIso, stopClock(row, turn, nowMs)) }
    default:
      return { ok: false, error: 'badAction' }
  }
}

// ---- terk / süre / başlamayan oyun (2026-12-11: sayfayı kapatan oyuncunun oyunu hiç bitmiyordu) ----

/** İlk iki yarım hamle bu sürede oynanmazsa oyun iptal (chess.com'daki gibi, puansız) */
export const NO_START_MS = 60_000
/** Sırası gelen oyuncu bu kadar süredir görünmüyorsa rakibi galibiyeti alabilir */
export const ABANDON_CLAIM_MS = 90_000
/** Sırası gelen oyuncu bu kadar süredir görünmüyorsa oyun kendiliğinden biter (rakip de gittiyse bile) */
export const ABANDON_AUTO_MS = 5 * 60_000
/** Uygulama oyun ekranı açıkken bu aralıkla "buradayım" der */
export const PING_EVERY_MS = 20_000

const seenKey = (c: Color): 'white_seen_at' | 'black_seen_at' => (c === 'w' ? 'white_seen_at' : 'black_seen_at')

/**
 * Bu oyuncu en son ne zaman göründü (ms). Sütun yoksa (eski veritabanı) ya da oyuncu hiç "buradayım" dememişse
 * (ping atmayan eski uygulama sürümü: Store 1.2.0 vb.) null: o oyuncuya terk kuralı uygulanmaz, yalnızca süre kuralı.
 */
export function lastSeenMs(row: GameRow, c: Color): number | null {
  const v = row[seenKey(c)]
  if (!v) return null
  const seen = Date.parse(v)
  // hiç ping atmamış ama saati başlamışsa: en az saatinin başladığı an (sırası gelince ekranı açık sayılır)
  const started = row.last_move_at ? Date.parse(row.last_move_at) : 0
  return Math.max(seen, started)
}

/** Sırası gelen oyuncu (rakibim) en az `ms` süredir yok mu */
export function opponentGone(row: GameRow, nowMs: number, ms: number = ABANDON_CLAIM_MS): boolean {
  if (row.status !== 'active' || row.ply < 2) return false
  const turn: Color = row.ply % 2 === 0 ? 'w' : 'b'
  const seen = lastSeenMs(row, turn)
  return seen !== null && nowMs - seen >= ms
}

function abandonPatch(chess: Chess, gone: Color, nowIso: string, extra: GamePatch = {}): GamePatch {
  return canMate(chess, other(gone))
    ? finish(winFor(other(gone)), 'abandon', nowIso, extra)
    : finish('1/2-1/2', 'abandon', nowIso, extra)
}

/**
 * Sunucunun kendi saatiyle kendiliğinden bitmesi gereken oyun (kimse bir şey yapmasa da): süre bitti,
 * ilk hamleler 60 sn'de oynanmadı ya da sırası gelen oyuncu 5 dk'dır yok. Bitmesi gerekmiyorsa null.
 */
export function expirePatch(row: GameRow, nowMs: number): GamePatch | null {
  if (row.status !== 'active' || !row.last_move_at) return null
  const nowIso = new Date(nowMs).toISOString()
  if (row.ply < 2 && nowMs - Date.parse(row.last_move_at) >= NO_START_MS) {
    return { status: 'aborted', termination: 'abort', draw_offer: null, ended_at: nowIso }
  }
  const chess = replay(row.moves)
  const turn = chess.turn() as Color
  if (remainingMs(row, turn, turn, nowMs) <= 0) return timeoutPatch(chess, turn, nowIso)
  if (opponentGone(row, nowMs, ABANDON_AUTO_MS)) return abandonPatch(chess, turn, nowIso, stopClock(row, turn, nowMs))
  return null
}

/** Oyuncunun "buradayım" damgası (hamlede ve ping'de yazılır) */
export function seenPatch(row: Pick<GameRow, 'white_id' | 'black_id'>, userId: string, nowMs: number): GamePatch | null {
  const c = colorOf(row, userId)
  return c ? { [seenKey(c)]: new Date(nowMs).toISOString() } : null
}

/** Eski sürümden gelen normal hamle ping desteği anlamına gelmez. İlk damgayı yalnızca ping koyar. */
export function refreshSeen(row: GameRow, userId: string, nowMs: number): GamePatch | null {
  const color = colorOf(row, userId)
  return color && row[seenKey(color)] ? seenPatch(row, userId, nowMs) : null
}

/** Oyun bitince sıradaki tarafın harcadığı süreyi saate yazar. */
function stopClock(row: GameRow, turn: Color, nowMs: number): GamePatch {
  const left = Math.max(0, remainingMs(row, turn, turn, nowMs))
  return turn === 'w' ? { white_ms: left } : { black_ms: left }
}

/** Davet kodu: karışan harfler (0/O, 1/I/L) yok. */
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export function makeInviteCode(rand: () => number = Math.random): string {
  let s = ''
  for (let i = 0; i < 6; i++) s += CODE_ALPHABET[Math.floor(rand() * CODE_ALPHABET.length)]
  return s
}
export const normalizeInviteCode = (v: unknown): string | null => {
  if (typeof v !== 'string') return null
  const s = v.toUpperCase().replace(/[^A-Z0-9]/g, '')
  return s.length === 6 && [...s].every((ch) => CODE_ALPHABET.includes(ch)) ? s : null
}
