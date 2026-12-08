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
import { test, expect, _electron as electron, type ElectronApplication, type Page } from '@playwright/test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const ROOT = resolve(__dirname, '..')

let app: ElectronApplication
let page: Page
let userData: string
const pageErrors: string[] = []

type Square = `${'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'h'}${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`

/** Tahtanın o anki yönüne göre bir kareye tıklar. */
async function clickSquare(sq: Square): Promise<void> {
  const box = await page.getByTestId('board').boundingBox()
  if (!box) throw new Error('tahta bulunamadı')
  const black = await page.locator('.cg-wrap.orientation-black').count()
  const file = sq.charCodeAt(0) - 97
  const rank = Number(sq[1]) - 1
  const col = black ? 7 - file : file
  const row = black ? rank : 7 - rank
  const size = box.width / 8
  await page.mouse.click(box.x + (col + 0.5) * size, box.y + (row + 0.5) * size)
}

async function move(from: Square, to: Square): Promise<void> {
  await clickSquare(from)
  await clickSquare(to)
}

function plyCount(): Promise<number> {
  return page.locator('[data-testid=move-list] .move:not(.empty)').count()
}

async function appInfo(): Promise<{ blockedRequests: string[]; forcedOffline: boolean }> {
  return page.evaluate(() => (globalThis as any).hamle.app.info())
}

test.describe.configure({ mode: 'serial' })

test.beforeAll(async () => {
  userData = mkdtempSync(join(tmpdir(), 'hamle-e2e-'))
  const env = { ...process.env, HAMLE_FORCE_OFFLINE: '1', HAMLE_USER_DATA: userData }
  // HAMLE_E2E_EXE verilirse paketlenmiş uygulama (ör. dist/win-unpacked/Hamle.exe) test edilir.
  const exe = process.env.HAMLE_E2E_EXE
  app = exe
    ? await electron.launch({ executablePath: resolve(ROOT, exe), args: [], env })
    : await electron.launch({ args: [ROOT], cwd: ROOT, env })
  page = await app.firstWindow()
  page.on('pageerror', (e) => pageErrors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error') pageErrors.push(`console: ${m.text()}`)
  })
  await page.waitForSelector('.sidebar')
})

test.afterAll(async () => {
  await app?.close()
  try {
    rmSync(userData, { recursive: true, force: true })
  } catch {
    // Windows dosya kilidi: geçici klasör sonra temizlenir
  }
})

test('uygulama çevrimdışı modda açılır', async () => {
  const info = await appInfo()
  expect(info.forcedOffline).toBe(true)
  await expect(page.getByTestId('game-rating')).toHaveText(/800/)
})

test('tüm ekranlar internetsiz açılır', async () => {
  const comingSoon = ['puzzles', 'lessons', 'openings', 'endgames', 'analysis', 'library', 'insights', 'tools']
  for (const id of comingSoon) {
    await page.getByTestId(`nav-${id}`).click()
    await expect(page.getByTestId('coming-soon')).toBeVisible()
  }
  await page.getByTestId('nav-settings').click()
  await expect(page.getByTestId('offline-status')).toBeVisible()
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
  await page.getByTestId('bot-cem').click()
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
  await expect(page.getByTestId('nav-play')).toContainText('Play')
  await page.getByTestId('lang-tr').click()
  await expect(page.getByTestId('nav-play')).toContainText('Oyna')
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
