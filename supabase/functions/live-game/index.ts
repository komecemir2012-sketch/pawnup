/**
 * live-game Edge Function: canlı oyunun tek yazarı. İstemci (PawnUp uygulaması) oturum belirteciyle çağırır;
 * kullanıcı belirteçten doğrulanır, oyun satırı service_role ile okunup yazılır. Kurallar `_shared/liveGame.ts`.
 *
 * İstek gövdesi: { op: 'create' | 'join' | 'cancel' | 'act', ... }
 */
import { createClient } from '@supabase/supabase-js'
import {
  applyAction,
  categoryOf,
  LIVE_TIME_CONTROLS,
  makeInviteCode,
  normalizeInviteCode,
  type GameAction,
  type GameRow
} from '../_shared/liveGame.ts'

const URL_ = Deno.env.get('SUPABASE_URL')!
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const admin = createClient(URL_, SERVICE_KEY, { auth: { persistSession: false } })

// Her yanıtta sunucu saati: uygulama saat farkını buna göre düzeltir
const json = (status: number, body: Record<string, unknown>): Response =>
  new Response(JSON.stringify({ ...body, server_now: Date.now() }), { status, headers: { 'content-type': 'application/json' } })
const fail = (error: string, status = 400): Response => json(status, { ok: false, error })

const GAME_COLS =
  'id, white_id, black_id, status, category, invite_code, initial_ms, increment_ms, fen, moves, ply, white_ms, black_ms, last_move_at, draw_offer, result, termination, ended_at'

Deno.serve(async (req) => {
  if (req.method !== 'POST') return fail('method', 405)
  const jwt = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  const { data: auth } = await admin.auth.getUser(jwt)
  const userId = auth.user?.id
  if (!userId) return fail('unauthorized', 401)

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return fail('badRequest')
  }
  const now = Date.now()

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
      const code = normalizeInviteCode(body.code)
      if (!code) return fail('badCode')
      const { data: g } = await admin.from('games').select('id, white_id, black_id, status').eq('invite_code', code).maybeSingle()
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
        .update(r.patch)
        .eq('id', row.id)
        .eq('ply', row.ply)
        .eq('status', 'active')
        .select(GAME_COLS)
      if (error) return fail('db', 500)
      if (!data?.length) return fail('stale')
      return json(200, { ok: true, value: data[0] })
    }

    default:
      return fail('badRequest')
  }
})
