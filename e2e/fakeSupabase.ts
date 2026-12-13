/**
 * Tarayıcı (web sürümü) testleri ve önizleme görüntüleri için küçük sahte Supabase: auth, REST okumaları,
 * RPC'ler (arkadaşlık, liderlik) ve `live-game` fonksiyonu (gerçek kurallar: _shared/liveGame.ts + social.ts).
 * Realtime (websocket) yoktur; uygulama yoklamaya düşer. CORS açıktır (tarayıcı doğrudan bağlanır).
 * Test kodu durumu doğrudan değiştirebilir (ör. rakibin hamlesi, rakibin rövanş isteği).
 */
import { createServer, type Server } from 'node:http'
import { applyAction, categoryOf, LIVE_TIME_CONTROLS, makeInviteCode, normalizeInviteCode, START_FEN, type GameRow } from '../supabase/functions/_shared/liveGame'
import { rateGame } from '../supabase/functions/_shared/glicko1'
import { canAnswerChallenge, canDeclineRematch, rematchStep, type RematchRow } from '../supabase/functions/_shared/social'
import { leagueWeek, POINTS } from '../supabase/functions/_shared/leagues'
import { isAvatarColor, isFlair } from '../supabase/functions/_shared/profileStyle'

export interface FakeUser {
  id: string
  email: string
  password: string
  username: string
  guest?: boolean
  createdAt?: string
  avatarColor?: string | null
  flair?: string | null
  /** son görülme (ms; touch_seen) */
  seenAt?: number
}
export type FakeGame = GameRow & {
  invite_code: string | null
  category: string
  created_at: string
  rated: boolean
  white_rating: number | null
  black_rating: number | null
  white_delta: number | null
  black_delta: number | null
  rematch_offer: 'w' | 'b' | 'no' | null
  rematch_id: string | null
  challenged_id: string | null
}
export interface FakeRating {
  rating: number
  rd: number
  vol: number
  games: number
}

