/**
 * Çevrimiçi hesap ekranı (Supabase). Gerçek sunucu yerine yerelde küçük bir sahte Supabase (auth + rpc) çalışır;
 * uygulama ona PAWNUP_SUPABASE_URL ile bağlanır. Doğrulananlar:
 *  - çevrimdışı modda ekran "kapalı" der, misafirde "önce profil seç" der,
 *  - kayıt → 6 haneli kod → giriş yapılmış hesap akışı,
 *  - oturum profil klasöründe saklanır ve uygulama yeniden açılınca sürer,
 *  - çıkış yapılabilir, yanlış şifre hatası gösterilir,
 *  - arayüz (renderer) hiçbir dış istek yapmaz; istekler ana süreçten gider.
 */
import { test, expect } from '@playwright/test'
import { _electron as electron } from '@playwright/test'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { appInfo, clickSquare, isWeb, launchApp, ROOT } from './helpers'
import { applyAction, categoryOf, expirePatch, makeInviteCode, normalizeInviteCode, seenPatch, START_FEN, type GameRow } from '../supabase/functions/_shared/liveGame'
import { rateGame } from '../supabase/functions/_shared/glicko1'
import { appendChat, type ChatEntry } from '../supabase/functions/_shared/community'

// Sahte sunucu Electron ana sürecine ortam değişkeniyle bağlanır; web sürümünün çevrimiçi kodu aynıdır (src/web/cloud.ts)
test.skip(isWeb, 'çevrimiçi uçtan uca testler yalnızca masaüstünde')

// ---- sahte Supabase -------------------------------------------------------------
interface FakeUser {
  id: string
  email: string
  password: string
  username: string
  confirmed: boolean
}
const users: FakeUser[] = []
const requests: string[] = []
const CODE = '123456'
type FakeGame = GameRow & {
  invite_code: string | null
  category: string
  created_at: string
  rated: boolean
  white_rating: number | null
  black_rating: number | null
  white_delta: number | null
  black_delta: number | null
  chat: ChatEntry[]
}
type FakeRating = { rating: number; rd: number; vol: number; games: number }
const ratings = new Map<string, FakeRating>()
const ratingOf = (uid: string, cat: string): FakeRating => {
  const k = `${uid}|${cat}`
  if (!ratings.has(k)) ratings.set(k, { rating: 800, rd: 350, vol: 0.06, games: 0 })
  return ratings.get(k)!
}
const queue = new Map<string, { tc: string; at: number }>()
const TCS: Record<string, [number, number]> = { '5+3': [300_000, 3_000], '3+0': [180_000, 0] }
function newGame(white: string | null, black: string | null, tc: string, extra: Partial<FakeGame> = {}): FakeGame {
  const [ini, inc] = TCS[tc] ?? TCS['5+3']
  const g: FakeGame = {
    id: `g${games.length + 1}`, white_id: white, black_id: black, status: 'waiting',
    initial_ms: ini, increment_ms: inc, fen: START_FEN, moves: [], ply: 0, white_ms: ini, black_ms: ini, last_move_at: null,
    draw_offer: null, result: null, termination: null, ended_at: null, invite_code: null, category: categoryOf(ini, inc),
    created_at: new Date().toISOString(), rated: false, white_rating: null, black_rating: null, white_delta: null, black_delta: null, chat: [],
    white_seen_at: null, black_seen_at: null,
    ...extra
  }
  games.push(g)
  return g
}
const games: FakeGame[] = []
/** live-game `act` cevabının gecikmesi (yarış testi) */
let actReplyDelayMs = 0
// bildirimler, geri bildirimler, bulut yedekleri (REST tabloları)
const reports: Record<string, unknown>[] = []
const feedback: Record<string, unknown>[] = []
const backups = new Map<string, Record<string, unknown>>()

/** Sahte live-game fonksiyonu: gerçek kurallar (_shared/liveGame.ts) ile. */
function liveFn(userId: string, body: Record<string, any>): [number, Record<string, unknown>] {
  if (body.op === 'create') {
    const color = body.color === 'b' ? 'b' : 'w'
    const g = newGame(color === 'w' ? userId : null, color === 'b' ? userId : null, body.tc, { invite_code: makeInviteCode() })
    return [200, { ok: true, value: { gameId: g.id, code: g.invite_code } }]
  }
  if (body.op === 'seek') {
    const mine = games.find((g) => g.status === 'active' && (g.white_id === userId || g.black_id === userId))
    if (mine) {
      queue.delete(userId)
      return [200, { ok: true, value: { gameId: mine.id } }]
    }
    const opp = [...queue.entries()].find(([u, q]) => u !== userId && q.tc === body.tc)
    if (!opp) {
      queue.set(userId, { tc: body.tc, at: Date.now() })
      return [200, { ok: true, value: { gameId: null } }]
    }
    queue.delete(opp[0])
    queue.delete(userId)
    const cat = categoryOf(...(TCS[body.tc] ?? TCS['5+3']))
    // sahte sunucuda renk sabit: kuyrukta bekleyen beyaz
    const g = newGame(opp[0], userId, body.tc, {
      status: 'active', rated: true, last_move_at: new Date().toISOString(),
      white_rating: ratingOf(opp[0], cat).rating, black_rating: ratingOf(userId, cat).rating
    })
    return [200, { ok: true, value: { gameId: g.id } }]
  }
  if (body.op === 'deleteAccount') {
    const i = users.findIndex((u) => u.id === userId)
    if (i >= 0) users.splice(i, 1)
    return [200, { ok: true }]
  }
  if (body.op === 'unseek') {
    queue.delete(userId)
    return [200, { ok: true }]
  }
  if (body.op === 'join') return joinGame(normalizeInviteCode(body.code), userId)
  if (body.op === 'cancel') {
    const g = games.find((x) => x.id === body.gameId && x.status === 'waiting')
    if (!g) return [400, { ok: false, error: 'notFound' }]
    Object.assign(g, { status: 'aborted', termination: 'cancel', invite_code: null })
    return [200, { ok: true }]
  }
  if (body.op === 'act') return actOn(body.gameId, userId, body.action)
  if (body.op === 'ping') {
    const g = games.find((x) => x.id === body.gameId)
    const p = g && seenPatch(g, userId, Date.now())
    if (!g || !p) return [400, { ok: false, error: 'notFound' }]
    if (g.status === 'active') Object.assign(g, p)
    return [200, { ok: true }]
  }
  if (body.op === 'sweep') {
    let ended = 0
    for (const g of games) {
      const p = expirePatch(g, Date.now())
      if (p) {
        Object.assign(g, p)
        ended++
      }
    }
    return [200, { ok: true, value: { ended } }]
  }
  if (body.op === 'chat') {
    const g = games.find((x) => x.id === body.gameId)
    if (!g) return [400, { ok: false, error: 'notFound' }]
    const r = appendChat(g, userId, body.msg, Date.now())
    if (!r.ok) return [400, { ok: false, error: r.error }]
    g.chat = r.chat
    return [200, { ok: true, value: g }]
  }
  return [400, { ok: false, error: 'badRequest' }]
}
function joinGame(code: string | null, userId: string): [number, Record<string, unknown>] {
  const g = games.find((x) => x.invite_code === code && x.status === 'waiting')
  if (!g) return [400, { ok: false, error: 'badCode' }]
  if (g.white_id === userId || g.black_id === userId) return [400, { ok: false, error: 'ownGame' }]
  Object.assign(g, g.white_id ? { black_id: userId } : { white_id: userId }, { status: 'active', invite_code: null, last_move_at: new Date().toISOString() })
  return [200, { ok: true, value: { gameId: g.id } }]
}
function actOn(gameId: string, userId: string, action: any): [number, Record<string, unknown>] {
  const g = games.find((x) => x.id === gameId)
  if (!g) return [400, { ok: false, error: 'notFound' }]
  const r = applyAction(g, action, userId, Date.now())
  if (!r.ok) return [400, { ok: false, error: r.error }]
  Object.assign(g, r.patch, seenPatch(g, userId, Date.now()))
  if (g.rated && g.status === 'finished' && g.result && g.white_id && g.black_id) {
    const w = ratingOf(g.white_id, g.category)
    const b = ratingOf(g.black_id, g.category)
    const res = rateGame(w, b, g.result)
    Object.assign(g, { white_rating: w.rating, black_rating: b.rating, white_delta: res.whiteDelta, black_delta: res.blackDelta })
    Object.assign(w, res.white, { games: w.games + 1 })
    Object.assign(b, res.black, { games: b.games + 1 })
  }
  return [200, { ok: true, value: g }]
}
const uidFrom = (auth: string | undefined): string | null => {
  try {
    return JSON.parse(Buffer.from((auth ?? '').split(' ')[1].split('.')[1], 'base64url').toString()).sub
  } catch {
    return null
  }
}

