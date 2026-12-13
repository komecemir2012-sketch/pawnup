import type { SupabaseClient, RealtimeChannel } from '@supabase/supabase-js'
import type {
  CloudError,
  CloudResult,
  Friend,
  FriendRequestResult,
  FriendsState,
  LeaderboardPeriod,
  LeaderRow,
  LiveColorChoice,
  LiveGame,
  LivePlayer,
  OnlineProfile,
  OnlineRating,
  RatingCategory
} from '../../shared/cloud'
import { expirePatch, type GameAction } from '../../shared/liveGame'
import { chatOpen, cleanChat, REPORT_NOTE_MAX, REPORT_REASONS, type ReportReason } from '../../shared/community'
import { isNewer } from '../../shared/liveView'

export const LIVE_FUNCTION = 'live-game'

// Tüm sütunlar: yeni sütunlar (ör. 1.3.3 `rev`) migration uygulanınca kendiliğinden gelir, uygulanmadan önce sorgu bozulmaz
const GAME_COLS = '*'
import { DEFAULT_START, GLICKO, seedRating } from '../../../supabase/functions/_shared/glicko1'

const CATEGORIES: readonly RatingCategory[] = ['bullet', 'blitz', 'rapid']

/** Edge Function'ın döndürdüğü hata kodları → arayüz hataları */
const FN_ERRORS: Record<string, CloudError> = {
  badCode: 'badCode',
  ownGame: 'ownGame',
  notFound: 'notFound',
  stale: 'stale',
  illegal: 'illegal',
  notYourTurn: 'notYourTurn',
  notActive: 'notActive',
  unauthorized: 'notSignedIn',
  badTimeControl: 'gameError',
  // hazır sohbet
  tooFast: 'chatTooFast',
  chatClosed: 'chatClosed',
  chatFull: 'chatClosed',
  badMessage: 'chatClosed',
  guest: 'guest',
  notFriend: 'notFriend',
  tooLate: 'tooLate',
  declined: 'declined',
  noOffer: 'noOffer'
}
export const mapFunctionError = (code: unknown): CloudError =>
  typeof code === 'string' ? (FN_ERRORS[code] ?? 'gameError') : 'gameError'

type Row = Omit<LiveGame, 'white' | 'black' | 'clockSkewMs'>

/** Dinlenen oyun: güncel olmadığı anda (Realtime kopuk) daha sık sorulur. */
const POLL_FAST_MS = 3_000
const POLL_SLOW_MS = 15_000
/** Biten oyun rövanş için bu kadar süre daha izlenir */
const REMATCH_POLL_MS = 10 * 60_000
/** Herkesin göründüğü Presence kanalı (çevrimiçi arkadaşlar) */
const LOBBY = 'lobby'

/**
 * Canlı oyun servisi (ana süreç). Yazmalar Edge Function üzerinden, okumalar RLS'li tablodan.
 * Dinlenen oyunlar Realtime ile anında, ayrıca seyrek yoklamayla (kaçan ileti / kopukluk için) güncellenir.
 */
