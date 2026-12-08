/**
 * Aşama 3 uçtan uca: PGN içe aktarma → oyun incelemesi (gerçek Stockfish) → kendini test et
 * → kendi hatalarından bulmaca → analiz tahtası (motor satırları, varyant ağacı, FEN yükleme).
 */
import { test, expect, type Page } from '@playwright/test'
import { launchApp, playUci, type LaunchedApp } from './helpers'

let launched: LaunchedApp
let page: Page
let gameId = 0

// Beyaz 3.Vxe5+?? ile veziri veriyor; Siyah ("Oyuncu" = varsayılan oyuncu adı) 3...Fe7?? ile almıyor (doğrusu 3...Axe5).
const PGN = `[Event "Kaçan vezir"]
[White "Rakip"]
[Black "Oyuncu"]
[Result "1/2-1/2"]

1. e4 e5 2. Qh5 Nc6 3. Qxe5+ Be7 4. Qxg7 Bf6 5. Qg3 1/2-1/2
`

test.describe.configure({ mode: 'serial' })

test.beforeAll(async () => {
  launched = await launchApp()
  page = launched.page
})

test.afterAll(async () => {
  await launched?.close()
})

test('kütüphane: PGN yapıştırarak içe aktarma, arama ve filtre', async () => {
  await page.getByTestId('nav-library').click()
  await expect(page.getByTestId('library-screen')).toBeVisible()
  await expect(page.getByTestId('lib-empty')).toBeVisible()
  await page.getByTestId('lib-import-paste').click()
  await page.getByTestId('lib-paste-text').fill(PGN + '\n' + PGN)
  await page.getByTestId('lib-paste-import').click()
  const rows = page.locator('[data-testid^="lib-row-"]')
  await expect(rows).toHaveCount(1) // aynı oyun ikinci kez eklenmez
  gameId = Number((await rows.first().getAttribute('data-testid'))!.replace('lib-row-', ''))
  expect(gameId).toBeGreaterThan(0)

  await page.getByTestId('lib-search').fill('olmayan-oyuncu')
  await expect(page.getByTestId('lib-empty')).toBeVisible()
  await page.getByTestId('lib-search').fill('rakip')
  await expect(rows).toHaveCount(1)
  await page.getByTestId('lib-search').fill('')
})

test('oyun incelemesi: sınıflandırma, isabet, özet', async () => {
  await page.getByTestId(`lib-review-${gameId}`).click()
  const screen = page.getByTestId('review-screen')
  await expect(screen).toHaveAttribute('data-reviewed', 'no')
  await expect(page.getByTestId('review-opening')).toContainText('C20')
  await page.getByTestId('review-preset-fast').click()
  await page.getByTestId('review-start').click()
  await expect(screen).toHaveAttribute('data-reviewed', 'yes', { timeout: 90_000 })

  const accW = Number(await page.getByTestId('acc-white').textContent())
  const accB = Number(await page.getByTestId('acc-black').textContent())
  expect(accW).toBeGreaterThan(0)
  expect(accB).toBeGreaterThan(0)
  expect(accW).toBeLessThan(90)
  // 3.Vxe5+ ve 3...Fe7 büyük hata
  expect(Number(await page.getByTestId('count-w-blunder').textContent())).toBeGreaterThanOrEqual(1)
  expect(Number(await page.getByTestId('count-b-blunder').textContent())).toBeGreaterThanOrEqual(1)
  await expect(page.getByTestId('eval-graph')).toBeVisible()
  await expect(page.getByTestId('review-summary')).toContainText('%')

  // gezinme: 6. yarım hamle = Be7
  await page.getByTestId('review-move-5').click()
  await expect(screen).toHaveAttribute('data-ply', '6')
  await expect(page.getByTestId('review-explain')).toContainText('Be7')
  await expect(page.getByTestId('review-explain')).toContainText('Nxe5')
  await page.getByTestId('review-prev').click()
  await expect(screen).toHaveAttribute('data-ply', '5')

  // kütüphanede isabet görünür
  await page.getByTestId('review-back').click()
  await expect(page.getByTestId(`lib-acc-${gameId}`)).toBeVisible()
  await page.getByTestId(`lib-review-${gameId}`).click()
  await expect(screen).toHaveAttribute('data-reviewed', 'yes')
})

