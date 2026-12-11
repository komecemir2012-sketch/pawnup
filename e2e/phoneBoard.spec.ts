/**
 * Web sürümü telefonda oyun ekranının ölçüleri (Emir, 2026-12-11: "tahta ve telefondaki menüler chess.com ile aynı boyutta olsun").
 * Tahta kenardan kenara (ekran genişliği kadar), oyuncu satırları ince, alt sekme çubuğu sabit yükseklikte ve hepsi
 * kaydırmadan aynı ekrana sığar. Sahte Supabase ile çalışır (social.spec.ts ile aynı derleme):
 *
 *   PAWNUP_FAKE_PORT=54329 PAWNUP_SUPABASE_URL=http://127.0.0.1:54329 PAWNUP_SUPABASE_KEY=sb_publishable_test \
 *     PAWNUP_WEB_FULL=0 npm run test:e2e:web -- e2e/phoneBoard.spec.ts
 *
 * SHOT_DIR verilirse her genişlik için ekran görüntüsü kaydedilir.
 */
import { test, expect, chromium, type Browser, type Page } from '@playwright/test'
import { join } from 'node:path'
import { createFakeSupabase, type FakeSupabase } from './fakeSupabase'

const WEB = process.env.PAWNUP_E2E_WEB ?? ''
const PORT = Number(process.env.PAWNUP_FAKE_PORT ?? 0)
const SHOT_DIR = process.env.SHOT_DIR
test.skip(!WEB || !PORT, 'yalnızca web derlemesi + sahte Supabase kapısıyla (PAWNUP_FAKE_PORT)')

const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
/** Yaygın telefon genişlikleri ve Safari'nin görünen alan yükseklikleri (adres çubuğu açıkken) */
const PHONES = [
  { width: 360, height: 640 },
  { width: 390, height: 664 },
  { width: 393, height: 659 },
  { width: 430, height: 740 }
]

let fake: FakeSupabase
let browser: Browser

test.beforeAll(async () => {
  fake = createFakeSupabase()
  for (const [id, username] of [['emir_k', 'emir_k'], ['deniz', 'Deniz']]) {
    fake.users.push({ id, email: `${id}@ornek.com`, password: 'guclusifre1', username })
    Object.assign(fake.ratingOf(id, 'blitz'), { rating: 1240, rd: 70, games: 20 })
  }
  await fake.listen(PORT)
  browser = await chromium.launch(process.env.PAWNUP_E2E_CHROME ? { executablePath: process.env.PAWNUP_E2E_CHROME } : {})
})
test.afterAll(async () => {
  await browser?.close()
  fake?.close()
})

async function open(phone: { width: number; height: number }, hash: string): Promise<Page> {
  const ctx = await browser.newContext({
    locale: 'tr-TR',
    viewport: phone,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent: IPHONE_UA
  })
  const site = new URL(WEB).origin
  await ctx.route('**/*', (route) => {
    const u = route.request().url()
    if (u.startsWith(site) || u.startsWith(`http://127.0.0.1:${PORT}`) || u.startsWith('data:') || u.startsWith('blob:')) return route.continue()
    return route.abort()
  })
  const page = await ctx.newPage()
  await page.goto(WEB)
  await page.getByTestId('online-email').fill('emir_k@ornek.com')
  await page.getByTestId('online-password').fill('guclusifre1')
  await page.getByTestId('online-submit').click()
  await page.waitForSelector('.sidebar')
  await page.goto(`${WEB}${hash}`)
  return page
}

interface Box {
  x: number
  y: number
  width: number
  height: number
}
async function measure(page: Page): Promise<{ vw: number; vh: number; scrollW: number; top: Box; board: Box; bars: Box[]; tabbar: Box }> {
  return page.evaluate(() => {
    const box = (el: Element | null): Box => {
      const r = el!.getBoundingClientRect()
      return { x: r.x, y: r.y, width: r.width, height: r.height }
    }
    return {
      vw: innerWidth,
      vh: innerHeight,
      scrollW: document.documentElement.scrollWidth,
      top: box(document.querySelector('.sidebar')),
      board: box(document.querySelector('cg-board')),
      bars: Array.from(document.querySelectorAll('.board-stack .player-bar'), box),
      tabbar: box(document.querySelector('.tabbar'))
    }
  })
}

/** chess.com telefon oranları: tahta tam genişlik, ince oyuncu satırları, hepsi tek ekranda */
function expectPhoneLayout(m: Awaited<ReturnType<typeof measure>>): void {
  expect(m.scrollW).toBeLessThanOrEqual(m.vw)
  expect(m.board.x).toBeGreaterThanOrEqual(0)
  // kenardan kenara: tahta ekran genişliğinden en çok 8 px dar (8'in katına yuvarlama)
  expect(m.board.width).toBeGreaterThan(m.vw - 8)
  expect(m.board.width).toBeLessThanOrEqual(m.vw)
  expect(m.bars).toHaveLength(2)
  for (const b of m.bars) expect(b.height).toBeLessThanOrEqual(48)
  // üst oyuncu satırı üst çubuğa, alt satır alt sekmelere yakın; hepsi kaydırmadan görünür
  expect(m.bars[0].y).toBeGreaterThanOrEqual(m.top.y + m.top.height - 1)
  expect(m.bars[1].y + m.bars[1].height).toBeLessThanOrEqual(m.tabbar.y + 1)
  expect(m.tabbar.height).toBeLessThanOrEqual(60)
}

for (const phone of PHONES) {
  test(`telefon ${phone.width}px: çevrimiçi oyunda tahta kenardan kenara, her şey tek ekranda`, async () => {
    const g = fake.newGame('emir_k', 'deniz', '10+0', {
      status: 'active',
      rated: true,
      last_move_at: new Date().toISOString(),
      white_rating: 1240,
      black_rating: 1240
    })
    for (const [u, uci] of [['emir_k', 'e2e4'], ['deniz', 'e7e5'], ['emir_k', 'g1f3'], ['deniz', 'b8c6'], ['emir_k', 'f1c4'], ['deniz', 'f8c5']] as const) {
      fake.liveFn(u, { op: 'act', gameId: g.id, action: { type: 'move', uci, ply: fake.games.find((x) => x.id === g.id)!.ply } })
    }
    const page = await open(phone, `#/online/game/${g.id}`)
    await expect(page.getByTestId('live-bar-bottom')).toBeVisible()
    await page.waitForTimeout(500)
    if (SHOT_DIR) await page.screenshot({ path: join(SHOT_DIR, `cevrimici-${phone.width}.png`) })
    expectPhoneLayout(await measure(page))
    await page.context().close()
  })

  test(`telefon ${phone.width}px: botla oyunda da aynı ölçüler`, async () => {
    const page = await open(phone, '#/play')
    await page.getByTestId('start-game').click()
    await expect(page.getByTestId('bar-bottom')).toBeVisible()
    await page.waitForTimeout(500)
    if (SHOT_DIR) await page.screenshot({ path: join(SHOT_DIR, `bot-${phone.width}.png`) })
    expectPhoneLayout(await measure(page))
    await page.context().close()
  })
}
