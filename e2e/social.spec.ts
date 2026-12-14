/**
 * Web sürümünde (pawnup.net/play) büyüme özellikleri: rövanş, arkadaşlar + meydan okuma, liderlik tablosu,
 * paylaşılan oyun bağlantısı (girişsiz izleme), yayında her bölümün açık olması (2026-12-14) ve PWA dosyaları.
 * Sahte Supabase (`fakeSupabase.ts`) sabit bir kapıda çalışır; web derlemesi ona bağlanacak şekilde yapılmalıdır:
 *
 *   PAWNUP_FAKE_PORT=54329 PAWNUP_SUPABASE_URL=http://127.0.0.1:54329 PAWNUP_SUPABASE_KEY=sb_publishable_test \
 *     PAWNUP_WEB_FULL=0 npm run test:e2e:web -- e2e/social.spec.ts
 *
 * SHOT_DIR verilirse masaüstü ve telefon ekran görüntüleri de kaydedilir (önizleme için).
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
const DAY = 86_400_000

const PHONE = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
}

/** Örnek oyuncular, puanlar, arkadaşlıklar ve bu haftaki dereceli oyunlar */
function seed(f: FakeSupabase): void {
  const names = ['emir_k', 'Deniz', 'Ayse_2012', 'Mert', 'KaanX', 'Zeynep', 'BurakSatranc', 'Elif_K', 'Can34', 'SelinChess', 'Ozan', 'Ece']
  names.forEach((username, i) => {
    const id = username.toLowerCase()
    f.users.push({ id, email: `${id}@ornek.com`, password: 'guclusifre1', username })
    const base = [1240, 1310, 1180, 1420, 990, 1515, 1365, 1102, 1275, 1460, 905, 1190][i]
    for (const [c, shift, games] of [['blitz', 0, 12 + i * 3], ['rapid', 60, 8 + i], ['bullet', -80, i % 3 === 0 ? 2 : 9]] as const) {
      Object.assign(f.ratingOf(id, c), { rating: base + shift + (i % 4) * 7, rd: 70, games })
    }
  })
  f.users.push({ id: 'misafir', email: '', password: 'x', username: 'Misafir_48213', guest: true })
  f.friendships.push(
    { user_id: 'emir_k', friend_id: 'deniz', status: 'accepted' },
    { user_id: 'mert', friend_id: 'emir_k', status: 'accepted' },
    { user_id: 'zeynep', friend_id: 'emir_k', status: 'accepted' },
    { user_id: 'ayse_2012', friend_id: 'emir_k', status: 'pending' },
    { user_id: 'emir_k', friend_id: 'kaanx', status: 'pending' }
  )
  // bu hafta biten dereceli oyunlar (haftalık sıralama)
  const weekly: [string, string, number, number][] = [
    ['emir_k', 'kaanx', 9, -9], ['emir_k', 'ozan', 7, -7], ['selinchess', 'emir_k', 6, -6], ['mert', 'can34', 11, -11],
    ['mert', 'elif_k', 8, -8], ['deniz', 'burakSatranc'.toLowerCase(), 10, -10], ['zeynep', 'ece', 5, -5], ['ayse_2012', 'ozan', 12, -12]
  ]
  weekly.forEach(([w, b, dw, db], i) => {
    f.newGame(w, b, '5+3', {
      status: 'finished', rated: true, result: dw > 0 ? '1-0' : '0-1', termination: 'resign',
      white_rating: f.ratingOf(w, 'blitz').rating, black_rating: f.ratingOf(b, 'blitz').rating, white_delta: dw, black_delta: db,
      ended_at: new Date(Date.now() - (i + 1) * DAY * 0.6).toISOString(), last_move_at: new Date().toISOString()
    })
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

async function open(opts: { phone?: boolean; signIn?: string; hash?: string } = {}): Promise<{ ctx: BrowserContext; page: Page; errors: string[] }> {
  const ctx = await browser.newContext({ locale: 'tr-TR', ...(opts.phone ? PHONE : { viewport: { width: 1440, height: 900 } }) })
  const site = new URL(WEB).origin
  // Yalnızca site ve sahte Supabase; başka her istek engellenir
  await ctx.route('**/*', (route) => {
    const u = route.request().url()
    if (u.startsWith(site) || u.startsWith(`http://127.0.0.1:${PORT}`) || u.startsWith('data:') || u.startsWith('blob:')) return route.continue()
    return route.abort()
  })
  const page = await ctx.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(`${WEB}${opts.hash ?? ''}`)
  if (opts.signIn) {
    await page.getByTestId('online-email').fill(`${opts.signIn}@ornek.com`)
    await page.getByTestId('online-password').fill('guclusifre1')
    await page.getByTestId('online-submit').click()
    await page.waitForSelector('.sidebar')
  }
  return { ctx, page, errors }
}

async function shot(page: Page, name: string): Promise<void> {
  if (!SHOT_DIR) return
  await page.waitForTimeout(400)
  await page.screenshot({ path: join(SHOT_DIR, `${name}.png`) })
}

/** emir_k ile Deniz arasında 4 hamlede biten (Deniz mat eder) dereceli bir oyun */
function finishedGame(): string {
  const g = fake.newGame('emir_k', 'deniz', '5+3', {
    status: 'active', rated: true, last_move_at: new Date().toISOString(),
    white_rating: fake.ratingOf('emir_k', 'blitz').rating, black_rating: fake.ratingOf('deniz', 'blitz').rating
  })
  const moves: [string, string][] = [['emir_k', 'f2f3'], ['deniz', 'e7e5'], ['emir_k', 'g2g4'], ['deniz', 'd8h4']]
  moves.forEach(([u, uci], ply) => expect(fake.liveFn(u, { op: 'act', gameId: g.id, action: { type: 'move', uci, ply } })[0]).toBe(200))
  expect(g.status).toBe('finished')
  return g.id
}

test('liderlik tablosu: genel ve haftalık, kendi satırım vurgulu', async () => {
  const { ctx, page, errors } = await open({ signIn: 'emir_k' })
  await page.getByTestId('nav-online-leaderboard').click()
  await expect(page.getByTestId('lb-row').first()).toContainText('Zeynep')
  await expect(page.locator('.lb-me')).toContainText('emir_k')
  await shot(page, 'masaustu-liderlik-genel')
  await page.getByTestId('lb-period-week').click()
  await expect(page.getByTestId('lb-row').first()).toContainText('Mert')
  await shot(page, 'masaustu-liderlik-haftalik')
  // bullet: 5 oyundan azı olanlar genel listede yok
  await page.getByTestId('lb-period-all').click()
  await page.getByTestId('lb-cat-bullet').click()
  await expect(page.getByTestId('lb-table')).not.toContainText('emir_k')
  expect(errors).toEqual([])
  await ctx.close()
})

test('arkadaşlar: ekle, gelen isteği kabul et, meydan oku; karşı taraf kabul edince oyun başlar', async () => {
  const { ctx, page, errors } = await open({ signIn: 'emir_k' })
  // gelen istek görünür olmalı: menüde sayı rozeti, Oyna ekranında şerit
  await expect(page.getByTestId('nav-friends-count')).toHaveText('1')
  await page.getByTestId('nav-online').click()
  await expect(page.getByTestId('online-friend-requests')).toBeVisible()
  await shot(page, 'masaustu-istek-seridi')
  await page.getByTestId('online-friend-requests-open').click()
  await expect(page.getByTestId('friends-screen')).toBeVisible()
  await expect(page.getByTestId('friends-incoming')).toContainText('Ayse_2012')
  await expect(page.getByTestId('friends-outgoing')).toContainText('KaanX')
  await expect(page.getByTestId('friend-row')).toHaveCount(3)
  await shot(page, 'masaustu-arkadaslar')

  await page.getByTestId('friends-name').fill('olmayan_biri')
  await page.getByTestId('friends-send').click()
  await expect(page.getByTestId('toast').last()).toContainText('bulunamadı')
  await page.getByTestId('friends-name').fill('Can34')
  await page.getByTestId('friends-send').click()
  await expect(page.getByTestId('toast').last()).toContainText('gönderildi')
  await page.getByTestId('friends-accept').click()
  await expect(page.getByTestId('friend-row')).toHaveCount(4)
  await expect(page.getByTestId('nav-friends-count')).toHaveCount(0)

  // Deniz'e meydan oku → bekleme ekranı → Deniz kabul eder → oyun başlar
  await page.getByTestId('friend-row').filter({ hasText: 'Deniz' }).getByTestId('friends-challenge').click()
  await page.getByTestId('challenge-tc-3+2').click()
  await shot(page, 'masaustu-meydan-okuma')
  await page.getByTestId('challenge-send').click()
  await expect(page.getByTestId('live-challenge-waiting')).toContainText('Deniz')
  const g = fake.games[fake.games.length - 1]
  expect(g.challenged_id).toBe('deniz')
  expect(fake.liveFn('deniz', { op: 'join', gameId: g.id })[0]).toBe(200)
  await expect(page.getByTestId('live-game')).toHaveAttribute('data-status', 'active', { timeout: 10_000 })
  expect(fake.liveFn('emir_k', { op: 'act', gameId: g.id, action: { type: 'abort' } })[0]).toBe(200)
  expect(errors).toEqual([])
  await ctx.close()
})

test('telefon (dikey ve yatay): bütün yazı kutuları ≥ 16 px (iOS odaklanınca büyütmesin), sayfa büyütülebilir (1.3.3: yalnızca tahtada kapalı)', async () => {
  const minFont = (page: Page): Promise<number[]> =>
    page.locator('input:visible, select:visible, textarea:visible').evaluateAll((els) => els.map((e) => parseFloat(getComputedStyle(e).fontSize)))
  for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
    const { ctx, page } = await open({ phone: true })
    await page.setViewportSize(viewport)
    await expect(page.getByTestId('online-email')).toBeVisible()
    const seen: number[] = [...(await minFont(page))]
    await expect(page.locator('meta[name=viewport]')).not.toHaveAttribute('content', /maximum-scale|user-scalable=no/)
    await page.getByTestId('online-email').fill('emir_k@ornek.com')
    await page.getByTestId('online-password').fill('guclusifre1')
    await page.getByTestId('online-submit').click()
    await page.waitForSelector('.sidebar')
    for (const hash of ['#/online', '#/online/friends', '#/settings', '#/play', '#/profile']) {
      await page.goto(`${WEB}${hash}`)
      await page.waitForTimeout(400)
      seen.push(...(await minFont(page)))
    }
    expect(seen.length).toBeGreaterThan(3)
    expect(Math.min(...seen), `${viewport.width}px`).toBeGreaterThanOrEqual(16)
    await ctx.close()
  }
})

test('telefon: alt sekmelerde Arkadaşlar var ve yalnızca o seçili görünür', async () => {
  const { ctx, page, errors } = await open({ phone: true, signIn: 'emir_k' })
  await page.getByTestId('tab-friends').click()
  await expect(page.getByTestId('friends-screen')).toBeVisible()
  await expect(page.getByTestId('tab-friends')).toHaveClass(/active/)
  await expect(page.getByTestId('tab-online')).not.toHaveClass(/active/)
  // beş sekme dar telefonda da tek satıra sığar
  await page.setViewportSize({ width: 360, height: 740 })
  const tops = await page.locator('.tabbar .tab').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)))
  expect(new Set(tops).size).toBe(1)
  expect(errors).toEqual([])
  await ctx.close()
})