test('kendini test et: hatalı hamleler bulmaca olarak sorulur', async () => {
  await page.getByTestId('review-selftest').click()
  const root = page.getByTestId('selftest')
  await expect(root).toBeVisible()
  await expect(page.getByTestId('selftest-count')).toBeVisible()
  for (let i = 0; i < 10; i++) {
    if (await page.getByTestId('selftest-result').isVisible()) break
    await expect(root).toHaveAttribute('data-phase', 'play')
    await page.getByTestId('puzzle-solution').click()
    await expect(page.getByTestId('selftest-answer')).toBeVisible()
    await page.getByTestId('selftest-next').click()
  }
  await expect(page.getByTestId('selftest-result')).toBeVisible()
  await page.getByTestId('selftest-result').getByRole('link').click()
  await expect(page.getByTestId('review-screen')).toBeVisible()
})

test('kendi hatalarımdan bulmaca: çözülür ve tekrar kutusuna girer', async () => {
  const p = await page.evaluate(() => (globalThis as any).hamle.myPuzzles.next([]))
  expect(p).toBeTruthy()
  expect(p.moves).toEqual(['h5e5', 'c6e5']) // 3.Vxe5+ Axe5
  await page.getByTestId('nav-puzzles').click()
  await expect(page.getByTestId('pm-mine')).toContainText('1')
  await page.getByTestId('pm-mine').click()
  const root = page.getByTestId('puzzle-mine')
  await expect(root).toHaveAttribute('data-puzzle-id', p.id)
  const solution: string[] = p.moves.slice(1)
  for (let i = 0; i < solution.length; i += 2) {
    await expect(root).toHaveAttribute('data-step', String(i))
    await expect(root).toHaveAttribute('data-phase', 'play')
    await playUci(page, solution[i])
  }
  await expect(root).toHaveAttribute('data-phase', 'done')
  await expect(page.getByTestId('mine-next-at')).toBeVisible()
  await expect(page.getByTestId('mine-game-link')).toBeVisible()
})

test('analiz tahtası: motor satırları, varyant ağacı, FEN yükleme', async () => {
  await page.goto(page.url().replace(/#.*$/, `#/review/${gameId}`))
  await page.getByTestId('review-open-analysis').click()
  const screen = page.getByTestId('analysis-screen')
  await expect(screen).toBeVisible()
  await expect(page.getByTestId('analysis-line-0')).toBeVisible({ timeout: 30_000 })
  await page.getByTestId('multipv-3').click()
  await expect(page.getByTestId('analysis-line-2')).toBeVisible({ timeout: 30_000 })

  // yeni tahtada hamle oyna → ağaçta görünür, geri al → yan varyant
  await page.getByTestId('analysis-reset').click()
  await playUci(page, 'e2e4')
  await expect(page.locator('[data-testid^="tree-move-"]')).toHaveCount(1)
  await page.getByTestId('an-prev').click()
  await playUci(page, 'd2d4')
  await expect(page.locator('[data-testid^="tree-move-"]')).toHaveCount(2)
  await page.getByTestId('tree-promote').click()
  await expect(page.locator('[data-testid^="tree-move-"]').first()).toHaveText(/d4/)

  // FEN yükle
  const fen = '8/8/8/4k3/8/8/4P3/4K3 w - - 0 1'
  await page.getByTestId('load-open').click()
  await page.getByTestId('load-text').fill(fen)
  await page.getByTestId('load-fen').click()
  await expect(screen).toHaveAttribute('data-fen', fen)
  await page.getByTestId('load-open').click()
  await page.getByTestId('load-text').fill('bu bir fen değil')
  await page.getByTestId('load-fen').click()
  await expect(page.getByTestId('load-error')).toBeVisible()
  expect(launched.pageErrors).toEqual([])
})