export function createFakeSupabase() {
  const users: FakeUser[] = []
  const games: FakeGame[] = []
  const ratings = new Map<string, FakeRating>()
  const friendships: { user_id: string; friend_id: string; status: 'pending' | 'accepted' }[] = []
  const queue = new Map<string, string>()
  const requests: string[] = []

  const ratingOf = (uid: string, cat: string): FakeRating => {
    const k = `${uid}|${cat}`
    if (!ratings.has(k)) ratings.set(k, { rating: 800, rd: 350, vol: 0.06, games: 0 })
    return ratings.get(k)!
  }
  const tcOf = (id: string): [number, number] => {
    const x = LIVE_TIME_CONTROLS.find((c) => c.id === id) ?? LIVE_TIME_CONTROLS.find((c) => c.id === '5+3')!
    return [x.initialMs, x.incrementMs]
  }
  function newGame(white: string | null, black: string | null, tc: string, extra: Partial<FakeGame> = {}): FakeGame {
    const [ini, inc] = tcOf(tc)
    const g: FakeGame = {
      id: `g${games.length + 1}-${Math.random().toString(36).slice(2, 8)}`,
      white_id: white, black_id: black, status: 'waiting', initial_ms: ini, increment_ms: inc, fen: START_FEN, moves: [], ply: 0,
      white_ms: ini, black_ms: ini, last_move_at: null, draw_offer: null, result: null, termination: null, ended_at: null,
      invite_code: null, category: categoryOf(ini, inc), created_at: new Date().toISOString(), rated: false,
      white_rating: null, black_rating: null, white_delta: null, black_delta: null, rematch_offer: null, rematch_id: null, challenged_id: null,
      ...extra
    }
    games.push(g)
    return g
  }
  const areFriends = (a: string, b: string): boolean =>
    friendships.some((f) => f.status === 'accepted' && ((f.user_id === a && f.friend_id === b) || (f.user_id === b && f.friend_id === a)))

  function settle(g: FakeGame): void {
    if (!(g.rated && g.status === 'finished' && g.result && g.white_id && g.black_id)) return
    const w = ratingOf(g.white_id, g.category)
    const b = ratingOf(g.black_id, g.category)
    const res = rateGame(w, b, g.result)
    Object.assign(g, { white_rating: w.rating, black_rating: b.rating, white_delta: res.whiteDelta, black_delta: res.blackDelta })
    Object.assign(w, res.white, { games: w.games + 1 })
    Object.assign(b, res.black, { games: b.games + 1 })
  }

  type Out = [number, Record<string, unknown>]
  const ok = (value?: unknown): Out => [200, { ok: true, ...(value === undefined ? {} : { value }) }]
  const bad = (error: string): Out => [400, { ok: false, error }]

  /** live-game fonksiyonunun sahte karşılığı */
  function liveFn(userId: string, body: Record<string, any>): Out {
    const me = users.find((u) => u.id === userId)
    switch (body.op) {
      case 'create': {
        const color = body.color === 'b' ? 'b' : 'w'
        const g = newGame(color === 'w' ? userId : null, color === 'b' ? userId : null, body.tc, { invite_code: makeInviteCode() })
        return ok({ gameId: g.id, code: g.invite_code })
      }
      case 'join': {
        const g =
          typeof body.gameId === 'string'
            ? games.find((x) => x.id === body.gameId && canAnswerChallenge(x, userId))
            : games.find((x) => x.invite_code === normalizeInviteCode(body.code) && x.status === 'waiting')
        if (!g) return bad('badCode')
        if (g.white_id === userId || g.black_id === userId) return bad('ownGame')
        Object.assign(g, g.white_id ? { black_id: userId } : { white_id: userId }, { status: 'active', invite_code: null, last_move_at: new Date().toISOString() })
        return ok({ gameId: g.id })
      }
      case 'cancel': {
        const g = games.find((x) => x.id === body.gameId && x.status === 'waiting')
        if (!g) return bad('notFound')
        Object.assign(g, { status: 'aborted', termination: 'cancel', invite_code: null })
        return ok()
      }
      case 'act': {
        const g = games.find((x) => x.id === body.gameId)
        if (!g) return bad('notFound')
        const r = applyAction(g, body.action, userId, Date.now())
        if (!r.ok) return bad(r.error)
        Object.assign(g, r.patch)
        settle(g)
        return ok(g)
      }
      case 'seek': {
        const mine = games.find((g) => g.status === 'active' && (g.white_id === userId || g.black_id === userId))
        if (mine) return ok({ gameId: mine.id })
        queue.set(userId, body.tc)
        return ok({ gameId: null })
      }
      case 'unseek':
        queue.delete(userId)
        return ok()
      case 'rematch': {
        const g = games.find((x) => x.id === body.gameId)
        if (!g) return bad('notFound')
        const step = rematchStep(g as RematchRow, userId, Date.now())
        if (step.kind === 'error') return bad(step.error)
        if (step.kind === 'existing') return ok({ gameId: step.gameId })
        if (step.kind === 'offer') {
          g.rematch_offer = step.offer
          return ok({ gameId: null })
        }
        const tc = `${g.initial_ms / 60_000}+${g.increment_ms / 1000}`
        const n = newGame(step.white_id, step.black_id, tc, {
          status: 'active', rated: g.rated, last_move_at: new Date().toISOString(),
          white_rating: g.rated ? ratingOf(step.white_id, g.category).rating : null,
          black_rating: g.rated ? ratingOf(step.black_id, g.category).rating : null
        })
        Object.assign(g, { rematch_id: n.id, rematch_offer: null })
        return ok({ gameId: n.id })
      }
      case 'declineRematch': {
        const g = games.find((x) => x.id === body.gameId)
        if (!g || !canDeclineRematch(g as RematchRow, userId)) return bad('noOffer')
        g.rematch_offer = 'no'
        return ok()
      }
      case 'challenge': {
        if (me?.guest) return bad('guest')
        if (!areFriends(userId, String(body.friendId))) return bad('notFriend')
        const color = body.color === 'w' || body.color === 'b' ? body.color : 'w'
        const g = newGame(color === 'w' ? userId : null, color === 'b' ? userId : null, body.tc, { invite_code: makeInviteCode(), challenged_id: String(body.friendId) })
        return ok({ gameId: g.id, code: g.invite_code })
      }
      case 'declineChallenge': {
        const g = games.find((x) => x.id === body.gameId && canAnswerChallenge(x, userId))
        if (!g) return bad('notFound')
        Object.assign(g, { status: 'aborted', termination: 'declined', invite_code: null, ended_at: new Date().toISOString() })
        return ok()
      }
      default:
        return bad('badRequest')
    }
  }

  /** SQL fonksiyonlarının sahte karşılıkları */
  function rpcFn(name: string, uid: string | null, a: Record<string, any>): [number, unknown] {
    const me = uid ? users.find((u) => u.id === uid) : undefined
    switch (name) {
      case 'username_available':
        return [200, !users.some((u) => u.username.toLowerCase() === String(a.name).toLowerCase())]
      case 'friend_request': {
        if (!me || me.guest) return [200, 'guest']
        const other = users.find((u) => u.username.toLowerCase() === String(a.p_username).toLowerCase() && !u.guest)
        if (!other) return [200, 'notFound']
        if (other.id === me.id) return [200, 'self']
        const ex = friendships.find((f) => (f.user_id === me.id && f.friend_id === other.id) || (f.user_id === other.id && f.friend_id === me.id))
        if (ex) {
          if (ex.status === 'accepted' || ex.user_id === me.id) return [200, 'already']
          ex.status = 'accepted'
          return [200, 'accepted']
        }
        friendships.push({ user_id: me.id, friend_id: other.id, status: 'pending' })
        return [200, 'sent']
      }
      case 'friend_respond': {
        const i = friendships.findIndex((f) => f.user_id === a.p_other && f.friend_id === uid && f.status === 'pending')
        if (i < 0) return [200, false]
        if (a.p_accept) friendships[i].status = 'accepted'
        else friendships.splice(i, 1)
        return [200, true]
      }
      case 'friend_remove': {
        const before = friendships.length
        for (let i = friendships.length - 1; i >= 0; i--) {
          const f = friendships[i]
          if ((f.user_id === uid && f.friend_id === a.p_other) || (f.user_id === a.p_other && f.friend_id === uid)) friendships.splice(i, 1)
        }
        return [200, friendships.length < before]
      }
      case 'leaderboard': {
        const week = a.p_period === 'week'
        const since = Date.now() - 7 * 86_400_000
        const rows = users
          .filter((u) => !u.guest)
          .map((u) => {
            const r = ratingOf(u.id, a.p_category)
            const wk = games.filter(
              (g) => g.status === 'finished' && g.rated && g.category === a.p_category && g.ended_at && Date.parse(g.ended_at) > since && (g.white_id === u.id || g.black_id === u.id)
            )
            const gain = wk.reduce((s, g) => s + ((g.white_id === u.id ? g.white_delta : g.black_delta) ?? 0), 0)
            return { user_id: u.id, username: u.username, rating: r.rating, games: week ? wk.length : r.games, gain, wk: wk.length }
          })
          .filter((r) => (week ? r.wk > 0 : r.games >= 5))
          .sort((x, y) => (week ? y.gain - x.gain : y.rating - x.rating) || y.rating - x.rating || x.username.localeCompare(y.username))
          .map(({ wk: _wk, ...r }, i) => ({ rank: i + 1, ...r }))
        const limit = Math.min(Math.max(Number(a.p_limit) || 50, 1), 100)
        return [200, rows.filter((r) => r.rank <= limit || r.user_id === uid)]
      }
      case 'touch_seen':
        if (me && !me.guest) me.seenAt = Date.now()
        return [200, null]
      case 'friends_seen': {
        const ids = friendships
          .filter((f) => f.status === 'accepted' && (f.user_id === uid || f.friend_id === uid))
          .map((f) => (f.user_id === uid ? f.friend_id : f.user_id))
        return [200, users.filter((u) => ids.includes(u.id) && u.seenAt).map((u) => ({ user_id: u.id, seen_at: new Date(u.seenAt!).toISOString() }))]
      }
      case 'league_standings': {
        // sahte: herkes tek grupta (Bronz), bu haftanın dereceli oyunları
        if (!me || me.guest) return [200, []]
        const week = leagueWeek(Date.now())
        const start = Date.parse(`${week}T00:00:00Z`) - 3 * 3_600_000
        const rows = users
          .filter((u) => !u.guest)
          .map((u) => {
            const gs = games.filter(
              (g) => g.status === 'finished' && g.rated && g.ended_at && Date.parse(g.ended_at) >= start && (g.white_id === u.id || g.black_id === u.id)
            )
            const res = gs.map((g) => (g.result === '1/2-1/2' ? 'd' : (g.result === '1-0') === (g.white_id === u.id) ? 'w' : 'l'))
            const wins = res.filter((x) => x === 'w').length
            const draws = res.filter((x) => x === 'd').length
            return { u, wins, draws, losses: res.length - wins - draws, games: res.length, points: wins * POINTS.win + draws * POINTS.draw }
          })
          .filter((r) => r.games > 0 || r.u.id === uid)
          .sort((a, b) => b.points - a.points || b.wins - a.wins || a.u.username.localeCompare(b.u.username))
        const ends = new Date(start + 7 * 86_400_000).toISOString()
        return [
          200,
          rows.map((r, i) => ({
            week, tier: 0, grp: 1, rank: i + 1, user_id: r.u.id, username: r.u.username, points: r.points, wins: r.wins,
            draws: r.draws, losses: r.losses, games: r.games, is_me: r.u.id === uid, ends_at: ends
          }))
        ]
      }
      case 'league_last_result':
        return [200, []]
      default:
        return [404, { message: `bilinmeyen rpc ${name}` }]
    }
  }

  const uidFrom = (auth: string | undefined): string | null => {
    try {
      return JSON.parse(Buffer.from((auth ?? '').split(' ')[1].split('.')[1], 'base64url').toString()).sub ?? null
    } catch {
      return null
    }
  }
  const userJson = (u: FakeUser): Record<string, unknown> => ({
    id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, email_confirmed_at: new Date().toISOString(),
    identities: [{ id: u.id }], user_metadata: { username: u.username }, app_metadata: {}, is_anonymous: !!u.guest, created_at: u.createdAt ?? '2026-12-01T10:00:00Z'
  })
  const session = (u: FakeUser): Record<string, unknown> => {
    const b64 = (o: object): string => Buffer.from(JSON.stringify(o)).toString('base64url')
    const exp = Math.floor(Date.now() / 1000) + 3600
    const token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: u.id, exp, role: 'authenticated', email: u.email })}.imza`
    return { access_token: token, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: `r-${u.id}`, user: userJson(u) }
  }

  /** PostgREST süzgeçlerinden kullanılanlar: eq / in / or(white_id…,black_id…) / or(user_id…,friend_id…) */
  function filterRows<T extends Record<string, any>>(rows: T[], q: URLSearchParams): T[] {
    let out = rows
    for (const [k, v] of q.entries()) {
      if (['select', 'order', 'limit', 'or'].includes(k)) continue
      if (v.startsWith('eq.')) out = out.filter((r) => String(r[k]) === v.slice(3))
      else if (v.startsWith('in.(')) {
        const set = v.slice(4, -1).split(',').map((x) => x.replace(/^"|"$/g, ''))
        out = out.filter((r) => set.includes(String(r[k])))
      }
    }
    const or = q.get('or')
    if (or) {
      const parts = or.replace(/^\(|\)$/g, '').split(',').map((p) => p.split('.eq.'))
      out = out.filter((r) => parts.some(([col, val]) => String(r[col]) === val))
    }
    const limit = Number(q.get('limit'))
    return limit ? out.slice(0, limit) : out
  }

  const server: Server = createServer((req, res) => {
    let raw = ''
    req.on('data', (c) => (raw += c))
    req.on('end', () => {
      const url = new URL(req.url ?? '/', 'http://x')
      const cors = {
        'access-control-allow-origin': req.headers.origin ?? '*',
        'access-control-allow-headers': '*',
        'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS',
        'access-control-expose-headers': 'content-range'
      }
      if (req.method === 'OPTIONS') {
        res.writeHead(204, cors)
        return res.end()
      }
      requests.push(`${req.method} ${url.pathname}`)
      const single = String(req.headers.accept ?? '').includes('vnd.pgrst.object')
      const send = (status: number, data: unknown): void => {
        res.writeHead(status, { 'content-type': 'application/json', ...cors })
        res.end(JSON.stringify(single && Array.isArray(data) ? (data[0] ?? null) : data))
      }
      const input = raw ? (JSON.parse(raw) as Record<string, any>) : {}
      const fail = (status: number, code: string, msg: string): void => send(status, { code: status, error_code: code, msg })
      const uid = uidFrom(req.headers.authorization)
      const p = url.pathname

      if (req.method === 'POST' && p === '/functions/v1/live-game') {
        if (!uid) return fail(401, 'unauthorized', 'no user')
        const [st, out] = liveFn(uid, input)
        return send(st, { ...out, server_now: Date.now() })
      }
      if (req.method === 'POST' && p.startsWith('/rest/v1/rpc/')) {
        const [st, out] = rpcFn(p.slice('/rest/v1/rpc/'.length), uid, input)
        return send(st, out)
      }
      if (req.method === 'GET' && p === '/rest/v1/games') {
        // RLS taklidi: bekleyen oyunu oyuncular ve davet edilen kişi görür
        let rows = games.filter((g) => g.status !== 'waiting' || g.white_id === uid || g.black_id === uid || g.challenged_id === uid)
        rows = [...rows].sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : b.id.localeCompare(a.id)))
        return send(200, filterRows(rows, url.searchParams))
      }
      if (req.method === 'GET' && p === '/rest/v1/profiles') {
        const rows = users.map((u) => ({
          id: u.id, username: u.username, created_at: u.createdAt ?? '2026-12-01T10:00:00Z', is_guest: !!u.guest,
          avatar_color: u.avatarColor ?? null, flair: u.flair ?? null
        }))
        return send(200, filterRows(rows, url.searchParams))
      }
      if (req.method === 'PATCH' && p === '/rest/v1/profiles') {
        // RLS taklidi: yalnızca kendi satırı, yalnızca görünüm sütunları (check kısıtları gibi)
        const me = users.find((u) => u.id === uid && url.searchParams.get('id') === `eq.${uid}`)
        if (!me) return send(200, [])
        if ((input.avatar_color !== null && !isAvatarColor(input.avatar_color)) || (input.flair !== null && !isFlair(input.flair))) {
          return send(400, { code: '23514', message: 'check constraint' })
        }
        me.avatarColor = input.avatar_color
        me.flair = input.flair
        res.writeHead(204, cors)
        return res.end()
      }
      if (req.method === 'GET' && p === '/rest/v1/ratings') {
        const u = url.searchParams.get('user_id')?.replace(/^eq\./, '') ?? ''
        if (users.find((x) => x.id === u)?.guest) return send(200, [])
        return send(200, ['bullet', 'blitz', 'rapid'].map((c) => ({ category: c, ...ratingOf(u, c) })))
      }
      if (req.method === 'GET' && p === '/rest/v1/friendships') {
        const rows = friendships.filter((f) => f.user_id === uid || f.friend_id === uid)
        return send(200, filterRows(rows, url.searchParams))
      }
      switch (`${req.method} ${p}`) {
        case 'POST /auth/v1/token': {
          if (url.searchParams.get('grant_type') === 'refresh_token') {
            const u = users.find((x) => `r-${x.id}` === input.refresh_token)
            return u ? send(200, session(u)) : fail(400, 'refresh_token_not_found', 'not found')
          }
          const u = users.find((x) => x.email === input.email && x.password === input.password)
          if (!u) return fail(400, 'invalid_credentials', 'Invalid login credentials')
          return send(200, session(u))
        }
        case 'GET /auth/v1/user': {
          const u = users.find((x) => x.id === uid)
          return u ? send(200, userJson(u)) : fail(401, 'bad_jwt', 'no user')
        }
        case 'POST /auth/v1/logout':
          res.writeHead(204, cors)
          return res.end()
        default:
          return fail(404, 'not_found', `bilinmeyen uç: ${p}`)
      }
    })
  })

  return {
    server,
    users,
    games,
    ratings,
    friendships,
    requests,
    ratingOf,
    newGame,
    liveFn,
    settle,
    listen: (port = 0): Promise<number> =>
      new Promise((r) => server.listen(port, '127.0.0.1', () => r((server.address() as { port: number }).port))),
    close: (): void => {
      server.close()
    }
  }
}
export type FakeSupabase = ReturnType<typeof createFakeSupabase>