function userJson(u: FakeUser): Record<string, unknown> {
  return {
    id: u.id,
    aud: 'authenticated',
    role: 'authenticated',
    email: u.email,
    email_confirmed_at: u.confirmed ? new Date().toISOString() : null,
    identities: [{ id: u.id }],
    user_metadata: { username: u.username },
    app_metadata: {},
    created_at: new Date().toISOString()
  }
}
function session(u: FakeUser): Record<string, unknown> {
  // auth-js JWT'yi çözümlemeye çalışır: geçerli biçimde (imzasız) bir belirteç ver
  const b64 = (o: object): string => Buffer.from(JSON.stringify(o)).toString('base64url')
  const exp = Math.floor(Date.now() / 1000) + 3600
  const token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: u.id, exp, role: 'authenticated', email: u.email })}.imza`
  return { access_token: token, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: `r-${u.id}`, user: userJson(u) }
}

function startFake(): Promise<Server> {
  const server = createServer((req, res) => {
    let body = ''
    req.on('data', (c) => (body += c))
    req.on('end', () => {
      const url = new URL(req.url ?? '/', 'http://x')
      requests.push(`${req.method} ${url.pathname}`)
      // tarayıcı önizlemesi (web sürümü) için CORS; masaüstü ana süreci Origin göndermez
      res.setHeader('access-control-allow-origin', '*')
      res.setHeader('access-control-allow-headers', '*')
      res.setHeader('access-control-allow-methods', 'GET, POST, PATCH, DELETE, OPTIONS')
      if (req.method === 'OPTIONS') {
        res.writeHead(204)
        return res.end()
      }
      const json = (status: number, data: unknown): void => {
        res.writeHead(status, { 'content-type': 'application/json' })
        res.end(JSON.stringify(data))
      }
      const input = body ? (JSON.parse(body) as Record<string, any>) : {}
      const fail = (status: number, code: string, msg: string): void => json(status, { code: status, error_code: code, msg })
      const uid = uidFrom(req.headers.authorization)
      if (req.method === 'POST' && url.pathname === '/functions/v1/live-game') {
        if (!uid) return fail(401, 'unauthorized', 'no user')
        const [st, out] = liveFn(uid, input)
        // cevabı geciktir (yazma sunucuda çoktan oldu): Realtime/yoklama cevaptan önce gelirse diye
        if (input.op === 'act' && actReplyDelayMs > 0) return void setTimeout(() => json(st, { ...out, server_now: Date.now() }), actReplyDelayMs)
        return json(st, { ...out, server_now: Date.now() })
      }
      if (req.method === 'GET' && url.pathname === '/rest/v1/games') {
        const q = url.searchParams
        const eq = (k: string): string | null => q.get(k)?.replace(/^eq\./, '') ?? null
        let rows = [...games]
        const id = eq('id')
        if (id) rows = rows.filter((g) => g.id === id)
        const st = q.get('status')
        if (st?.startsWith('eq.')) rows = rows.filter((g) => g.status === st.slice(3))
        else if (st?.startsWith('in.')) rows = rows.filter((g) => st.slice(4, -1).split(',').includes(g.status))
        const or = q.get('or')?.match(/white_id\.eq\.([^,)]+)/)
        if (or) rows = rows.filter((g) => g.white_id === or[1] || g.black_id === or[1])
        // RLS taklidi: bekleyen oyunu yalnızca oyuncular görür
        rows = rows.filter((g) => g.status !== 'waiting' || g.white_id === uid || g.black_id === uid)
        rows.sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : b.id.localeCompare(a.id)))
        return json(200, rows)
      }
      if (url.pathname === '/rest/v1/reports' && req.method === 'POST') {
        if (!uid) return fail(401, 'unauthorized', 'no user')
        if (reports.some((r) => r.reporter_id === uid && r.game_id === input.game_id)) {
          return json(409, { code: '23505', message: 'duplicate key value violates unique constraint', details: null, hint: null })
        }
        reports.push({ ...input, reporter_id: uid })
        res.writeHead(201)
        return res.end()
      }
      if (url.pathname === '/rest/v1/feedback' && req.method === 'POST') {
        feedback.push({ ...input, user_id: uid })
        res.writeHead(201)
        return res.end()
      }
      if (url.pathname === '/rest/v1/cloud_backups') {
        if (!uid) return fail(401, 'unauthorized', 'no user')
        const single = (req.headers.accept ?? '').includes('vnd.pgrst.object')
        const out = (row: Record<string, unknown> | undefined): void =>
          single ? (row ? json(200, row) : json(406, { code: 'PGRST116', message: 'no rows' })) : json(200, row ? [row] : [])
        if (req.method === 'GET') return out(backups.get(uid))
        if (req.method === 'POST') {
          backups.set(uid, { ...input, user_id: uid, updated_at: new Date().toISOString() })
          return out(backups.get(uid))
        }
        if (req.method === 'DELETE') {
          backups.delete(uid)
          res.writeHead(204)
          return res.end()
        }
      }
      if (req.method === 'GET' && url.pathname === '/rest/v1/profiles') {
        const raw = url.searchParams.get('id') ?? ''
        const ids = raw.startsWith('eq.') ? [raw.slice(3)] : raw.replace(/^in\.\(|\)$/g, '').split(',')
        return json(200, users.filter((u) => ids.includes(u.id)).map((u) => ({ id: u.id, username: u.username, created_at: '2026-12-09T10:00:00Z' })))
      }
      if (req.method === 'GET' && url.pathname === '/rest/v1/ratings') {
        const u = url.searchParams.get('user_id')?.replace(/^eq\./, '') ?? ''
        return json(200, ['bullet', 'blitz', 'rapid'].map((c) => ({ category: c, ...ratingOf(u, c) })))
      }
      switch (`${req.method} ${url.pathname}`) {
        case 'POST /rest/v1/rpc/username_available':
          return json(200, !users.some((u) => u.username.toLowerCase() === String(input.name).toLowerCase()))
        case 'POST /auth/v1/signup': {
          const u: FakeUser = { id: `u${users.length + 1}`, email: input.email, password: input.password, username: input.data?.username, confirmed: false }
          users.push(u)
          return json(200, userJson(u))
        }
        case 'POST /auth/v1/verify': {
          const u = users.find((x) => x.email === input.email)
          if (!u || input.token !== CODE) return fail(403, 'otp_expired', 'Token has expired or is invalid')
          u.confirmed = true
          return json(200, session(u))
        }
        case 'POST /auth/v1/token': {
          if (url.searchParams.get('grant_type') === 'refresh_token') {
            const u = users.find((x) => `r-${x.id}` === input.refresh_token)
            return u ? json(200, session(u)) : fail(400, 'refresh_token_not_found', 'not found')
          }
          const u = users.find((x) => x.email === input.email && x.password === input.password)
          if (!u) return fail(400, 'invalid_credentials', 'Invalid login credentials')
          if (!u.confirmed) return fail(400, 'email_not_confirmed', 'Email not confirmed')
          return json(200, session(u))
        }
        case 'POST /auth/v1/logout':
          res.writeHead(204)
          return res.end()
        default:
          return fail(404, 'not_found', `bilinmeyen uç: ${url.pathname}`)
      }
    })
  })
  // önizlemede web derlemesi sabit adrese bağlanır (PAWNUP_FAKE_PORT)
  return new Promise((r) => server.listen(Number(process.env.PAWNUP_FAKE_PORT ?? 0), '127.0.0.1', () => r(server)))
}

let server: Server
let base: string

test.describe.configure({ mode: 'serial' })

test.beforeAll(async () => {
  server = await startFake()
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})
test.afterAll(() => {
  server.close()
})

/** Çevrimdışı mod olmadan, sahte Supabase'e bağlı açar. */
async function launchOnline(userData: string) {
  const env: Record<string, string> = {
    ...(process.env as Record<string, string>),
    HAMLE_USER_DATA: userData,
    HAMLE_AUTO_PROFILE: 'Oyuncu',
    PAWNUP_SUPABASE_URL: base,
    PAWNUP_SUPABASE_KEY: 'sb_publishable_test',
    // metin denetimleri Türkçe: sistem dili ne olursa olsun Türkçe aç
    LANG: 'tr_TR.UTF-8',
    LANGUAGE: 'tr'
  }
  delete env.HAMLE_FORCE_OFFLINE
  const exe = process.env.HAMLE_E2E_EXE
  const app = exe ? await electron.launch({ executablePath: join(ROOT, exe), env }) : await electron.launch({ args: [ROOT], cwd: ROOT, env })
  const page = await app.firstWindow()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.waitForSelector('.sidebar')
  return { app, page, errors }
}

test('çevrimdışı modda çevrimiçi kapalı', async () => {
  const l = await launchApp()
  await l.page.getByTestId('nav-online').click()
  await expect(l.page.getByTestId('online-disabled')).toBeVisible()
  expect((await appInfo(l.page)).blockedRequests).toEqual([])
  await l.close()
})

test('misafirde önce profil istenir', async () => {
  const l = await launchApp({ profile: null })
  await l.page.getByTestId('gate-guest').click()
  await l.page.waitForSelector('.sidebar')
  await l.page.evaluate(() => ((globalThis as any).location.hash = '#/online'))
  // misafir: çevrimdışı mod da açık olduğundan "kapalı" görünür; mantık API'den denetlenir
  const st = await l.page.evaluate(() => (globalThis as any).hamle.cloud.status())
  expect(['noProfile', 'disabled']).toContain(st.state)
  await l.close()
})

test('kayıt → kod → giriş; oturum yeniden açılışta sürer; çıkış ve yanlış şifre', async () => {
  const userData = mkdtempSync(join(tmpdir(), 'pawnup-online-'))
  try {
    let { app, page, errors } = await launchOnline(userData)
    await page.getByTestId('nav-online').click()
    await expect(page.getByTestId('online-screen')).toHaveAttribute('data-state', 'signedOut')

    await page.getByTestId('online-tab-signup').click()
    await page.getByTestId('online-username-input').fill('emir_k')
    await page.getByTestId('online-email').fill('Emir@Ornek.com')
    await page.getByTestId('online-username-input').blur()
    await expect(page.getByTestId('online-username-state')).toHaveText(/boş/)
    await page.getByTestId('online-password').fill('guclusifre1')
    await page.getByTestId('online-submit').click()

    await expect(page.getByTestId('online-code-sent')).toContainText('emir@ornek.com')
    // geri dönüp "Kodum var" ile ve doğrulanmamış girişte yine koda gelinir
    await page.getByTestId('online-verify-back').click()
    await page.getByTestId('online-have-code').click()
    await expect(page.getByTestId('online-code-sent')).toContainText('emir@ornek.com')
    await page.getByTestId('online-verify-back').click()
    await page.getByTestId('online-tab-signin').click()
    await page.getByTestId('online-password').fill('guclusifre1')
    await page.getByTestId('online-submit').click()
    await expect(page.getByTestId('online-auth')).toHaveAttribute('data-view', 'verify')
    await expect(page.getByTestId('online-error')).toContainText('doğrulanmadı')
    await page.getByTestId('online-code').fill('000000')
    await page.getByTestId('online-verify').click()
    await expect(page.getByTestId('online-error')).toBeVisible()
    await page.getByTestId('online-code').fill(CODE)
    await page.getByTestId('online-verify').click()
    await expect(page.getByTestId('online-username')).toHaveText('emir_k')

    // oturum şifreli dosyada (profil klasörü). Şifreleme yoksa (ör. anahtarlığı olmayan Linux) yalnızca bellekte.
    const encrypted = await app.evaluate(({ safeStorage }) => safeStorage.isEncryptionAvailable())
    const profileDirs = readdirSync(join(userData, 'profiles'))
    expect(profileDirs.some((d) => existsSync(join(userData, 'profiles', d, 'cloud-session.bin')))).toBe(encrypted)

    // arayüz hiçbir dış istek yapmadı (Supabase istekleri ana süreçten)
    expect((await appInfo(page)).blockedRequests).toEqual([])
    expect(errors).toEqual([])
    await app.close()

    // yeniden aç: şifreli depo varsa hâlâ giriş yapılmış
    ;({ app, page, errors } = await launchOnline(userData))
    await page.getByTestId('nav-online').click()
    if (encrypted) {
      await expect(page.getByTestId('online-username')).toHaveText('emir_k')
      await page.getByTestId('online-signout').click()
    }
    await expect(page.getByTestId('online-screen')).toHaveAttribute('data-state', 'signedOut')

    await page.getByTestId('online-email').fill('emir@ornek.com')
    await page.getByTestId('online-password').fill('yanlis-sifre')
    await page.getByTestId('online-submit').click()
    await expect(page.getByTestId('online-error')).toContainText('yanlış')

    await page.getByTestId('online-password').fill('guclusifre1')
    await page.getByTestId('online-submit').click()
    await expect(page.getByTestId('online-username')).toHaveText('emir_k')
    expect(errors).toEqual([])
    await app.close()

    expect(requests).toContain('POST /auth/v1/signup')
    expect(requests).toContain('POST /auth/v1/verify')
  } finally {
    rmSync(userData, { recursive: true, force: true })
  }
})

test('arkadaşla canlı oyun: davet, katılma, hamleler, terk, sonuç ve yerel kayıt', async () => {
  users.push(
    { id: 'emir-id', email: 'oyuncu@ornek.com', password: 'guclusifre1', username: 'oyuncu', confirmed: true },
    { id: 'rakip-id', email: 'rakip@ornek.com', password: 'guclusifre1', username: 'rakip', confirmed: true }
  )
  const userData = mkdtempSync(join(tmpdir(), 'pawnup-live-'))
  try {
    const { app, page, errors } = await launchOnline(userData)
    await page.getByTestId('nav-online').click()
    await page.getByTestId('online-email').fill('oyuncu@ornek.com')
    await page.getByTestId('online-password').fill('guclusifre1')
    await page.getByTestId('online-submit').click()
    await expect(page.getByTestId('online-username')).toHaveText('oyuncu')

    // kendi koduna katılamaz
    await page.getByTestId('live-tc-5+3').click()
    await page.getByTestId('live-color-w').click()
    await page.getByTestId('live-create-btn').click()
    const code = (await page.getByTestId('live-code').textContent())!.trim()
    expect(code).toMatch(/^[A-Z0-9]{6}$/)
    await page.getByTestId('live-copy').click()
    await expect.poll(() => app.evaluate(({ clipboard }) => clipboard.readText())).toBe(code)

    // rakip katılır (sunucu tarafı) → uygulama birkaç saniye içinde tahtayı açar
    expect(joinGame(code, 'rakip-id')[0]).toBe(200)
    await expect(page.getByTestId('live-game')).toHaveAttribute('data-status', 'active', { timeout: 10_000 })
    await expect(page.getByTestId('live-turn')).toHaveText(/Sıra sende/)
    await expect(page.getByTestId('live-bar-top')).toContainText('rakip')

    // yük altında tahta ilk çizimden sonra yeniden boyutlanabiliyor: hamle tutmazsa tekrar dene
    await expect(async () => {
      await clickSquare(page, 'e2')
      await clickSquare(page, 'e4')
      await expect(page.getByTestId('live-game')).toHaveAttribute('data-ply', '1', { timeout: 3_000 })
    }).toPass({ timeout: 20_000 })
    await expect(page.getByTestId('live-turn')).toHaveText(/Rakibin/)

    // rakibin hamlesi sunucuda işlenir, uygulama yoklamayla görür
    const g = games[games.length - 1]
    expect(actOn(g.id, 'rakip-id', { type: 'move', uci: 'e7e5', ply: 1 })[0]).toBe(200)
    await expect(page.getByTestId('live-game')).toHaveAttribute('data-ply', '2', { timeout: 10_000 })

    // sıra bende değilken hamle yapılamaz: rakip hamlesi beklenir; şimdi terk et
    await page.getByTestId('live-resign').click()
    await page.getByTestId('confirm-yes').click()
    await expect(page.getByTestId('live-result')).toHaveAttribute('data-result', '0-1')
    await expect(page.getByTestId('live-result')).toContainText('Kaybettin')
    await expect(page.getByTestId('live-analyze')).toBeVisible()
    expect((await appInfo(page)).blockedRequests).toEqual([])
    expect(errors).toEqual([])
    await app.close()
  } finally {
    rmSync(userData, { recursive: true, force: true })
  }
})

test('oyun ortasında çökme yok: hamlenin onayı cevaptan önce gelse de ekran kalır, sekme dönünce yeniden eşitlenir', async () => {
  // Hata (2026-12-11): hamleden sonra sunucudaki yeni durum HTTP cevabından önce gelirse (Realtime) bekleyen hamle
  // ikinci kez oynatılıyor, chess.js istisna atıyor ve bütün ekran boşalıyordu ("oyunun ortasında oyun gidiyor").
  if (!users.some((u) => u.id === 'rakip-id')) {
    users.push(
      { id: 'emir-id', email: 'oyuncu@ornek.com', password: 'guclusifre1', username: 'oyuncu', confirmed: true },
      { id: 'rakip-id', email: 'rakip@ornek.com', password: 'guclusifre1', username: 'rakip', confirmed: true }
    )
  }
  const userData = mkdtempSync(join(tmpdir(), 'pawnup-race-'))
  try {
    const { app, page, errors } = await launchOnline(userData)
    await page.getByTestId('nav-online').click()
    await page.getByTestId('online-email').fill('oyuncu@ornek.com')
    await page.getByTestId('online-password').fill('guclusifre1')
    await page.getByTestId('online-submit').click()
    await expect(page.getByTestId('online-username')).toHaveText('oyuncu')

    const g = newGame('emir-id', 'rakip-id', '5+3', { status: 'active', last_move_at: new Date().toISOString() })
    await page.evaluate((id) => (location.hash = `#/online/game/${id}`), g.id)
    await expect(page.getByTestId('live-game')).toHaveAttribute('data-status', 'active')

    // cevap 5 sn gecikir; yoklama (3 sn) yeni durumu önce getirir
    actReplyDelayMs = 5_000
    await expect(async () => {
      await clickSquare(page, 'e2')
      await clickSquare(page, 'e4')
      expect(g.ply).toBe(1)
    }).toPass({ timeout: 20_000 })
    await expect(page.getByTestId('live-game')).toHaveAttribute('data-ply', '1', { timeout: 10_000 })
    await page.waitForTimeout(6_000) // gecikmeli cevap da gelsin
    actReplyDelayMs = 0
    await expect(page.getByTestId('live-game')).toBeVisible()
    await expect(page.getByTestId('screen-error')).toHaveCount(0)
    await expect(page.locator('.move-list, [data-testid="move-list"]').first()).toContainText('e4')

    // rakip oynar; pencere "uyanınca" (visibilitychange) hemen yeniden okunur
    expect(actOn(g.id, 'rakip-id', { type: 'move', uci: 'e7e5', ply: 1 })[0]).toBe(200)
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await expect(page.getByTestId('live-game')).toHaveAttribute('data-ply', '2', { timeout: 2_500 })
    await expect(page.getByTestId('live-turn')).toHaveText(/Sıra sende/)
    expect(errors).toEqual([])
    await app.close()
  } finally {
    actReplyDelayMs = 0
    rmSync(userData, { recursive: true, force: true })
  }
})

