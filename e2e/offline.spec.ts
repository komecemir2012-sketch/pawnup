/**
 * Çevrimdışı kanıt testi.
 *
 * Uygulama HAMLE_FORCE_OFFLINE=1 ile açılır: Electron oturumu ağ emülasyonuyla
 * tamamen çevrimdışı yapılır. Ayrıca ana süreçteki ağ koruyucusu her http/ws
 * isteğini iptal edip kaydeder. Testler şunları doğrular:
 *  - her ekran internetsiz açılıyor ve sayfa hatası yok,
 *  - Stockfish (WASM, Worker) yükleniyor ve bot hamle yapıyor,
 *  - oyun bitince veritabanına kaydediliyor ve puan güncelleniyor,
 *  - uygulama boyunca hiçbir dış ağ isteği denenmedi.
 */
import { test, expect, type Page } from '@playwright/test'
import { appInfo as readInfo, clickSquare as click, isWeb, launchApp, type LaunchedApp, type Square } from './helpers'

let launched: LaunchedApp
let page: Page
let pageErrors: string[]

const clickSquare = (sq: Square): Promise<void> => click(page, sq)

async function move(from: Square, to: Square): Promise<void> {
  await clickSquare(from)
  await clickSquare(to)
}

function plyCount(): Promise<number> {
  return page.locator('[data-testid=move-list] .move:not(.empty)').count()
}

const appInfo = (): ReturnType<typeof readInfo> => readInfo(page)

test.describe.configure({ mode: 'serial' })

test.beforeAll(async () => {
  launched = await launchApp()
  page = launched.page
  pageErrors = launched.pageErrors
})

test.afterAll(async () => {
  await launched?.close()
})

test('uygulama çevrimdışı modda açılır', async () => {
  const info = await appInfo()
  // web sürümünde ağ emülasyonu yok; dış istekleri test tarayıcısı engeller (helpers.launchWeb)
  expect(info.forcedOffline).toBe(!isWeb)
  await expect(page.getByTestId('game-rating')).toHaveText(/800/)
})

test('tüm ekranlar internetsiz açılır', async () => {
  await page.getByTestId('nav-insights').click()
  await expect(page.getByTestId('insights-screen')).toHaveAttribute('data-ready', '1')
  await page.getByTestId('nav-tools').click()
  await expect(page.getByTestId('tools-hub')).toBeVisible()
  await page.getByTestId('nav-lessons').click()
  await expect(page.getByTestId('lessons-hub')).toBeVisible()
  await page.getByTestId('nav-endgames').click()
  await expect(page.getByTestId('endgames-hub')).toBeVisible()
  await page.getByTestId('nav-openings').click()
  await expect(page.getByTestId('openings-hub')).toBeVisible()
  await page.getByTestId('op-explorer').click()
  await expect(page.getByTestId('explorer-screen')).toBeVisible()
  await page.getByTestId('nav-analysis').click()
  await expect(page.getByTestId('analysis-screen')).toBeVisible()
  await page.getByTestId('nav-library').click()
  await expect(page.getByTestId('library-screen')).toBeVisible()
  // bulmaca bölümü ve tüm modları
  const puzzleModes: [string, string][] = [
    ['pm-rated', 'puzzle-train'],
    ['pm-themes', 'themes-screen'],
    ['pm-daily', 'puzzle-daily'],
    ['pm-rush3', 'run-rush3'],
    ['pm-rush5', 'run-rush5'],
    ['pm-survival', 'run-survival'],
    ['pm-review', 'puzzle-review'],
    ['pm-mine', 'puzzle-mine']
  ]
  for (const [card, screen] of puzzleModes) {
    await page.getByTestId('nav-puzzles').click()
    await page.getByTestId(card).click()
    await expect(page.getByTestId(screen)).toBeVisible()
  }
  await page.getByTestId('nav-settings').click()
  await expect(page.getByTestId('open-about')).toBeVisible()
  await page.getByTestId('nav-play').click()
  await expect(page.getByTestId('start-game')).toBeVisible()
  await expect(page.locator('.cg-wrap piece')).toHaveCount(32)
  await page.getByTestId('nav-home').click()
  await expect(page.getByTestId('home-play-bot')).toBeVisible()
  expect(pageErrors).toEqual([])
})

test('bota karşı dereceli oyun: hamle, bot cevabı, teslim, kayıt ve puan', async () => {
  await page.getByTestId('nav-play').click()
  await page.getByTestId('mode-bot').click()
  await page.getByTestId('bot-ali').click()
  await expect(page.getByTestId('bot-hero-name')).toHaveText('Seviye 3')
  await expect(page.locator('.bot-hero')).toContainText('800 ELO')
  await page.getByTestId('bot-cem').click()
  await expect(page.getByTestId('bot-hero-name')).toHaveText('Seviye 1')
  await page.getByTestId('color-w').click()
  await page.getByTestId('rated').click()
  await page.getByTestId('tc-5+0').click()
  await page.getByTestId('start-game').click()
  await expect(page.getByTestId('move-list')).toBeVisible()

  await move('e2', 'e4')
  // Bot (Stockfish WASM, Web Worker) cevap verene kadar bekle
  await expect.poll(plyCount, { timeout: 30_000 }).toBeGreaterThanOrEqual(2)
  await move('d2', 'd4')
  await expect.poll(plyCount, { timeout: 30_000 }).toBeGreaterThanOrEqual(4)

  await page.getByTestId('resign').click()
  await page.getByTestId('confirm-yes').click()
  await expect(page.getByTestId('game-over')).toBeVisible()
  await page.getByTestId('game-over-new').click()

  await page.getByTestId('nav-home').click()
  await expect(page.getByTestId('recent-games').locator('li')).toHaveCount(1)
  // Kayıp → puan 800'ün altına düşmeli
  const rating = parseInt((await page.getByTestId('game-rating').textContent()) ?? '', 10)
  expect(rating).toBeLessThan(800)
})

test('arkadaşla oyun: iki taraf da oynar, beraberlikle biter', async () => {
  await page.getByTestId('nav-play').click()
  await page.getByTestId('mode-friend').click()
  await page.getByTestId('start-game').click()
  await move('e2', 'e4')
  await move('e7', 'e5')
  await move('g1', 'f3')
  await expect.poll(plyCount).toBe(3)
  await page.getByTestId('agree-draw').click()
  await page.getByTestId('confirm-yes').click()
  await expect(page.getByTestId('game-over')).toBeVisible()
  await page.getByTestId('game-over-new').click()
})

test('dil değiştirme (İngilizce ↔ Türkçe)', async () => {
  await page.getByTestId('nav-settings').click()
  await page.getByTestId('lang-en').click()
  await expect(page.getByTestId('nav-online')).toContainText('Play')
  await page.getByTestId('lang-tr').click()
  await expect(page.getByTestId('nav-online')).toContainText('Oyna')
})

test('hiçbir dış ağ isteği yapılmadı ve dış istekler engelli', async () => {
  expect(pageErrors).toEqual([])
  const before = await appInfo()
  expect(before.blockedRequests).toEqual([])

  const result = await page.evaluate(async () => {
    try {
      await fetch('https://example.com/')
      return 'reached'
    } catch {
      return 'blocked'
    }
  })
  expect(result).toBe('blocked')
})
