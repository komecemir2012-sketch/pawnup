/**
 * pawnup.net ana sayfasındaki önizleme görüntüleri (1.3.3: "gerçek oyun ekranı" görünsün). Yalnızca LANDING_DIR verilince çalışır:
 *
 *   PAWNUP_FAKE_PORT=54329 PAWNUP_SUPABASE_URL=http://127.0.0.1:54329 PAWNUP_SUPABASE_KEY=sb_publishable_test PAWNUP_WEB_FULL=0 \
 *     LANDING_DIR=/tmp/landing npm run test:e2e:web -- e2e/landingShots.spec.ts
 *
 * Çıktı: screenshot.png (1280×800, masaüstü canlı oyun) ve screenshot-phone.png (585×840, telefon). Sonra webp'ye çevrilip
 * pages-site dalının köküne konur.
 */
import { test, chromium } from '@playwright/test'
import { join } from 'node:path'
import { createFakeSupabase } from './fakeSupabase'

const WEB = process.env.PAWNUP_E2E_WEB ?? ''
const PORT = Number(process.env.PAWNUP_FAKE_PORT ?? 0)
const DIR = process.env.LANDING_DIR
test.skip(!WEB || !PORT || !DIR, 'yalnızca önizleme görüntüsü için (LANDING_DIR)')

// İtalyan oyunu, 15. hamle civarı: iki taraf da rok yapmış, orta oyun
const MOVES = 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3 d7d6 e1g1 e8g8 a2a4 a7a6 b1d2 c8e6 c4e6 f7e6 b2b4 c5a7 d1b3 d8d7 f1e1 h7h6'.split(' ')

test('ana sayfa önizlemeleri', async () => {
  const fake = createFakeSupabase()
  fake.users.push({ id: 'ada', email: 'ada@ornek.com', password: 'guclusifre1', username: 'AdaSatranc' })
  fake.users.push({ id: 'deniz', email: 'deniz@ornek.com', password: 'guclusifre1', username: 'Deniz' })
  Object.assign(fake.ratingOf('ada', 'blitz'), { rating: 1248, rd: 60, games: 40 })
  Object.assign(fake.ratingOf('deniz', 'blitz'), { rating: 1263, rd: 60, games: 52 })
  const g = fake.newGame('ada', 'deniz', '5+3', { status: 'active', rated: true, white_rating: 1248, black_rating: 1263 })
  for (const uci of MOVES) {
    const who = g.ply % 2 === 0 ? 'ada' : 'deniz'
    fake.liveFn(who, { op: 'act', gameId: g.id, action: { type: 'move', uci, ply: g.ply } })
  }
  // saatler: oyunun ortası gibi; sıra beyazda, saat yeni başladı
  Object.assign(g, { white_ms: 187_000, black_ms: 203_000, last_move_at: new Date().toISOString() })
  await fake.listen(PORT)
  const browser = await chromium.launch(process.env.PAWNUP_E2E_CHROME ? { executablePath: process.env.PAWNUP_E2E_CHROME } : {})

  for (const view of [
    { name: 'screenshot', viewport: { width: 1280, height: 800 }, scale: 1, phone: false },
    { name: 'screenshot-phone', viewport: { width: 390, height: 844 }, scale: 1.5, phone: true }
  ]) {
    const ctx = await browser.newContext({
      locale: 'tr-TR',
      viewport: view.viewport,
      deviceScaleFactor: view.scale,
      isMobile: view.phone,
      hasTouch: view.phone
    })
    const page = await ctx.newPage()
    await page.goto(WEB)
    await page.getByTestId('online-email').fill('ada@ornek.com')
    await page.getByTestId('online-password').fill('guclusifre1')
    await page.getByTestId('online-submit').click()
    await page.waitForSelector('.sidebar')
    await page.goto(`${WEB}#/online/game/${g.id}`)
    await page.getByTestId('live-game').waitFor()
    await page.waitForTimeout(1200)
    await page.screenshot({
      path: join(DIR!, `${view.name}.png`),
      clip: view.phone ? { x: 0, y: 0, width: 390, height: 560 } : undefined
    })
    await ctx.close()
  }
  await browser.close()
  fake.close()
})