test('ön hamle: sıra rakipteyken taş oynatılır, sıra gelince hemen oynanır; sağ tık iptal eder; yasadışı kalırsa düşer', async () => {
  if (!users.some((u) => u.id === 'rakip-id')) {
    users.push(
      { id: 'emir-id', email: 'oyuncu@ornek.com', password: 'guclusifre1', username: 'oyuncu', confirmed: true },
      { id: 'rakip-id', email: 'rakip@ornek.com', password: 'guclusifre1', username: 'rakip', confirmed: true }
    )
  }
  const userData = mkdtempSync(join(tmpdir(), 'pawnup-premove-'))
  try {
    const { app, page, errors } = await launchOnline(userData)
    await page.getByTestId('nav-online').click()
    await page.getByTestId('online-email').fill('oyuncu@ornek.com')
    await page.getByTestId('online-password').fill('guclusifre1')
    await page.getByTestId('online-submit').click()
    await expect(page.getByTestId('online-username')).toHaveText('oyuncu')

    const g = newGame('emir-id', 'rakip-id', '5+3', { status: 'active', last_move_at: new Date().toISOString() })
    await page.evaluate((id) => (location.hash = `#/online/game/${id}`), g.id)
    const live = page.getByTestId('live-game')
    await expect(live).toHaveAttribute('data-status', 'active')
    const wake = (): Promise<void> => page.evaluate(() => void document.dispatchEvent(new Event('visibilitychange')))
    const premoveSquares = page.locator('cg-board square.current-premove')

    await expect(async () => {
      await clickSquare(page, 'e2')
      await clickSquare(page, 'e4')
      expect(g.ply).toBe(1)
    }).toPass({ timeout: 10_000 })
    await expect(live).toHaveAttribute('data-ply', '1')

    // sıra rakipte: at oynatılır ama oynanmaz, vurgulanır; sağ tık iptal eder
    await clickSquare(page, 'g1')
    await clickSquare(page, 'f3')
    await expect(premoveSquares).toHaveCount(2)
    expect(g.ply).toBe(1)
    const box = (await page.getByTestId('board').boundingBox())!
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: 'right' })
    await expect(premoveSquares).toHaveCount(0)

    // yeniden ön hamle; rakip oynayınca hemen gider
    await clickSquare(page, 'g1')
    await clickSquare(page, 'f3')
    await expect(premoveSquares).toHaveCount(2)
    expect(actOn(g.id, 'rakip-id', { type: 'move', uci: 'e7e5', ply: 1 })[0]).toBe(200)
    await wake()
    await expect.poll(() => g.ply, { timeout: 5_000 }).toBe(3)
    expect(g.moves[2]).toBe('g1f3')
    await expect(live).toHaveAttribute('data-ply', '3')
    await expect(premoveSquares).toHaveCount(0)

    // ön hamle yasadışı kalırsa (rakip şah çeker) düşer, sıra bizde kalır
    expect(actOn(g.id, 'rakip-id', { type: 'move', uci: 'b8c6', ply: 3 })[0]).toBe(200)
    await wake()
    await expect(live).toHaveAttribute('data-ply', '4')
    await clickSquare(page, 'd2')
    await clickSquare(page, 'd4')
    await expect.poll(() => g.ply, { timeout: 5_000 }).toBe(5)
    await clickSquare(page, 'a2')
    await clickSquare(page, 'a3')
    await expect(premoveSquares).toHaveCount(2)
    expect(actOn(g.id, 'rakip-id', { type: 'move', uci: 'f8b4', ply: 5 })[0]).toBe(200)
    await wake()
    await expect(live).toHaveAttribute('data-ply', '6')
    await page.waitForTimeout(1_000)
    expect(g.ply).toBe(6)
    await expect(premoveSquares).toHaveCount(0)
    await expect(page.getByTestId('live-turn')).toHaveText(/Sıra sende/)
    expect(errors).toEqual([])
    await app.close()
  } finally {
    rmSync(userData, { recursive: true, force: true })
  }
})