test('gelen meydan okuma kartı: kabul edince oyuna geçer; profilde arkadaş ekle', async () => {
  const { ctx, page, errors } = await open({ signIn: 'emir_k' })
  const [, out] = fake.liveFn('mert', { op: 'challenge', friendId: 'emir_k', tc: '10+0', color: 'b' })
  const gameId = (out.value as { gameId: string }).gameId
  await expect(page.getByTestId('challenge-inbox')).toContainText('Mert', { timeout: 20_000 })
  await expect(page.getByTestId('challenge-inbox')).toContainText('10+0')
  await shot(page, 'masaustu-gelen-davet')
  await page.getByTestId('challenge-accept').click()
  await expect(page.getByTestId('live-game')).toHaveAttribute('data-status', 'active')
  expect(page.url()).toContain(gameId)
  fake.liveFn('mert', { op: 'act', gameId, action: { type: 'abort' } })

  await page.goto(`${WEB}#/online/player/elif_k`)
  await page.getByTestId('player-add-friend').click()
  await expect(page.getByTestId('player-pending')).toBeVisible()
  await page.goto(`${WEB}#/online/player/deniz`)
  await expect(page.getByTestId('player-challenge')).toBeVisible()
  await shot(page, 'masaustu-oyuncu-profili')
  expect(errors).toEqual([])
  await ctx.close()
})