export function createLiveService(
  client: SupabaseClient,
  emit: (g: LiveGame) => void,
  emitViewers: (v: { gameId: string; count: number }) => void = () => undefined
) {
  const names = new Map<string, LivePlayer>()
  let skew = 0
  const watched = new Map<string, { channel: RealtimeChannel | null; timer: ReturnType<typeof setTimeout> | null; live: boolean; lastKey: string; players: string[]; last?: LiveGame }>()
  const myId = async (): Promise<string | null> => {
    try {
      const { data } = await client.auth.getSession()
      return data.session?.user.id ?? null
    } catch {
      return null
    }
  }

  /**
   * Süresi bitmiş / bırakılmış oyunları sunucuya bitirt (herkes tetikleyebilir; sunucu kendi saatine bakar).
   * En çok 15 sn'de bir; hata sessizce yutulur (eski sunucu `sweep` bilmiyorsa da zarar yok).
   */
  let lastSweep = 0
  async function sweep(): Promise<void> {
    if (Date.now() - lastSweep < 15_000) return
    lastSweep = Date.now()
    await call<{ ended: number }>({ op: 'sweep' }).catch(() => undefined)
  }
  /** Sunucu saatine göre bitmesi gereken oyun mu (izle listesinde gösterilmez, açılınca temizletilir) */
  const expired = (g: Row): boolean => expirePatch(g, Date.now() - skew) !== null

  const noteServerTime = (serverNow: unknown): void => {
    if (typeof serverNow === 'number' && Number.isFinite(serverNow)) skew = Date.now() - serverNow
  }

  async function players(ids: (string | null)[]): Promise<void> {
    const missing = [...new Set(ids.filter((x): x is string => !!x && !names.has(x)))]
    if (missing.length === 0) return
    const { data } = await client.from('profiles').select('id, username').in('id', missing)
    for (const p of (data ?? []) as LivePlayer[]) names.set(p.id, p)
  }

  async function decorate(row: Row): Promise<LiveGame> {
    await players([row.white_id, row.black_id])
    return {
      ...row,
      chat: cleanChat(row.chat),
      white: row.white_id ? (names.get(row.white_id) ?? { id: row.white_id, username: '?' }) : null,
      black: row.black_id ? (names.get(row.black_id) ?? { id: row.black_id, username: '?' }) : null,
      clockSkewMs: skew
    }
  }

  async function call<T>(body: Record<string, unknown>): Promise<CloudResult<T>> {
    try {
      const { data, error } = await client.functions.invoke(LIVE_FUNCTION, { body })
      if (error) {
        const ctx = (error as { context?: Response }).context
        let code: unknown
        try {
          const b = (await ctx?.json()) as { error?: string; server_now?: number }
          code = b?.error
          noteServerTime(b?.server_now)
        } catch {
          console.warn('[cloud] live-game hatası:', String(body.op), error.name, error.message)
          return { ok: false, error: error.name === 'FunctionsFetchError' ? 'network' : 'gameError' }
        }
        console.warn('[cloud] live-game hatası:', String(body.op), error.name, code)
        return { ok: false, error: mapFunctionError(code) }
      }
      const d = data as { ok: boolean; value?: T; error?: string; server_now?: number }
      noteServerTime(d.server_now)
      if (!d.ok) console.warn('[cloud] live-game:', String(body.op), d.error)
      return d.ok ? { ok: true, value: d.value as T } : { ok: false, error: mapFunctionError(d.error) }
    } catch (e) {
      console.warn('[cloud] live-game istisnası:', String(body.op), (e as Error)?.message)
      return { ok: false, error: 'network' }
    }
  }

  async function fetchGame(gameId: string): Promise<CloudResult<LiveGame>> {
    try {
      const { data, error } = await client.from('games').select(GAME_COLS).eq('id', gameId).maybeSingle()
      if (error) return { ok: false, error: /fetch/i.test(error.message) ? 'network' : 'gameError' }
      if (!data) return { ok: false, error: 'notFound' }
      // süresi bitmiş ama kimse bitirmemiş oyun (oyuncular sayfayı kapattı): bitirt ve güncelini oku
      if (expired(data as Row) && Date.now() - lastSweep >= 15_000) {
        await sweep()
        const again = await client.from('games').select(GAME_COLS).eq('id', gameId).maybeSingle()
        if (again.data) return { ok: true, value: await decorate(again.data as Row) }
      }
      return { ok: true, value: await decorate(data as Row) }
    } catch {
      return { ok: false, error: 'network' }
    }
  }

  /** Yeni bilgiyse arayüze ilet (aynı ply/durum tekrarı gönderilmez). */
  function deliver(g: LiveGame): void {
    const w = watched.get(g.id)
    if (w) {
      // gecikmiş (eski sürüm) bilgi gösterileni ezmesin (1.3.3)
      if (w.last && !isNewer(w.last, g)) return
      w.last = g
      const key = `${g.ply}|${g.status}|${g.draw_offer ?? ''}|${g.white_id ?? ''}|${g.black_id ?? ''}|${g.chat?.length ?? 0}|${g.rematch_offer ?? ''}|${g.rematch_id ?? ''}|${g.white_seen_at ?? ''}|${g.black_seen_at ?? ''}`
      if (w.lastKey === key) return
      w.lastKey = key
    }
    emit(g)
  }

  function schedulePoll(gameId: string): void {
    const w = watched.get(gameId)
    if (!w) return
    if (w.timer) clearTimeout(w.timer)
    w.timer = setTimeout(
      async () => {
        const r = await fetchGame(gameId)
        if (r.ok) deliver(r.value)
        // biten oyun: hazır sohbet birkaç dakika daha açık; rövanş cevabı gelene kadar (en çok 10 dk) da yoklama sürer
        const chatStillOpen = r.ok && chatOpen(r.value, Date.now() - skew)
        if (r.ok && r.value.status === 'aborted' && !chatStillOpen) return
        if (r.ok && r.value.status === 'finished' && !chatStillOpen) {
          const ended = r.value.ended_at ? Date.parse(r.value.ended_at) : 0
          if (r.value.rematch_id || r.value.rematch_offer === 'no' || Date.now() - ended - skew > REMATCH_POLL_MS) return
        }
        schedulePoll(gameId)
      },
      w.live ? POLL_SLOW_MS : POLL_FAST_MS
    )
  }

  // Çevrimiçi arkadaşlar: herkes giriş yapınca lobi kanalında kendi kimliğiyle görünür
  let lobby: RealtimeChannel | null = null
  const onlineIds = new Set<string>()
  async function ensureLobby(): Promise<void> {
    if (lobby) return
    const me = await myId()
    if (!me) return
    try {
      const ch = client.channel(LOBBY, { config: { presence: { key: me } } })
      lobby = ch
      ch.on('presence', { event: 'sync' }, () => {
        onlineIds.clear()
        for (const k of Object.keys(ch.presenceState())) onlineIds.add(k)
      }).subscribe((status) => {
        if (status === 'SUBSCRIBED') void ch.track({ at: Date.now() }).catch(() => undefined)
      })
    } catch {
      lobby = null
    }
  }

  /** security definer SQL fonksiyonu çağırır */
  async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<CloudResult<T>> {
    try {
      const { data, error } = await client.rpc(fn, args)
      if (error) return { ok: false, error: /fetch/i.test(error.message) ? 'network' : 'server' }
      return { ok: true, value: data as T }
    } catch {
      return { ok: false, error: 'network' }
    }
  }

  return {
    create: (tc: unknown, color: unknown) =>
      call<{ gameId: string; code: string }>({ op: 'create', tc: String(tc), color: color as LiveColorChoice }),
    join: (code: unknown) => call<{ gameId: string }>({ op: 'join', code: String(code ?? '') }),
    cancel: (gameId: unknown) => call<void>({ op: 'cancel', gameId: String(gameId) }),

    async act(gameId: unknown, action: unknown): Promise<CloudResult<LiveGame>> {
      const r = await call<Row>({ op: 'act', gameId: String(gameId), action: action as GameAction })
      if (!r.ok) return r
      const g = await decorate(r.value)
      deliver(g)
      return { ok: true, value: g }
    },

    get: (gameId: unknown) => fetchGame(String(gameId)),

    /** Hazır sohbet mesajı (yalnızca kimlik). Aynı anda gelen iki mesajda "stale" olursa bir kez yeniden dener. */
    async chat(gameId: unknown, msg: unknown): Promise<CloudResult<LiveGame>> {
      let r = await call<Row>({ op: 'chat', gameId: String(gameId), msg: String(msg) })
      if (!r.ok && r.error === 'stale') r = await call<Row>({ op: 'chat', gameId: String(gameId), msg: String(msg) })
      if (!r.ok) return r
      const g = await decorate(r.value)
      deliver(g)
      return { ok: true, value: g }
    },

    /** Rakibi bildir (hile, kötü davranış, oyunu oyalama…). Oyun başına bir kez; ikinci deneme 'alreadyReported'. */
    async report(gameId: unknown, reportedId: unknown, reason: unknown, note: unknown): Promise<CloudResult> {
      if (!(REPORT_REASONS as readonly unknown[]).includes(reason) || typeof reportedId !== 'string' || !reportedId) {
        return { ok: false, error: 'unknown' }
      }
      const text = typeof note === 'string' ? note.trim().slice(0, REPORT_NOTE_MAX) : ''
      try {
        const { error } = await client
          .from('reports')
          .insert({ game_id: String(gameId), reported_id: reportedId, reason: reason as ReportReason, note: text || null })
        if (!error) return { ok: true, value: undefined }
        if (error.code === '23505') return { ok: false, error: 'alreadyReported' }
        return { ok: false, error: /fetch/i.test(error.message) ? 'network' : 'server' }
      } catch {
        return { ok: false, error: 'network' }
      }
    },

    async mine(): Promise<CloudResult<LiveGame[]>> {
      try {
        const { data: s } = await client.auth.getSession()
        const uid = s.session?.user.id
        if (!uid) return { ok: false, error: 'notSignedIn' }
        await sweep()
        const { data, error } = await client
          .from('games')
          .select(GAME_COLS)
          .in('status', ['waiting', 'active'])
          .or(`white_id.eq.${uid},black_id.eq.${uid}`)
          .order('created_at', { ascending: false })
          .limit(10)
        if (error) return { ok: false, error: 'network' }
        return { ok: true, value: await Promise.all((data as Row[]).map(decorate)) }
      } catch {
        return { ok: false, error: 'network' }
      }
    },

    seek: (tc: unknown) => call<{ gameId: string | null }>({ op: 'seek', tc: String(tc) }),

    deleteAccount: () => call<void>({ op: 'deleteAccount' }),

    async unseek(): Promise<void> {
      await call<void>({ op: 'unseek' })
    },

    async profile(userId?: unknown): Promise<CloudResult<OnlineProfile>> {
      try {
        const uid = typeof userId === 'string' && userId ? userId : await myId()
        if (!uid) return { ok: false, error: 'notSignedIn' }
        const [p, r, g] = await Promise.all([
          client.from('profiles').select('id, username, created_at, is_guest').eq('id', uid).maybeSingle(),
          client.from('ratings').select('category, rating, rd, games').eq('user_id', uid),
          client
            .from('games')
            .select(GAME_COLS)
            .eq('status', 'finished')
            .or(`white_id.eq.${uid},black_id.eq.${uid}`)
            .order('ended_at', { ascending: false })
            .limit(20)
        ])
        if (p.error || r.error || g.error) return { ok: false, error: 'network' }
        if (!p.data) return { ok: false, error: 'notFound' }
        const ratings = {} as Record<RatingCategory, OnlineRating>
        for (const c of CATEGORIES) ratings[c] = { rating: DEFAULT_START, rd: GLICKO.maxRd, games: 0 }
        for (const x of (r.data ?? []) as ({ category: RatingCategory } & OnlineRating)[]) {
          if (CATEGORIES.includes(x.category)) ratings[x.category] = { rating: x.rating, rd: x.rd, games: x.games }
        }
        // Hiç oynanmamış türün gösterilen puanı: en yakın oynanmış türden (sunucu da ilk oyunda böyle başlatır)
        for (const c of CATEGORIES) {
          if (ratings[c].games === 0) ratings[c] = { ...ratings[c], rating: seedRating(c, ratings, ratings[c].rating) }
        }
        const prof = p.data as { id: string; username: string; created_at: string; is_guest?: boolean }
        names.set(prof.id, { id: prof.id, username: prof.username })
        return {
          ok: true,
          value: { id: prof.id, username: prof.username, createdAt: prof.created_at, guest: prof.is_guest === true, ratings, recent: await Promise.all((g.data as Row[]).map(decorate)) }
        }
      } catch {
        return { ok: false, error: 'network' }
      }
    },

    async liveGames(): Promise<CloudResult<LiveGame[]>> {
      try {
        await sweep()
        const { data, error } = await client
          .from('games')
          .select(GAME_COLS)
          .eq('status', 'active')
          .order('created_at', { ascending: false })
          .limit(40)
        if (error) return { ok: false, error: 'network' }
        // sunucu henüz bitirmediyse bile süresi bitmiş / bırakılmış oyunlar "canlı" listesinde görünmez
        return { ok: true, value: await Promise.all((data as Row[]).filter((g) => !expired(g)).map(decorate)) }
      } catch {
        return { ok: false, error: 'network' }
      }
    },

    rematch: (gameId: unknown) => call<{ gameId: string | null }>({ op: 'rematch', gameId: String(gameId) }),
    declineRematch: (gameId: unknown) => call<void>({ op: 'declineRematch', gameId: String(gameId) }),
    challenge: (friendId: unknown, tc: unknown, color: unknown) =>
      call<{ gameId: string; code: string }>({ op: 'challenge', friendId: String(friendId), tc: String(tc), color: color as LiveColorChoice }),
    acceptChallenge: (gameId: unknown) => call<{ gameId: string }>({ op: 'join', gameId: String(gameId) }),
    declineChallenge: (gameId: unknown) => call<void>({ op: 'declineChallenge', gameId: String(gameId) }),
    ping: (gameId: unknown) => call<void>({ op: 'ping', gameId: String(gameId) }),

    async incoming(): Promise<CloudResult<LiveGame[]>> {
      try {
        const uid = await myId()
        if (!uid) return { ok: false, error: 'notSignedIn' }
        void ensureLobby()
        const { data, error } = await client
          .from('games')
          .select(GAME_COLS)
          .eq('status', 'waiting')
          .eq('challenged_id', uid)
          .order('created_at', { ascending: false })
          .limit(10)
        if (error) return { ok: false, error: 'network' }
        return { ok: true, value: await Promise.all((data as Row[]).map(decorate)) }
      } catch {
        return { ok: false, error: 'network' }
      }
    },

    async friends(): Promise<CloudResult<FriendsState>> {
      try {
        const uid = await myId()
        if (!uid) return { ok: false, error: 'notSignedIn' }
        await ensureLobby()
        const { data, error } = await client
          .from('friendships')
          .select('user_id, friend_id, status')
          .or(`user_id.eq.${uid},friend_id.eq.${uid}`)
        if (error) return { ok: false, error: 'network' }
        const rows = (data ?? []) as { user_id: string; friend_id: string; status: 'pending' | 'accepted' }[]
        await players(rows.map((r) => (r.user_id === uid ? r.friend_id : r.user_id)))
        const out: FriendsState = { friends: [], incoming: [], outgoing: [] }
        for (const r of rows) {
          const other = r.user_id === uid ? r.friend_id : r.user_id
          const f: Friend = { id: other, username: names.get(other)?.username ?? '?', online: onlineIds.has(other) }
          if (r.status === 'accepted') out.friends.push(f)
          else if (r.friend_id === uid) out.incoming.push(f)
          else out.outgoing.push(f)
        }
        // çevrimiçi olanlar önce, sonra ada göre
        out.friends.sort((a, b) => Number(b.online) - Number(a.online) || a.username.localeCompare(b.username))
        return { ok: true, value: out }
      } catch {
        return { ok: false, error: 'network' }
      }
    },

    friendRequest: (username: unknown) => rpc<FriendRequestResult>('friend_request', { p_username: String(username ?? '').trim() }),
    async friendRespond(userId: unknown, accept: unknown): Promise<CloudResult> {
      const r = await rpc<boolean>('friend_respond', { p_other: String(userId), p_accept: accept === true })
      return r.ok ? { ok: true, value: undefined } : r
    },
    async friendRemove(userId: unknown): Promise<CloudResult> {
      const r = await rpc<boolean>('friend_remove', { p_other: String(userId) })
      return r.ok ? { ok: true, value: undefined } : r
    },

    async leaderboard(category: unknown, period: unknown): Promise<CloudResult<LeaderRow[]>> {
      const cat = CATEGORIES.includes(category as RatingCategory) ? (category as RatingCategory) : 'blitz'
      const per: LeaderboardPeriod = period === 'week' ? 'week' : 'all'
      const r = await rpc<{ rank: number; user_id: string; username: string; rating: number; games: number; gain: number }[]>('leaderboard', {
        p_category: cat,
        p_period: per,
        p_limit: 50
      })
      if (!r.ok) return r
      return {
        ok: true,
        value: (r.value ?? []).map((x) => ({
          rank: Number(x.rank),
          userId: x.user_id,
          username: x.username,
          rating: Number(x.rating),
          games: Number(x.games),
          gain: Number(x.gain)
        }))
      }
    },

    async watch(gameId: unknown): Promise<void> {
      const id = String(gameId)
      if (watched.has(id)) return
      const w = { channel: null as RealtimeChannel | null, timer: null as ReturnType<typeof setTimeout> | null, live: false, lastKey: '', players: [] as string[] }
      watched.set(id, w)
      // İzleyici sayısı Realtime Presence ile: herkes kendi kimliğiyle (yoksa rastgele) görünür, oyuncular sayılmaz
      const presenceKey = (await myId()) ?? `anon-${Math.random().toString(36).slice(2)}`
      try {
        const ch = client.channel(`game:${id}`, { config: { presence: { key: presenceKey } } })
        w.channel = ch
          .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'games', filter: `id=eq.${id}` }, (payload) => {
            void decorate(payload.new as Row).then(deliver)
          })
          .on('presence', { event: 'sync' }, () => {
            const keys = Object.keys(ch.presenceState())
            emitViewers({ gameId: id, count: keys.filter((k) => !w.players.includes(k)).length })
          })
          .subscribe((status) => {
            const was = w.live
            w.live = status === 'SUBSCRIBED'
            if (w.live) void ch.track({ at: Date.now() }).catch(() => undefined)
            // Kanal koptu ya da yeniden bağlandı (telefon uyudu, ağ değişti): kaçan hamleler için hemen bir kez sor,
            // sonra kanal kopuk kaldıkça sık yokla (yavaş yoklamanın 15 sn beklemesine kalmasın)
            if (was !== w.live && watched.get(id) === w) {
              void fetchGame(id).then((r) => r.ok && deliver(r.value))
              schedulePoll(id)
            }
          })
      } catch {
        w.channel = null
      }
      const r = await fetchGame(id)
      if (r.ok) {
        w.players = [r.value.white_id, r.value.black_id].filter((x): x is string => !!x)
        deliver(r.value)
      }
      schedulePoll(id)
    },

    async unwatch(gameId: unknown): Promise<void> {
      const id = String(gameId)
      const w = watched.get(id)
      if (!w) return
      watched.delete(id)
      if (w.timer) clearTimeout(w.timer)
      if (w.channel) await client.removeChannel(w.channel).catch(() => undefined)
    },

    async stopAll(): Promise<void> {
      for (const id of [...watched.keys()]) await this.unwatch(id)
      if (lobby) await client.removeChannel(lobby).catch(() => undefined)
      lobby = null
      onlineIds.clear()
    }
  }
}
export type LiveService = ReturnType<typeof createLiveService>