test('sayfayı kapatan oyuncu: süresi biten oyun izle listesinden düşer ve biter; rakip galibiyeti alır', async () => {
  // 2026-12-11 (Emir): "maç izle"de 2 saat önceki oyunlar hâlâ canlı görünüyordu
  for (const u of [
    { id: 'emir-id', email: 'oyuncu@ornek.com', password: 'guclusifre1', username: 'oyuncu', confirmed: true },
    { id: 'rakip-id', email: 'rakip@ornek.com', password: 'guclusifre1', username: 'rakip', confirmed: true },
    { id: 'eski1-id', email: 'eski1@ornek.com', password: 'guclusifre1', username: 'eski_bir', confirmed: true },
    { id: 'eski2-id', email: 'eski2@ornek.com', password: 'guclusifre1', username: 'eski_iki', confirmed: true }
  ]) {
    if (!users.some((x) => x.id === u.id)) users.push(u)
  }
  const twoHoursAgo = new Date(Date.now() - 2 * 3600_000).toISOString()
  const stale = newGame('eski1-id', 'eski2-id', '5+3', { status: 'active', moves: ['e2e4', 'e7e5'], ply: 2, last_move_at: twoHoursAgo })
  // emir siyah; sıra beyazda (rakip), rakip 100 sn'dir görünmüyor
  const gone = new Date(Date.now() - 100_000).toISOString()
  const left = newGame('rakip-id', 'emir-id', '5+3', {
    status: 'active', moves: ['e2e4', 'e7e5'], ply: 2, last_move_at: gone, white_seen_at: gone, black_seen_at: gone
  })
  const userData = mkdtempSync(join(tmpdir(), 'pawnup-abandon-'))
  try {
    const { app, page, errors } = await launchOnline(userData)
    await page.getByTestId('nav-online').click()
    await page.getByTestId('online-email').fill('oyuncu@ornek.com')
    await page.getByTestId('online-password').fill('guclusifre1')
    await page.getByTestId('online-submit').click()
    await expect(page.getByTestId('online-username')).toHaveText('oyuncu')

    // izle listesi: 2 saat önceki oyun görünmez, sunucuya bitirtilir (süre kaybı)
    await page.evaluate(() => (location.hash = '#/online/watch'))
    await expect.poll(() => stale.status).toBe('finished')
    expect(stale.termination).toBe('timeout')
    await expect(page.getByText('eski_bir')).toHaveCount(0)

    // rakibi gitmiş oyun: uyarı + galibiyeti al
    await page.evaluate((id) => (location.hash = `#/online/game/${id}`), left.id)
    await expect(page.getByTestId('live-opp-gone')).toBeVisible()
    await page.getByTestId('live-claim-win').click()
    await expect(page.getByTestId('live-result')).toHaveAttribute('data-result', '0-1')
    await expect(page.getByTestId('live-result')).toContainText('Kazandın')
    await expect(page.getByTestId('live-result')).toContainText('Oyunu bıraktı')
    // oyun ekranındayken uygulama "buradayım" demiş olmalı
    expect(left.black_seen_at).not.toBe(gone)
    expect(errors).toEqual([])
    await app.close()
  } finally {
    rmSync(userData, { recursive: true, force: true })
  }
})

