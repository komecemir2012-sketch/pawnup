/**
 * Web sürümünde 1.4.0 çevrimiçi özellikleri: haftalık lig, profilde puan grafiği + görünüm (renk/unvan),
 * arkadaşlarda "son görülme". Sahte Supabase (`fakeSupabase.ts`) sabit kapıda; kilitli web derlemesiyle:
 *
 *   PAWNUP_FAKE_PORT=54341 PAWNUP_SUPABASE_URL=http://127.0.0.1:54341 PAWNUP_SUPABASE_KEY=sb_publishable_test \
 *     PAWNUP_WEB_FULL=0 npm run test:e2e:web -- e2e/retention.spec.ts
 *
 * Realtime yok: "oyunda" durumu (Presence) burada denenmez.
 */
import { test, expect, chromium, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { join } from 'node:path'
import { createFakeSupabase, type FakeSupabase } from './fakeSupabase'

const WEB = process.env.PAWNUP_E2E_WEB ?? ''
const PORT = Number(process.env.PAWNUP_FAKE_PORT ?? 0)
const SHOT_DIR = process.env.SHOT_DIR
test.skip(!WEB || !PORT, 'yalnızca web derlemesi + sahte Supabase kapısıyla (PAWNUP_FAKE_PORT)')
test.describe.configure({ mode: 'serial' })

let fake: FakeSupabase
let browser: Browser
const HOUR = 3_600_000

function seed(f: FakeSupabase): void {
  const names = ['emir_k', 'Deniz', 'Mert', 'Zeynep', 'KaanX']
  names.forEach((username, i) => {
    const id = username.toLowerCase()
    f.users.push({ id, email: `${id}@ornek.com`, password: 'guclusifre1', username })
    Object.assign(f.ratingOf(id, 'blitz'), { rating: 1200 + i * 40, rd: 70, games: 20 })
  })
  f.users.push({ id: 'misafir', email: '', password: 'x', username: 'Misafir_48213', guest: true })
  f.friendships.push({ user_id: 'emir_k', friend_id: 'deniz', status: 'accepted' }, { user_id: 'mert', friend_id: 'emir_k', status: 'accepted' })
  // Deniz 5 dakika önce görüldü; Mert hiç
  f.users.find((u) => u.id === 'deniz')!.seenAt = Date.now() - 5 * 60_000
  // emir_k'nin puan geçmişi: son saatlerde biten 4 dereceli oyun (+8, +7, −6, +9); bir de Deniz–Mert berabere
  let r = 1200
  const plays: [string, string, '1-0' | '0-1', number][] = [
    ['emir_k', 'kaanx', '1-0', 8], ['zeynep', 'emir_k', '0-1', 7], ['emir_k', 'mert', '0-1', -6], ['deniz', 'emir_k', '0-1', 9]
  ]
  plays.forEach(([w, b, result, d], i) => {
    const meWhite = w === 'emir_k'
    f.newGame(w, b, '5+3', {
      status: 'finished', rated: true, result, termination: 'resign',
      white_rating: meWhite ? r : 1250, black_rating: meWhite ? 1250 : r,
      white_delta: meWhite ? d : -d, black_delta: meWhite ? -d : d,
      ended_at: new Date(Date.now() - (5 - i) * HOUR).toISOString(), last_move_at: new Date().toISOString()
    })
    r += d
  })
  f.newGame('deniz', 'mert', '5+3', {
    status: 'finished', rated: true, result: '1/2-1/2', termination: 'agreement', white_rating: 1240, black_rating: 1280,
    white_delta: 1, black_delta: -1, ended_at: new Date(Date.now() - HOUR).toISOString(), last_move_at: new Date().toISOString()
  })
}

test.beforeAll(async () => {
  fake = createFakeSupabase()
  seed(fake)
  await fake.listen(PORT)
  browser = await chromium.launch(process.env.PAWNUP_E2E_CHROME ? { executablePath: process.env.PAWNUP_E2E_CHROME } : {})
})
test.afterAll(async () => {
  await browser?.close()
  fake?.close()
})

async function open(signIn: string, hash = ''): Promise<{ ctx: BrowserContext; page: Page; errors: string[] }> {
  const ctx = await browser.newContext({ locale: 'tr-TR', viewport: { width: 1440, height: 900 } })
  const site = new URL(WEB).origin
  await ctx.route('**/*', (route) => {
    const u = route.request().url()
    if (u.startsWith(site) || u.startsWith(`http://127.0.0.1:${PORT}`) || u.startsWith('data:') || u.startsWith('blob:')) return route.continue()
    return route.abort()
  })
  const page = await ctx.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(`${WEB}${hash}`)
  await page.getByTestId('online-email').fill(`${signIn}@ornek.com`)
  await page.getByTestId('online-password').fill('guclusifre1')
  await page.getByTestId('online-submit').click()
  await page.waitForSelector('.sidebar')
  return { ctx, page, errors }
}

async function shot(page: Page, name: string): Promise<void> {
  if (!SHOT_DIR) return
  await page.waitForTimeout(400)
  await page.screenshot({ path: join(SHOT_DIR, `${name}.png`) })
}

test('haftalık lig: puanlar, sıra, yükselme bölgesi', async () => {
  const { ctx, page, errors } = await open('emir_k')
  await page.getByTestId('nav-online').click()
  await page.getByTestId('online-leagues-link').click()
  await expect(page.getByTestId('leagues-screen')).toBeVisible()
  await expect(page.getByTestId('league-tier')).toHaveText('Bronz')
  const rows = page.getByTestId('league-row')
  // emir_k 3 galibiyet = 9 puan, ilk sırada ve yükselme bölgesinde
  await expect(rows.first()).toContainText('emir_k')
  await expect(rows.first()).toContainText('9')
  await expect(rows.first()).toHaveAttribute('data-zone', 'up')
  await shot(page, 'lig')
  expect(errors).toEqual([])
  await ctx.close()
})

test('profil: puan grafiği ve görünüm (renk + unvan) kaydedilir, başkasına da görünür', async () => {
  const { ctx, page, errors } = await open('emir_k')
  await page.goto(`${WEB}#/online/player/emir_k`)
  await expect(page.getByTestId('player-history')).toBeVisible()
  await page.getByTestId('player-history-blitz').click()
  await expect(page.getByTestId('rating-chart')).toHaveAttribute('data-points', '4')
  await expect(page.getByTestId('rating-chart')).toHaveAttribute('data-max', '1218')
  await page.getByTestId('player-edit-style').click()
  await page.getByTestId('style-color-teal').click()
  await page.getByTestId('style-flair-tactician').click()
  await page.getByTestId('style-save').click()
  await expect(page.getByTestId('flair-badge')).toHaveText('Taktikçi')
  expect(fake.users.find((u) => u.id === 'emir_k')).toMatchObject({ avatarColor: 'teal', flair: 'tactician' })
  await shot(page, 'profil-grafik')
  // başkasının profilinde düzenleme düğmesi yok
  await page.goto(`${WEB}#/online/player/deniz`)
  await expect(page.getByTestId('player-name')).toHaveText('Deniz')
  await expect(page.getByTestId('player-edit-style')).toHaveCount(0)
  expect(errors).toEqual([])
  await ctx.close()

  // Deniz, emir_k'nin unvanını arkadaş listesinde görür; kendi "son görülme"si de yazılır
  const d = await open('deniz', '#/online/friends')
  await d.page.goto(`${WEB}#/online/friends`)
  const row = d.page.getByTestId('friend-row').filter({ hasText: 'emir_k' })
  await expect(row.getByTestId('flair-badge')).toHaveText('Taktikçi')
  await expect.poll(() => fake.users.find((u) => u.id === 'deniz')?.seenAt ?? 0).toBeGreaterThan(Date.now() - 60_000)
  await d.ctx.close()
})

test('arkadaşlar: son görülme', async () => {
  fake.users.find((u) => u.id === 'deniz')!.seenAt = Date.now() - 5 * 60_000
  const { ctx, page, errors } = await open('emir_k', '#/online/friends')
  await page.goto(`${WEB}#/online/friends`)
  const deniz = page.getByTestId('friend-row').filter({ hasText: 'Deniz' })
  await expect(deniz.getByTestId('friend-presence')).toContainText('Son görülme 5 dakika önce')
  const mert = page.getByTestId('friend-row').filter({ hasText: 'Mert' })
  await expect(mert.getByTestId('friend-presence')).toContainText('Çevrimdışı')
  await shot(page, 'arkadaslar-durum')
  expect(errors).toEqual([])
  await ctx.close()
})

test('misafir lige katılamaz', async () => {
  const ctx = await browser.newContext({ locale: 'tr-TR', viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  await page.goto(`${WEB}#/online/leagues`)
  // giriş ekranı (misafir girişi yok sahte sunucuda): lig ekranı açılmaz
  await expect(page.getByTestId('online-email')).toBeVisible()
  await ctx.close()
})
