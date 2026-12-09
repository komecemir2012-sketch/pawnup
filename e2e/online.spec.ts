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
import { applyAction, categoryOf, makeInviteCode, normalizeInviteCode, START_FEN, type GameRow } from '../supabase/functions/_shared/liveGame'
import { rateGame } from '../supabase/functions/_shared/glicko2'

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
}
type FakeRating = { rating: number; rd: number; vol: number; games: number }
const ratings = new Map<string, FakeRating>()
const ratingOf = (uid: string, cat: string): FakeRating => {
  const k = `${uid}|${cat}`
  if (!ratings.has(k)) ratings.set(k, { rating: 1500, rd: 350, vol: 0.06, games: 0 })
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
    created_at: new Date().toISOString(), rated: false, white_rating: null, black_rating: null, white_delta: null, black_delta: null,
    ...extra
  }
  games.push(g)
  return g
}
const games: FakeGame[] = []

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
  Object.assign(g, r.patch)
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
      if (req.method === 'GET' && url.pathname === '/rest/v1/profiles') {
        const raw = url.searchParams.get('id') ?? ''
        const ids = raw.startsWith('eq.') ? [raw.slice(3)] : raw.replace(/^in\.\(|\)$/g, '').split(',')
        return json(200, users.filter((u) => ids.includes(u.id)).map((u) => ({ id: u.id, username: u.username, created_at: '2026-12-09T10:00:00Z' })))
      }
      if (req.method === 'GET' && url.pathname === '/rest/v1/ratings') {
        const u = url.searchParams.get('user_id')?.replace(/^eq\./, '') ?? ''
        return json(200, ['blitz', 'rapid', 'classical'].map((c) => ({ category: c, ...ratingOf(u, c) })))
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
  return new Promise((r) => server.listen(0, '127.0.0.1', () => r(server)))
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
    await expect(page.getByTestId('online-ratings-blitz')).toContainText('1500?')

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
    await expect(page.getByTestId('bar-top')).toContainText('Bot 1500', { timeout: 10_000 })
    await expect.poll(() => queue.has('izleyen-id')).toBe(false)
    await page.getByTestId('nav-online').click()
    await expect(page.getByTestId('online-username')).toHaveText('izleyen')

    // rakip kuyrukta bekliyor → eşleşme, dereceli oyun açılır (önceki testlerden kalan oyunlar kapanır)
    for (const x of games) if (x.status === 'active' || x.status === 'waiting') x.status = 'aborted'
    expect(liveFn('rakip-id', { op: 'seek', tc: '5+3' })[1]).toMatchObject({ value: { gameId: null } })
    await page.getByTestId('seek-5+3').click()
    await expect(page.getByTestId('live-game')).toHaveAttribute('data-status', 'active', { timeout: 10_000 })
    await expect(page.getByTestId('live-bar-top')).toContainText('rakip (1500)')
    await expect(page.getByTestId('live-game')).toContainText('Dereceli')
    await page.getByTestId('live-resign').click()
    await page.getByTestId('confirm-yes').click()
    await expect(page.getByTestId('live-rating-change')).toContainText('−')

    // profil: puan düştü, oyun listede
    await page.getByTestId('live-back').click()
    await page.getByTestId('online-my-profile').click()
    await expect(page.getByTestId('player-name')).toHaveText('izleyen')
    await expect(page.getByTestId('player-ratings-blitz')).not.toContainText('1500')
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