test('koda katılma arayüzden: geçersiz kod hata gösterir, küçük harf/boşluklu kod çalışır; alınmış adla kayıt e-posta göndermez', async () => {
  if (!users.some((u) => u.id === 'rakip-id')) {
    users.push({ id: 'rakip-id', email: 'rakip@ornek.com', password: 'guclusifre1', username: 'rakip', confirmed: true })
  }
  users.push({ id: 'katilan-id', email: 'katilan@ornek.com', password: 'guclusifre1', username: 'katilan', confirmed: true })
  const userData = mkdtempSync(join(tmpdir(), 'pawnup-join-'))
  try {
    const { app, page, errors } = await launchOnline(userData)
    await page.getByTestId('nav-online').click()

    // alınmış kullanıcı adı: kayıt isteği gitmez, doğrulama ekranına geçilmez
    const before = requests.filter((r) => r === 'POST /auth/v1/signup').length
    await page.getByTestId('online-tab-signup').click()
    // Türkçe harf sadeleşir, geçersiz karakter açık hata gösterir
    await page.getByTestId('online-username-input').fill('Testhesabı')
    await expect(page.getByTestId('online-username-input')).toHaveValue('Testhesabi')
    await expect(page.getByTestId('online-username-converted')).toBeVisible()
    await page.getByTestId('online-username-input').fill('emir!')
    await expect(page.getByTestId('online-username-state')).toHaveAttribute('data-invalid', '1')
    await page.getByTestId('online-username-input').fill('rakip')
    await page.getByTestId('online-email').fill('yeni@ornek.com')
    await page.getByTestId('online-password').fill('guclusifre1')
    await expect(page.getByTestId('online-username-state')).toContainText('alınmış')
    await expect(page.getByTestId('online-submit')).toBeDisabled()
    await expect(page.getByTestId('online-auth')).toHaveAttribute('data-view', 'signUp')
    expect(requests.filter((r) => r === 'POST /auth/v1/signup').length).toBe(before)

    await page.getByTestId('online-tab-signin').click()
    await page.getByTestId('online-email').fill('katilan@ornek.com')
    await page.getByTestId('online-password').fill('guclusifre1')
    await page.getByTestId('online-submit').click()
    await expect(page.getByTestId('online-username')).toHaveText('katilan')

    await page.getByTestId('live-join-code').fill('abc')
    await page.getByTestId('live-join-btn').click()
    await expect(page.getByTestId('live-error')).toBeVisible()

    const [, created] = liveFn('rakip-id', { op: 'create', tc: '5+3', color: 'w' })
    const code = String((created.value as { code: string }).code)
    await page.getByTestId('live-join-code').fill(` ${code.slice(0, 3).toLowerCase()} ${code.slice(3)} `)
    await page.getByTestId('live-join-btn').click()
    await expect(page.getByTestId('live-game')).toHaveAttribute('data-status', 'active', { timeout: 10_000 })
    await expect(page.getByTestId('live-bar-top')).toContainText('rakip')
    expect(errors).toEqual([])
    await app.close()
  } finally {
    rmSync(userData, { recursive: true, force: true })
  }
})

