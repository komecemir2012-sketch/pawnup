/**
 * live-game Edge Function: canlı oyunun tek yazarı. İstemci (PawnUp uygulaması) oturum belirteciyle çağırır;
 * kullanıcı belirteçten doğrulanır, oyun satırı service_role ile okunup yazılır. Kurallar `_shared/liveGame.ts`.
 *
 * İstek gövdesi: { op: 'create' | 'join' | 'cancel' | 'act' | 'chat' | 'seek' | 'unseek' | 'deleteAccount'
 *                 | 'rematch' | 'declineRematch' | 'challenge' | 'declineChallenge' | 'ping' | 'sweep', ... }
 * `chat`: hazır sohbet mesajı (yalnızca kimlik; kurallar `_shared/community.ts`).
 * Dereceli oyun bitince iki oyuncunun puanı (Glicko-1, chess.com gibi; `_shared/glicko1.ts`) burada güncellenir.
 * Misafir (anonim) hesapların oyunları puansızdır.
 * `ping`: oyuncu "buradayım" der (terk kuralı); `sweep`: süresi biten / başlamayan / terk edilen oyunları bitirir.
 */
import { createClient } from '@supabase/supabase-js'
import {
  applyAction,
  categoryOf,
  expirePatch,
  seenPatch,
  LIVE_TIME_CONTROLS,
  makeInviteCode,
  normalizeInviteCode,
  type GameAction,
  type GameRow
} from '../_shared/liveGame.ts'
import { appendChat } from '../_shared/community.ts'
import { canAnswerChallenge, canDeclineRematch, rematchStep, type RematchRow } from '../_shared/social.ts'
import { ageRd, DEFAULT_START, rateGame, seedRating, type Category } from '../_shared/glicko1.ts'
import { handleTournamentOp, TOURNAMENT_OPS } from './tournament.ts'

const URL_ = Deno.env.get('SUPABASE_URL')!
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const admin = createClient(URL_, SERVICE_KEY, { auth: { persistSession: false } })

// Her yanıtta sunucu saati: uygulama saat farkını buna göre düzeltir
const json = (status: number, body: Record<string, unknown>): Response =>
  new Response(JSON.stringify({ ...body, server_now: Date.now() }), { status, headers: { 'content-type': 'application/json' } })
const fail = (error: string, status = 400): Response => json(status, { ok: false, error })

// Tüm sütunlar: `rev` (1.3.3 sürüm sayacı) gibi yeni sütunlar migration uygulanınca kendiliğinden gelir
const GAME_COLS = '*'

type Rating = { rating: number; rd: number; games: number }
/**
 * Oyuncunun o türdeki güncel puanı: RD son oyundan bu yana geçen günle büyür (Glicko-1);
 * türde hiç oyun yoksa başlangıç en yakın oynanmış türden alınır (chess.com kuralı).
 */
async function ratingOf(userId: string, category: string): Promise<Rating> {
  const { data } = await admin.from('ratings').select('category, rating, rd, games, updated_at').eq('user_id', userId)
  const rows = (data ?? []) as { category: Category; rating: number; rd: number; games: number; updated_at: string }[]
  const all = Object.fromEntries(rows.map((r) => [r.category, r])) as Partial<Record<Category, (typeof rows)[number]>>
  const mine = all[category as Category]
  if (!mine) return { rating: DEFAULT_START, rd: 350, games: 0 }
  if (mine.games === 0) return { rating: seedRating(category as Category, all, mine.rating), rd: 350, games: 0 }
  const days = (Date.now() - Date.parse(mine.updated_at)) / 86_400_000
  return { rating: mine.rating, rd: ageRd(mine.rd, days), games: mine.games }
}

/**
 * Biten dereceli oyunun puanlarını işler. 1.3.3: hesap ve yazım tek veritabanı işleminde (`settle_game`, migration
 * 20261213000101): iki puan satırı ve oyun satırındaki farklar ya birlikte yazılır ya hiç; oyun yalnızca bir kez puanlanır.
 * Veritabanında fonksiyon yoksa (migration uygulanmadı) eski yol çalışır.
 */
async function settleRatings(g: Record<string, any>): Promise<Record<string, any>> {
  if (!g.rated || g.status !== 'finished' || !g.result || !g.white_id || !g.black_id) return g
  const { error } = await admin.rpc('settle_game', { p_game: g.id })
  if (!error) {
    const { data } = await admin.from('games').select(GAME_COLS).eq('id', g.id).maybeSingle()
    return data ?? g
  }
  if (error.code !== 'PGRST202' && error.code !== '42883') {
    // kilit / bağlantı hatası: sunucudaki zamanlanmış temizlik (`sweep_games`) puanlanmamış oyunu sonra tamamlar
    console.error('settle_game', error.message)
    return g
  }
  return legacySettle(g)
}

