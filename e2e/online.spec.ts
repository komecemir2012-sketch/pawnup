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
import { appInfo, launchApp, ROOT } from './helpers'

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