test('dereceli eşleşme, puan değişimi, profil ve maç izleme', async () => {
  for (const u of [
    { id: 'rakip-id', email: 'rakip@ornek.com', password: 'guclusifre1', username: 'rakip', confirmed: true },
    { id: 'izleyen-id', email: 'izleyen@ornek.com', password: 'guclusifre1', username: 'izleyen', confirmed: true },
    { id: 'x-id', email: 'x@ornek.com', password: 'guclusifre1', username: 'oyuncu_x', confirmed: true },
    { id: 'y-id', email: 'y@ornek.com', password: 'guclusifre1', username: 'oyuncu_y', confirmed: true }
  ]) {
    if (!users.some((x) => x.id === u.id)) users.push(u)
  }
  const userData = mkdtempSync(join(tmpdir(), 'pawnup-match-'))
  try {
    const { app, page, errors } = await launchOnline(userData)
    await page.getByTestId('nav-online').click()
    await page.getByTestId('online-email').fill('izleyen@ornek.com')
    await page.getByTestId('online-password').fill('guclusifre1')
    await page.getByTestId('online-submit').click()
    await expect(page.getByTestId('online-username')).toHaveText('izleyen')
    await expect(page.getByTestId('online-ratings-blitz')).toContainText('800?')

    // kuyrukta kimse yok → aranıyor; iptal edilebilir
    await page.getByTestId('seek-3+0').click()
    await expect(page.getByTestId('live-seek')).toHaveAttribute('data-state', 'seeking')
    await page.getByTestId('seek-cancel').click()
    await expect(page.getByTestId('live-seek')).toHaveAttribute('data-state', 'idle')
    await expect.poll(() => queue.has('izleyen-id')).toBe(false)

    // rakip yoksa bot: "Hemen botla oyna" kuyruktan çıkarır, puana yakın botla puansız yerel oyun başlar
    await page.getByTestId('seek-3+0').click()
    await expect(page.getByTestId('live-seek')).toContainText('botla oynarsın')
    await page.getByTestId('seek-bot-now').click()
    await expect(page.getByTestId('bar-top')).toContainText('Bot 800', { timeout: 10_000 })
    await expect.poll(() => queue.has('izleyen-id')).toBe(false)
    await page.getByTestId('nav-online').click()
    await expect(page.getByTestId('online-username')).toHaveText('izleyen')

    // rakip kuyrukta bekliyor → eşleşme, dereceli oyun açılır (önceki testlerden kalan oyunlar kapanır)
    for (const x of games) if (x.status === 'active' || x.status === 'waiting') x.status = 'aborted'
    expect(liveFn('rakip-id', { op: 'seek', tc: '5+3' })[1]).toMatchObject({ value: { gameId: null } })
    await page.getByTestId('seek-5+3').click()
    await expect(page.getByTestId('live-game')).toHaveAttribute('data-status', 'active', { timeout: 10_000 })
    await expect(page.getByTestId('live-bar-top')).toContainText('rakip (800)')
    await expect(page.getByTestId('live-game')).toContainText('Dereceli')
    await page.getByTestId('live-resign').click()
    await page.getByTestId('confirm-yes').click()
    await expect(page.getByTestId('live-rating-change')).toContainText('−')

    // profil: puan düştü, oyun listede
    await page.getByTestId('live-back').click()
    await page.getByTestId('online-my-profile').click()
    await expect(page.getByTestId('player-name')).toHaveText('izleyen')
    await expect(page.getByTestId('player-ratings-blitz')).not.toContainText('800')
    await expect(page.getByTestId('player-games')).toContainText('Yenilgi')

    // maç izleme: başka iki oyuncunun süren oyunu
    const g = newGame('x-id', 'y-id', '5+3', { status: 'active', rated: true, last_move_at: new Date().toISOString(), white_rating: 1500, black_rating: 1500 })
    await page.getByTestId('nav-online').click()
    await page.getByTestId('online-watch-link').click()
    await expect(page.getByTestId('watch-item').first()).toContainText('oyuncu_x')
    await page.getByTestId('watch-open').first().click()
    await expect(page.getByTestId('live-spectating')).toBeVisible()
    await expect(page.getByTestId('live-resign')).toHaveCount(0)
    expect(actOn(g.id, 'x-id', { type: 'move', uci: 'e2e4', ply: 0 })[0]).toBe(200)
    await expect(page.getByTestId('live-game')).toHaveAttribute('data-ply', '1', { timeout: 10_000 })
    expect(actOn(g.id, 'y-id', { type: 'resign' })[0]).toBe(200)
    await expect(page.getByTestId('live-result')).toContainText('Beyaz kazandı', { timeout: 10_000 })
    expect(errors).toEqual([])
    await app.close()
  } finally {
    rmSync(userData, { recursive: true, force: true })
  }
})

