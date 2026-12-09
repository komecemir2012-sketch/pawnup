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
import { appInfo, clickSquare, launchApp, ROOT } from './helpers'
import { applyAction, categoryOf, makeInviteCode, normalizeInviteCode, START_FEN, type GameRow } from '../supabase/functions/_shared/liveGame'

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
type FakeGame = GameRow & { invite_code: string | null; category: string; created_at: string }
const games: FakeGame[] = []

/** Sahte live-game fonksiyonu: gerçek kurallar (_shared/liveGame.ts) ile. */
function liveFn(userId: string, body: Record<string, any>): [number, Record<string, unknown>] {
  const now = Date.now()
  if (body.op === 'create') {
    const tc = { '5+3': [300_000, 3_000], '3+0': [180_000, 0] }[body.tc as string] ?? [300_000, 3_000]
    const color = body.color === 'b' ? 'b' : 'w'
    const g: FakeGame = {
      id: `g${games.length + 1}`, white_id: color === 'w' ? userId : null, black_id: color === 'b' ? userId : null, status: 'waiting',
      initial_ms: tc[0], increment_ms: tc[1], fen: START_FEN, moves: [], ply: 0, white_ms: tc[0], black_ms: tc[0], last_move_at: null,
      draw_offer: null, result: null, termination: null, ended_at: null, invite_code: makeInviteCode(), category: categoryOf(tc[0], tc[1]),
      created_at: new Date(now).toISOString()
    }
    games.push(g)
    return [200, { ok: true, value: { gameId: g.id, code: g.invite_code } }]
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
        const id = url.searchParams.get('id')?.replace(/^eq\./, '')
        let rows = games.filter((g) => (id ? g.id === id : g.white_id === uid || g.black_id === uid))
        if (url.searchParams.get('status')) rows = rows.filter((g) => g.status === 'waiting' || g.status === 'active')
        // RLS taklidi: bekleyen oyunu yalnızca oyuncular görür
        rows = rows.filter((g) => g.status !== 'waiting' || g.white_id === uid || g.black_id === uid)
        return json(200, rows)
      }
      if (req.method === 'GET' && url.pathname === '/rest/v1/profiles') {
        const ids = (url.searchParams.get('id') ?? '').replace(/^in\.\(|\)$/g, '').split(',')
        return json(200, users.filter((u) => ids.includes(u.id)).map((u) => ({ id: u.id, username: u.username })))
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
    PAWNUP_SUPABASE_KEY: 'sb_publishable_test'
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

    await clickSquare(page, 'e2')
    await clickSquare(page, 'e4')
    await expect(page.getByTestId('live-game')).toHaveAttribute('data-ply', '1')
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