/** Eski (migration 20261213000101 öncesi) puanlama: ayrı yazımlar. Yalnızca geçiş dönemi için. */
async function legacySettle(g: Record<string, any>): Promise<Record<string, any>> {
  const [w, b] = await Promise.all([ratingOf(g.white_id, g.category), ratingOf(g.black_id, g.category)])
  const r = rateGame(w, b, g.result)
  const stamp = new Date().toISOString()
  await Promise.all([
    admin.from('ratings').update({ ...r.white, games: w.games + 1, updated_at: stamp }).eq('user_id', g.white_id).eq('category', g.category),
    admin.from('ratings').update({ ...r.black, games: b.games + 1, updated_at: stamp }).eq('user_id', g.black_id).eq('category', g.category)
  ])
  const patch = { white_rating: w.rating, black_rating: b.rating, white_delta: r.whiteDelta, black_delta: r.blackDelta }
  await admin.from('games').update(patch).eq('id', g.id)
  return { ...g, ...patch }
}

/**
 * Sunucu saatine göre bitmesi gereken oyunları bitirir (süre bitti, ilk hamleler oynanmadı, oyuncu gitti).
 * 1.3.3: asıl temizlik veritabanında her dakika çalışan `sweep_games()` (pg_cron); istemci açık olmasa da oyunlar biter.
 * Bu çağrı yalnızca ek hız için (eşleşmede, oyun açılırken); fonksiyon yoksa eski TypeScript taraması çalışır.
 * Her yazma ply + durum koşullu: aynı anda gelen hamleyle yarışmaz. Kaç oyun bittiğini döner.
 */
let lastSweep = 0
async function sweepExpired(now: number): Promise<number> {
  // aynı örnekte en çok 10 sn'de bir (eşleşme her 2 sn'de bir sorar)
  if (now - lastSweep < 10_000) return 0
  lastSweep = now
  const { data: n, error } = await admin.rpc('sweep_games')
  if (!error) return Number(n) || 0
  const { data } = await admin.from('games').select(GAME_COLS).eq('status', 'active').order('last_move_at', { ascending: true }).limit(200)
  let ended = 0
  for (const row of (data ?? []) as GameRow[]) {
    const patch = expirePatch(row, now)
    if (!patch) continue
    const { data: done } = await admin.from('games').update(patch).eq('id', row.id).eq('ply', row.ply).eq('status', 'active').select(GAME_COLS)
    if (done?.length) {
      ended++
      await settleRatings(done[0])
    }
  }
  return ended
}

/**
 * Web sürümü (pawnup.net/play) tarayıcıdan çağırır: CORS yalnızca PawnUp'ın kendi adreslerine açılır.
 * Kimlik çerez değil Bearer belirteciyle geldiği için bu yalnızca bir ek önlemdir. Masaüstü uygulaması
 * (Electron ana süreci) Origin göndermez ve bundan etkilenmez.
 */
const ALLOWED_ORIGINS = [/^https:\/\/(www\.)?pawnup\.net$/, /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/]
function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') ?? ''
  if (!ALLOWED_ORIGINS.some((re) => re.test(origin))) return {}
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin'
  }
}

Deno.serve(async (req) => {
  const cors = corsHeaders(req)
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  const res = await handle(req)
  for (const [k, v] of Object.entries(cors)) res.headers.set(k, v)
  return res
})