test('hesap silme: onaydan sonra hesap gider, çıkış yapılır, aynı bilgilerle giriş olmaz', async () => {
  users.push({ id: 'silinecek-id', email: 'sil@ornek.com', password: 'guclusifre1', username: 'silinecek', confirmed: true })
  const userData = mkdtempSync(join(tmpdir(), 'pawnup-del-'))
  try {
    const { app, page, errors } = await launchOnline(userData)
    await page.getByTestId('nav-online').click()
    await page.getByTestId('online-email').fill('sil@ornek.com')
    await page.getByTestId('online-password').fill('guclusifre1')
    await page.getByTestId('online-submit').click()
    await expect(page.getByTestId('online-username')).toHaveText('silinecek')
    await page.getByTestId('online-delete').click()
    await page.getByTestId('confirm-yes').click()
    await expect(page.getByTestId('online-screen')).toHaveAttribute('data-state', 'signedOut')
    expect(users.some((u) => u.id === 'silinecek-id')).toBe(false)
    await page.getByTestId('online-email').fill('sil@ornek.com')
    await page.getByTestId('online-password').fill('guclusifre1')
    await page.getByTestId('online-submit').click()
    await expect(page.getByTestId('online-error')).toBeVisible()
    expect(errors).toEqual([])
    await app.close()
  } finally {
    rmSync(userData, { recursive: true, force: true })
  }
})

/** Önizleme görüntüleri (isteğe bağlı): PREVIEW_DIR verilirse ekran görüntüsü alınır */
async function shot(page: import('@playwright/test').Page, name: string): Promise<void> {
  const dir = process.env.PREVIEW_DIR
  if (dir) await page.screenshot({ path: join(dir, `${name}.png`) })
}

test('hazır sohbet, rakibi bildirme, geri bildirim formu ve bulut yedeği', async () => {
  for (const u of [
    { id: 'sohbet-id', email: 'sohbet@ornek.com', password: 'guclusifre1', username: 'emir', confirmed: true },
    { id: 'rakip-id', email: 'rakip@ornek.com', password: 'guclusifre1', username: 'rakip', confirmed: true }
  ]) {
    if (!users.some((x) => x.id === u.id)) users.push(u)
  }
  for (const x of games) if (x.status === 'active' || x.status === 'waiting') x.status = 'aborted'
  const userData = mkdtempSync(join(tmpdir(), 'pawnup-community-'))
  try {
    const { app, page, errors } = await launchOnline(userData)
    await page.getByTestId('nav-online').click()
    await page.getByTestId('online-email').fill('sohbet@ornek.com')
    await page.getByTestId('online-password').fill('guclusifre1')
    await page.getByTestId('online-submit').click()
    await expect(page.getByTestId('online-username')).toHaveText('emir')

    await page.getByTestId('live-tc-5+3').click()
    await page.getByTestId('live-color-w').click()
    await page.getByTestId('live-create-btn').click()
    const code = (await page.getByTestId('live-code').textContent())!.trim()
    expect(joinGame(code, 'rakip-id')[0]).toBe(200)
    await expect(page.getByTestId('live-game')).toHaveAttribute('data-status', 'active', { timeout: 10_000 })
    const g = games[games.length - 1]

    // hazır sohbet: ben "Merhaba!", rakip "İyi şanslar!" (sunucudan, yoklamayla gelir)
    await expect(page.getByTestId('quick-chat')).toContainText('Hazır mesajlardan')
    await page.getByTestId('chat-send-hello').click()
    await expect(page.getByTestId('chat-msg-hello')).toContainText('Sen')
    expect(g.chat).toEqual([expect.objectContaining({ by: 'w', m: 'hello' })])
    // aynı oyuncu hemen ikinci mesajı yazamaz (istemci de engeller, sunucuya gitmez)
    await page.getByTestId('chat-send-gl').click()
    expect(g.chat).toHaveLength(1)
    expect(liveFn('rakip-id', { op: 'chat', gameId: g.id, msg: 'gl' })[0]).toBe(200)
    // serbest yazı sunucuda reddedilir
    expect(liveFn('rakip-id', { op: 'chat', gameId: g.id, msg: 'kötü söz' })[1]).toMatchObject({ error: 'badMessage' })
    await expect(page.getByTestId('chat-msg-gl')).toContainText('rakip', { timeout: 10_000 })
    await shot(page, 'sohbet-oyun-sirasinda')

    // kapat / aç (ayarlarda saklanır)
    await page.getByTestId('chat-mute').click()
    await expect(page.getByTestId('quick-chat')).toHaveAttribute('data-muted', '1')
    await expect(page.getByTestId('chat-msg-gl')).toHaveCount(0)
    await page.getByTestId('chat-unmute').click()
    await expect(page.getByTestId('chat-msg-gl')).toBeVisible()

    // oyun biter: "İyi oyundu!" düğmeleri, sonra rakibi bildir
    await page.getByTestId('live-resign').click()
    await page.getByTestId('confirm-yes').click()
    await expect(page.getByTestId('live-result')).toBeVisible()
    await page.waitForTimeout(2600)
    await page.getByTestId('chat-send-gg').click()
    await expect(page.getByTestId('chat-msg-gg')).toBeVisible()
    await page.getByTestId('live-report').click()
    await page.getByTestId('report-reason-abuse').check()
    await page.getByTestId('report-note').fill('Oyun sırasında sürekli bekletti.')
    await shot(page, 'bildir-penceresi')
    await page.getByTestId('report-send').click()
    await expect(page.getByTestId('report-dialog')).toHaveCount(0)
    await expect(page.getByTestId('live-report')).toBeDisabled()
    expect(reports).toEqual([
      expect.objectContaining({ reporter_id: 'sohbet-id', reported_id: 'rakip-id', game_id: g.id, reason: 'abuse', note: 'Oyun sırasında sürekli bekletti.' })
    ])
    await shot(page, 'oyun-sonu-sohbet-bildirildi')

    // bulut yedeği: önce yok, yedekle, geri yükle (sayfa yeniden yüklenir, bildirim görünür)
    await page.getByTestId('nav-settings').click()
    await expect(page.getByTestId('cloud-backup')).toHaveAttribute('data-state', 'ready')
    await expect(page.getByTestId('cloud-status')).toHaveAttribute('data-has', '0')
    await page.getByTestId('cloud-upload').click()
    await expect(page.getByTestId('cloud-status')).toHaveAttribute('data-has', '1')
    await expect(page.getByTestId('cloud-status')).toContainText('1 oyun')
    expect(backups.get('sohbet-id')).toMatchObject({ platform: 'desktop', counts: expect.objectContaining({ games: 1 }) })
    await page.getByTestId('cloud-backup').scrollIntoViewIfNeeded()
    await shot(page, 'ayarlar-bulut-yedegi')
    await page.getByTestId('cloud-restore').click()
    await page.getByTestId('confirm-yes').click()
    await expect(page.locator('.toast')).toContainText('Buluttan geri yüklendi: 1 oyun', { timeout: 10_000 })

    // geri bildirim: kısa mesaj reddedilir, geçerli mesaj gider
    await page.getByTestId('nav-settings').click()
    await page.getByTestId('feedback-kind-idea').click()
    await page.getByTestId('feedback-message').fill('kısa')
    await page.getByTestId('feedback-send').click()
    await expect(page.getByTestId('feedback-error')).toContainText('En az 10')
    await page.getByTestId('feedback-message').fill('Bulmacalara süreli mod eklenirse çok iyi olur.')
    await page.getByTestId('feedback-contact').fill('emir@ornek.com')
    await page.getByTestId('feedback-card').scrollIntoViewIfNeeded()
    await shot(page, 'ayarlar-geri-bildirim')
    await page.getByTestId('feedback-send').click()
    await expect(page.getByTestId('feedback-sent')).toBeVisible()
    expect(feedback).toEqual([
      expect.objectContaining({ kind: 'idea', message: 'Bulmacalara süreli mod eklenirse çok iyi olur.', contact: 'emir@ornek.com', platform: 'desktop', lang: 'tr', user_id: 'sohbet-id' })
    ])

    // arayüz hiçbir dış istek yapmadı
    expect((await appInfo(page)).blockedRequests).toEqual([])
    expect(errors).toEqual([])
    await app.close()

    // çevrimdışı modda geri bildirim formu yerine e-posta adresi görünür
    const l = await launchApp()
    await l.page.getByTestId('nav-settings').click()
    await expect(l.page.getByTestId('feedback-offline')).toContainText('pawnupdestek@gmail.com')
    await expect(l.page.getByTestId('cloud-backup')).toHaveAttribute('data-state', 'disabled')
    await l.close()
  } finally {
    rmSync(userData, { recursive: true, force: true })
  }
})