test('rövanş: sonuç ekranında iste / rakibin isteğini kabul et → renkler değişmiş yeni oyun; paylaş ve incele', async () => {
  const id = finishedGame()
  const { ctx, page, errors } = await open({ signIn: 'emir_k', hash: '' })
  await page.goto(`${WEB}#/online/game/${id}`)
  await expect(page.getByTestId('live-result')).toContainText('Kaybettin')
  await expect(page.getByTestId('rematch-ask')).toBeVisible()
  await expect(page.getByTestId('live-share')).toBeVisible()
  await shot(page, 'masaustu-oyun-sonu-rovans')

  // rakip rövanş ister → kart görünür (yoklamayla)
  expect(fake.liveFn('deniz', { op: 'rematch', gameId: id })[0]).toBe(200)
  await expect(page.getByTestId('rematch-offer')).toBeVisible({ timeout: 10_000 })
  await shot(page, 'masaustu-rakip-rovans-istiyor')
  await page.getByTestId('rematch-accept').click()
  await expect(page.getByTestId('live-game')).toHaveAttribute('data-status', 'active')
  const old = fake.games.find((g) => g.id === id)!
  const next = fake.games.find((g) => g.id === old.rematch_id)!
  expect([next.white_id, next.black_id]).toEqual(['deniz', 'emir_k'])
  expect(page.url()).toContain(next.id)
  fake.liveFn('deniz', { op: 'act', gameId: next.id, action: { type: 'abort' } })

  // paylaş: bağlantı panoya
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto(`${WEB}#/online/game/${id}`)
  await page.getByTestId('live-share').click()
  await expect(page.getByTestId('toast').last()).toContainText('kopyalandı')

  // biten oyun yerel kütüphanede; inceleme sınırsız (2026-12-14'ten beri tadımlık sınırı yok)
  await page.getByTestId('live-review').click()
  await expect(page).toHaveURL(/#\/review\/\d+$/)
  await expect(page.getByTestId('taster-cta')).toHaveCount(0)
  await expect(page.getByTestId('taster-review-used')).toHaveCount(0)
  await page.waitForTimeout(1500)
  await shot(page, 'masaustu-inceleme')
  expect(errors).toEqual([])
  await ctx.close()
})

test('paylaşılan oyun bağlantısı giriş yapmadan izlenir; başka sayfa giriş ister', async () => {
  const id = finishedGame()
  const { ctx, page, errors } = await open({ hash: `#/online/game/${id}` })
  await expect(page.getByTestId('shared-banner')).toBeVisible()
  await expect(page.getByTestId('live-result')).toContainText('Siyah kazandı')
  await expect(page.getByTestId('rematch-ask')).toHaveCount(0)
  await shot(page, 'masaustu-paylasilan-oyun')
  await page.getByTestId('shared-play').click()
  await expect(page.getByTestId('web-signin')).toBeVisible()
  expect(errors).toEqual([])
  await ctx.close()
})

test('yayındaki web: her bölüm açık (kilit yok), ana sayfa ve menüde bütün bölümler; yerel profil yok', async () => {
  const { ctx, page, errors } = await open({ signIn: 'emir_k' })
  await expect(page.getByTestId('nav-home')).toBeVisible()
  await expect(page.locator('.nav-lock')).toHaveCount(0)
  await expect(page.getByTestId('nav-profile')).toHaveCount(0)
  await shot(page, 'masaustu-ana-sayfa')
  for (const path of ['/puzzles', '/puzzles/daily', '/lessons', '/openings', '/endgames', '/tools', '/insights', '/coach', '/library', '/analysis']) {
    await page.goto(`${WEB}#${path}`)
    await expect(page.locator('main')).toBeVisible()
    await expect(page.getByTestId('route-loading')).toHaveCount(0, { timeout: 15_000 })
    await expect(page.getByTestId('app-only'), path).toHaveCount(0)
    await expect(page.getByTestId('taster-cta'), path).toHaveCount(0)
  }
  await page.goto(`${WEB}#/puzzles/daily`)
  await expect(page.getByTestId('daily-info')).toBeVisible({ timeout: 30_000 })
  await shot(page, 'masaustu-gunun-bulmacasi')
  expect(errors).toEqual([])
  await ctx.close()
})

test('PWA: manifest, simgeler ve service worker yayında', async () => {
  const { ctx, page } = await open()
  const manifest = await (await page.request.get(`${WEB}manifest.webmanifest`)).json()
  expect(manifest.display).toBe('standalone')
  expect(manifest.icons.map((i: { purpose: string }) => i.purpose)).toContain('maskable')
  for (const i of manifest.icons) expect((await page.request.get(`${WEB}${i.src}`)).ok()).toBe(true)
  const sw = await (await page.request.get(`${WEB}sw.js`)).text()
  expect(sw).not.toContain('__PAWNUP_VERSION__')
  await expect(page.locator('link[rel=manifest]')).toHaveCount(1)
  // yayın derlemesinde service worker kaydolur
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.getRegistrations().then((r) => r.length)), { timeout: 10_000 }).toBe(1)
  await ctx.close()
})