async function handle(req: Request): Promise<Response> {
  if (req.method !== 'POST') return fail('method', 405)
  const jwt = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  const { data: auth } = await admin.auth.getUser(jwt)
  const userId = auth.user?.id
  if (!userId) return fail('unauthorized', 401)
  // Misafir (anonim) hesap: belirteçten gelir, istemcinin değiştiremeyeceği bilgi
  const guest = auth.user?.is_anonymous === true

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return fail('badRequest')
  }
  const now = Date.now()

  // Arena turnuvası (tseek / tunseek): ayrı dosyada
  if (TOURNAMENT_OPS.has(String(body.op))) return handleTournamentOp({ admin, userId, guest, body, ratingOf, json, fail })

  switch (body.op) {
    case 'create': {
      const tc = LIVE_TIME_CONTROLS.find((t) => t.id === body.tc)
      if (!tc) return fail('badTimeControl')
      const pick = body.color === 'w' || body.color === 'b' ? body.color : Math.random() < 0.5 ? 'w' : 'b'
      // Kullanıcının bekleyen eski davetleri kapanır (aynı anda tek davet)
      await admin
        .from('games')
        .update({ status: 'aborted', termination: 'cancel', invite_code: null, ended_at: new Date(now).toISOString() })
        .eq('status', 'waiting')
        .or(`white_id.eq.${userId},black_id.eq.${userId}`)
      for (let attempt = 0; attempt < 5; attempt++) {
        const code = makeInviteCode()
        const { data, error } = await admin
          .from('games')
          .insert({
            white_id: pick === 'w' ? userId : null,
            black_id: pick === 'b' ? userId : null,
            category: categoryOf(tc.initialMs, tc.incrementMs),
            rated: false,
            initial_ms: tc.initialMs,
            increment_ms: tc.incrementMs,
            white_ms: tc.initialMs,
            black_ms: tc.initialMs,
            invite_code: code,
            status: 'waiting'
          })
          .select('id')
          .single()
        if (!error) return json(200, { ok: true, value: { gameId: data.id, code } })
        if (error.code !== '23505') return fail('db', 500) // 23505 = aynı kod: yeniden dene
      }
      return fail('db', 500)
    }

    case 'join': {
      // Kodla (arkadaş daveti) ya da oyun kimliğiyle (bana gelen meydan okuma)
      let g: { id: string; white_id: string | null; black_id: string | null; status: string; challenged_id: string | null } | null = null
      if (typeof body.gameId === 'string') {
        const { data } = await admin.from('games').select('id, white_id, black_id, status, challenged_id').eq('id', body.gameId).maybeSingle()
        if (!data || !canAnswerChallenge(data, userId)) return fail('badCode')
        g = data
      } else {
        const code = normalizeInviteCode(body.code)
        if (!code) return fail('badCode')
        const { data } = await admin.from('games').select('id, white_id, black_id, status, challenged_id').eq('invite_code', code).maybeSingle()
        g = data
      }
      if (!g || g.status !== 'waiting') return fail('badCode')
      if (g.white_id === userId || g.black_id === userId) return fail('ownGame')
      const seat = g.white_id ? { black_id: userId } : { white_id: userId }
      const { data, error } = await admin
        .from('games')
        .update({ ...seat, status: 'active', invite_code: null, last_move_at: new Date(now).toISOString() })
        .eq('id', g.id)
        .eq('status', 'waiting')
        .select('id')
      if (error) return fail('db', 500)
      if (!data?.length) return fail('badCode') // biri önce katıldı
      return json(200, { ok: true, value: { gameId: g.id } })
    }

    case 'cancel': {
      const { data } = await admin
        .from('games')
        .update({ status: 'aborted', termination: 'cancel', invite_code: null, ended_at: new Date(now).toISOString() })
        .eq('id', String(body.gameId))
        .eq('status', 'waiting')
        .or(`white_id.eq.${userId},black_id.eq.${userId}`)
        .select('id')
      return data?.length ? json(200, { ok: true }) : fail('notFound')
    }

    case 'act': {
      const { data: row } = await admin.from('games').select(GAME_COLS).eq('id', String(body.gameId)).maybeSingle()
      if (!row) return fail('notFound')
      const r = applyAction(row as GameRow, body.action as GameAction, userId, now)
      if (!r.ok) return fail(r.error)
      // Koşullu yazım: arada başka bir hamle işlendiyse ply değişmiştir → stale
      const { data, error } = await admin
        .from('games')
        .update({ ...r.patch, ...seenPatch(row, userId, now) })
        .eq('id', row.id)
        .eq('ply', row.ply)
        .eq('status', 'active')
        .select(GAME_COLS)
      if (error) return fail('db', 500)
      if (!data?.length) return fail('stale')
      return json(200, { ok: true, value: await settleRatings(data[0]) })
    }

    case 'ping': {
      // Oyuncu oyun ekranında: terk kuralı için "buradayım" damgası (ply'a dokunmaz, hamleyle yarışmaz)
      const { data: row } = await admin.from('games').select('id, white_id, black_id, status').eq('id', String(body.gameId)).maybeSingle()
      if (!row) return fail('notFound')
      const patch = seenPatch(row, userId, now)
      if (!patch) return fail('notPlayer')
      if (row.status === 'active') await admin.from('games').update(patch).eq('id', row.id).eq('status', 'active')
      return json(200, { ok: true })
    }

    case 'sweep': {
      // Herhangi bir oturum açmış istemci tetikleyebilir: yalnızca sunucu saatine göre kesinleşmiş sonuçları yazar
      return json(200, { ok: true, value: { ended: await sweepExpired(now) } })
    }

    case 'chat': {
      // Hazır sohbet: yalnızca oyuncular, tanınan mesaj kimliği, hız ve adet sınırı (community.ts)
      const { data: row } = await admin
        .from('games')
        .select('id, white_id, black_id, status, ended_at, chat')
        .eq('id', String(body.gameId))
        .maybeSingle()
      if (!row) return fail('notFound')
      const r = appendChat(row, userId, body.msg, now)
      if (!r.ok) return fail(r.error)
      // Koşullu yazım: arada başka mesaj eklendiyse (aynı anda iki mesaj) biri "stale" alır, istemci tekrar dener
      let { data, error } = await admin
        .from('games')
        .update({ chat: r.chat })
        .eq('id', row.id)
        .eq('chat', JSON.stringify(row.chat ?? []))
        .select(GAME_COLS)
      // jsonb karşılaştırması bir nedenle reddedilirse koşulsuz yaz (en kötü durumda aynı anda gelen bir mesaj kaybolur)
      if (error) ({ data, error } = await admin.from('games').update({ chat: r.chat }).eq('id', row.id).select(GAME_COLS))
      if (error) return fail('db', 500)
      if (!data?.length) return fail('stale')
      return json(200, { ok: true, value: data[0] })
    }

    case 'seek': {
      const tc = LIVE_TIME_CONTROLS.find((t) => t.id === body.tc)
      if (!tc) return fail('badTimeControl')
      const category = categoryOf(tc.initialMs, tc.incrementMs)
      await sweepExpired(now).catch(() => 0)
      // Misafirin puanı yok: eşleşme aralığı için başlangıç puanı kullanılır
      const me = guest ? { rating: DEFAULT_START, rd: 350 } : await ratingOf(userId, category)
      const { data, error } = await admin.rpc('match_seek', {
        p_user: userId,
        p_initial: tc.initialMs,
        p_increment: tc.incrementMs,
        p_category: category,
        p_rating: me.rating,
        p_rd: me.rd,
        p_guest: guest
      })
      if (error) return fail('db', 500)
      return json(200, { ok: true, value: { gameId: (data as string | null) ?? null } })
    }

    case 'unseek': {
      await admin.from('match_queue').delete().eq('user_id', userId)
      return json(200, { ok: true })
    }

    case 'rematch': {
      const { data: row } = await admin.from('games').select(GAME_COLS).eq('id', String(body.gameId)).maybeSingle()
      if (!row) return fail('notFound')
      const step = rematchStep(row as RematchRow, userId, now)
      if (step.kind === 'error') return fail(step.error)
      if (step.kind === 'existing') return json(200, { ok: true, value: { gameId: step.gameId } })
      if (step.kind === 'offer') {
        // Koşullu yazım: arada rakip de istediyse (offer değişti) yeniden denensin
        const q = admin.from('games').update({ rematch_offer: step.offer }).eq('id', row.id).is('rematch_id', null)
        const { data } = await (row.rematch_offer === null ? q.is('rematch_offer', null) : q.eq('rematch_offer', row.rematch_offer)).select('id')
        if (!data?.length) return fail('stale')
        return json(200, { ok: true, value: { gameId: null } })
      }
      // İki taraf da istedi: renkler değişmiş yeni oyun. Dereceliyse yine dereceli (iki hesaplı oyuncu).
      const rated = row.rated === true
      const [w, b] = rated
        ? await Promise.all([ratingOf(step.white_id, row.category), ratingOf(step.black_id, row.category)])
        : [null, null]
      const { data: created, error } = await admin
        .from('games')
        .insert({
          white_id: step.white_id,
          black_id: step.black_id,
          category: row.category,
          rated,
          initial_ms: row.initial_ms,
          increment_ms: row.increment_ms,
          white_ms: row.initial_ms,
          black_ms: row.initial_ms,
          status: 'active',
          last_move_at: new Date(now).toISOString(),
          white_rating: w?.rating ?? null,
          black_rating: b?.rating ?? null
        })
        .select('id')
        .single()
      if (error) return fail('db', 500)
      // Aynı anda iki istek: yalnızca biri bağlanır, diğerinin açtığı oyun iptal edilir
      const { data: linked } = await admin
        .from('games')
        .update({ rematch_id: created.id, rematch_offer: null })
        .eq('id', row.id)
        .is('rematch_id', null)
        .select('id')
      if (!linked?.length) {
        await admin.from('games').delete().eq('id', created.id)
        const { data: again } = await admin.from('games').select('rematch_id').eq('id', row.id).maybeSingle()
        return json(200, { ok: true, value: { gameId: again?.rematch_id ?? null } })
      }
      return json(200, { ok: true, value: { gameId: created.id } })
    }

    case 'declineRematch': {
      const { data: row } = await admin.from('games').select(GAME_COLS).eq('id', String(body.gameId)).maybeSingle()
      if (!row) return fail('notFound')
      if (!canDeclineRematch(row as RematchRow, userId)) return fail('noOffer')
      await admin.from('games').update({ rematch_offer: 'no' }).eq('id', row.id).is('rematch_id', null)
      return json(200, { ok: true })
    }

    case 'challenge': {
      // Arkadaşa doğrudan meydan okuma: yalnızca karşılıklı arkadaşlar, misafir yok
      if (guest) return fail('guest')
      const tc = LIVE_TIME_CONTROLS.find((t) => t.id === body.tc)
      if (!tc) return fail('badTimeControl')
      const friendId = String(body.friendId ?? '')
      const { data: ok } = await admin.rpc('are_friends', { a: userId, b: friendId })
      if (ok !== true) return fail('notFriend')
      const pick = body.color === 'w' || body.color === 'b' ? body.color : Math.random() < 0.5 ? 'w' : 'b'
      await admin
        .from('games')
        .update({ status: 'aborted', termination: 'cancel', invite_code: null, ended_at: new Date(now).toISOString() })
        .eq('status', 'waiting')
        .or(`white_id.eq.${userId},black_id.eq.${userId}`)
      for (let attempt = 0; attempt < 5; attempt++) {
        const code = makeInviteCode()
        const { data, error } = await admin
          .from('games')
          .insert({
            white_id: pick === 'w' ? userId : null,
            black_id: pick === 'b' ? userId : null,
            challenged_id: friendId,
            category: categoryOf(tc.initialMs, tc.incrementMs),
            rated: false,
            initial_ms: tc.initialMs,
            increment_ms: tc.incrementMs,
            white_ms: tc.initialMs,
            black_ms: tc.initialMs,
            invite_code: code,
            status: 'waiting'
          })
          .select('id')
          .single()
        if (!error) return json(200, { ok: true, value: { gameId: data.id, code } })
        if (error.code !== '23505') return fail('db', 500)
      }
      return fail('db', 500)
    }

    case 'declineChallenge': {
      const { data } = await admin
        .from('games')
        .update({ status: 'aborted', termination: 'declined', invite_code: null, ended_at: new Date(now).toISOString() })
        .eq('id', String(body.gameId))
        .eq('status', 'waiting')
        .eq('challenged_id', userId)
        .select('id')
      return data?.length ? json(200, { ok: true }) : fail('notFound')
    }

    case 'deleteAccount': {
      // Hesap silme (Store/GDPR): auth kullanıcısı silinince profil, puanlar ve kuyruk kaydı zincirleme silinir;
      // geçmiş oyunlarda oyuncu alanı boşalır (on delete set null). Süren oyunlar önce terk sayılır.
      const { data: open } = await admin.from('games').select(GAME_COLS).in('status', ['waiting', 'active']).or(`white_id.eq.${userId},black_id.eq.${userId}`)
      for (const g of (open ?? []) as GameRow[]) {
        if (g.status === 'waiting') {
          await admin.from('games').update({ status: 'aborted', termination: 'cancel', invite_code: null, ended_at: new Date(now).toISOString() }).eq('id', g.id)
          continue
        }
        const r = applyAction(g, { type: g.ply < 2 ? 'abort' : 'resign' }, userId, now)
        if (r.ok) {
          const { data } = await admin.from('games').update(r.patch).eq('id', g.id).eq('ply', g.ply).select(GAME_COLS)
          if (data?.length) await settleRatings(data[0])
        }
      }
      const { error } = await admin.auth.admin.deleteUser(userId)
      if (error) return fail('db', 500)
      return json(200, { ok: true })
    }

    default:
      return fail('badRequest')
  }
}