/**
 * Telefon önizlemesi (web sürümü, isteğe bağlı): PREVIEW_WEB = sahte sunucuya bağlı web derlemesinin klasörü,
 * PREVIEW_DIR = görüntülerin yazılacağı yer. Örnek:
 *   PAWNUP_SUPABASE_URL=http://127.0.0.1:54399 npx vite build -c vite.web.config.ts --outDir /tmp/webprev
 *   PAWNUP_FAKE_PORT=54399 PREVIEW_WEB=/tmp/webprev PREVIEW_DIR=/tmp/shots npx playwright test e2e/online.spec.ts -g telefon
 */
test('önizleme: telefonda hazır sohbet, bildir, geri bildirim, bulut yedeği', async () => {
  const webDir = process.env.PREVIEW_WEB
  test.skip(!webDir || !process.env.PREVIEW_DIR, 'yalnızca önizleme için')
  const { chromium } = await import('@playwright/test')
  const { createReadStream, statSync } = await import('node:fs')
  const { extname, normalize } = await import('node:path')
  const types: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json' }
  const site = createServer((req, res) => {
    const path = decodeURIComponent((req.url ?? '/').split('?')[0]).replace(/^\/play\//, '') || 'index.html'
    const file = normalize(join(webDir!, path))
    if (!file.startsWith(webDir!) || !statSync(file, { throwIfNoEntry: false })?.isFile()) return void res.writeHead(404).end()
    res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' })
    createReadStream(file).pipe(res)
  })
  await new Promise<void>((r) => site.listen(0, '127.0.0.1', () => r()))
  const url = `http://127.0.0.1:${(site.address() as AddressInfo).port}/play/`
  if (!users.some((u) => u.id === 'tel-id')) users.push({ id: 'tel-id', email: 'tel@ornek.com', password: 'guclusifre1', username: 'emir', confirmed: true })
  if (!users.some((u) => u.id === 'rakip-id')) users.push({ id: 'rakip-id', email: 'rakip@ornek.com', password: 'guclusifre1', username: 'rakip', confirmed: true })
  for (const x of games) if (x.status === 'active' || x.status === 'waiting') x.status = 'aborted'
  const browser = await chromium.launch(process.env.PAWNUP_E2E_CHROME ? { executablePath: process.env.PAWNUP_E2E_CHROME } : {})
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'tr-TR' })
  const page = await ctx.newPage()
  try {
    await page.goto(url)
    await page.getByTestId('online-email').fill('tel@ornek.com')
    await page.getByTestId('online-password').fill('guclusifre1')
    await page.getByTestId('online-submit').click()
    await page.evaluate(() => (location.hash = '#/online'))
    await expect(page.getByTestId('online-username')).toHaveText('emir', { timeout: 15_000 })
    const [, created] = liveFn('rakip-id', { op: 'create', tc: '5+3', color: 'b' })
    await page.getByTestId('live-join-code').fill(String((created.value as { code: string }).code))
    await page.getByTestId('live-join-btn').click()
    await expect(page.getByTestId('live-game')).toHaveAttribute('data-status', 'active', { timeout: 10_000 })
    const g = games[games.length - 1]
    await shot(page, 'telefon-00-acilis')
    await page.getByTestId('chat-send-hello').click()
    await expect(page.getByTestId('chat-msg-hello')).toBeVisible()
    liveFn('rakip-id', { op: 'chat', gameId: g.id, msg: 'gl' })
    await expect(page.getByTestId('chat-msg-gl')).toBeVisible({ timeout: 10_000 })
    await shot(page, 'telefon-0-oyun-ust')
    await page.getByTestId('quick-chat').scrollIntoViewIfNeeded()
    await shot(page, 'telefon-1-sohbet')
    actOn(g.id, 'rakip-id', { type: 'resign' })
    await expect(page.getByTestId('live-result')).toBeVisible({ timeout: 10_000 })
    liveFn('rakip-id', { op: 'chat', gameId: g.id, msg: 'gg' })
    await expect(page.getByTestId('chat-msg-gg')).toBeVisible({ timeout: 10_000 })
    await page.getByTestId('live-report').scrollIntoViewIfNeeded()
    await shot(page, 'telefon-2-oyun-sonu')
    await page.getByTestId('live-report').click()
    await page.getByTestId('report-reason-cheat').check()
    await shot(page, 'telefon-3-bildir')
    await page.getByTestId('report-send').click()
    await page.evaluate(() => (location.hash = '#/settings'))
    await page.getByTestId('cloud-upload').click()
    await expect(page.getByTestId('cloud-status')).toHaveAttribute('data-has', '1')
    await page.getByTestId('cloud-backup').scrollIntoViewIfNeeded()
    await shot(page, 'telefon-4-bulut-yedegi')
    await page.getByTestId('feedback-message').fill('Telefonda tahta biraz daha büyük olabilir mi?')
    await page.getByTestId('feedback-card').scrollIntoViewIfNeeded()
    await shot(page, 'telefon-5-geri-bildirim')
  } finally {
    await browser.close()
    site.close()
  }
})