test('telefon görünümleri (önizleme)', async () => {
  test.skip(!SHOT_DIR, 'yalnızca ekran görüntüsü alınırken')
  const id = finishedGame()
  const { ctx, page } = await open({ phone: true, signIn: 'emir_k' })
  await expect(page.getByTestId('pwa-install')).toBeVisible()
  await shot(page, 'telefon-1-cevrimici-ana-ekrana-ekle')
  await page.getByTestId('pwa-later').click()
  await page.goto(`${WEB}#/online/leaderboard`)
  await expect(page.getByTestId('lb-row').first()).toBeVisible()
  await shot(page, 'telefon-2-liderlik')
  await page.goto(`${WEB}#/online/friends`)
  await expect(page.getByTestId('friend-row').first()).toBeVisible()
  await shot(page, 'telefon-3-arkadaslar')
  await page.goto(`${WEB}#/online/game/${id}`)
  await expect(page.getByTestId('rematch-ask')).toBeVisible()
  await page.getByTestId('rematch-ask').scrollIntoViewIfNeeded()
  await shot(page, 'telefon-4-oyun-sonu-rovans')
  const [, out] = fake.liveFn('zeynep', { op: 'challenge', friendId: 'emir_k', tc: '5+0', color: 'w' })
  await page.goto(`${WEB}#/online`)
  await expect(page.getByTestId('challenge-inbox')).toBeVisible({ timeout: 20_000 })
  await shot(page, 'telefon-5-gelen-davet')
  await page.getByTestId('challenge-decline').click()
  await expect(page.getByTestId('challenge-inbox')).toHaveCount(0)
  expect(fake.games.find((g) => g.id === (out.value as { gameId: string }).gameId)?.termination).toBe('declined')
  await page.goto(`${WEB}#/puzzles/daily`)
  await expect(page.getByTestId('daily-info')).toBeVisible({ timeout: 30_000 })
  await shot(page, 'telefon-6-gunun-bulmacasi')
  await ctx.close()

  const shared = await open({ phone: true, hash: `#/online/game/${id}` })
  await expect(shared.page.getByTestId('shared-banner')).toBeVisible()
  await shot(shared.page, 'telefon-7-paylasilan-oyun')
  await shared.ctx.close()
})
