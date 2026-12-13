/**
 * 1.5.0 uçtan uca: inceleme → "Koça sor" açıklaması → otomatik bulmaca → Koçum (hata profili + haftalık program)
 * → ana sayfada bugünün çalışması → turnuva ekranı. SHOT_DIR verilirse önizleme ekran görüntüleri de alınır.
 */
import { test, expect, type Page } from '@playwright/test'
import { launchApp, type LaunchedApp } from './helpers'

let launched: LaunchedApp
let page: Page
const shot = async (name: string): Promise<void> => {
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png` })
}
const goto = (hash: string): Promise<void> => page.evaluate((h) => void ((globalThis as any).location.hash = h), hash)

// "Oyuncu" (varsayılan oyuncu adı) siyahla iki kez f7'den mat oluyor, bir kez veziri almıyor.
const game = (event: string, moves: string, result: string): string =>
  `[Event "${event}"]\n[White "Rakip"]\n[Black "Oyuncu"]\n[Result "${result}"]\n\n${moves} ${result}\n`
const PGNS = [
  game('Çoban 1', '1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7#', '1-0'),
  game('Çoban 2', '1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7#', '1-0'),
  game('Kaçan vezir', '1. e4 e5 2. Qh5 Nc6 3. Qxe5+ Be7 4. Qxg7 Bf6 5. Qg3', '1/2-1/2')
]

test.describe.configure({ mode: 'serial' })

test.beforeAll(async () => {
  launched = await launchApp()
  page = launched.page
  await page.evaluate(async () => (globalThis as any).hamle.settings.set('language', 'tr'))
  await page.reload()
  await page.waitForSelector('.sidebar')
})

test.afterAll(async () => {
  await launched?.close()
})

test('koça sor: hatalı hamlenin açıklaması + otomatik bulmaca', async () => {
  await page.getByTestId('nav-library').click()
  await page.getByTestId('lib-import-paste').click()
  await page.getByTestId('lib-paste-text').fill(PGNS.join('\n'))
  await page.getByTestId('lib-paste-import').click()
  const rows = page.locator('[data-testid^="lib-row-"]')
  await expect(rows).toHaveCount(3)
  for (const el of await page.getByTestId('toast').all()) await el.click().catch(() => undefined)
  const ids = await rows.evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-testid')!.replace('lib-row-', ''))))
  for (const id of ids) {
    await goto(`#/review/${id}`)
    const screen = page.getByTestId('review-screen')
    await page.getByTestId('review-preset-fast').click()
    await page.getByTestId('review-start').click()
    await expect(screen).toHaveAttribute('data-reviewed', 'yes', { timeout: 90_000 })
  }
  // otomatik bulmacalar oluştu (ayar varsayılan açık)
  const counts = await page.evaluate(() => (globalThis as any).hamle.myPuzzles.counts())
  expect(counts.total).toBeGreaterThanOrEqual(1)

  // Çoban 1: 3...Af6?? (6. yarım hamle) → Koça sor
  const scholar = Math.min(...ids)
  await goto(`#/review/${scholar}`)
  await expect(page.getByTestId('review-screen')).toHaveAttribute('data-reviewed', 'yes')
  await page.getByTestId('review-move-5').click()
  await page.getByTestId('ask-coach').click()
  const panel = page.getByTestId('ask-coach-panel')
  await expect(panel).toBeVisible()
  await expect(panel).toHaveAttribute('data-good', '0')
  await expect(panel).toContainText('kazanma şansını')
  await expect(panel).toContainText('Motorun önerisi')
  await shot('1-koca-sor')
  // başka hamleye geçince panel kapanır
  await page.getByTestId('review-prev').click()
  await expect(panel).toBeHidden()
})

test('Koçum: hata profili ve haftalık program', async () => {
  await page.getByTestId('nav-coach').click()
  const screen = page.getByTestId('coach-screen')
  await expect(screen).toHaveAttribute('data-ready', '1', { timeout: 20_000 })
  const prof = page.getByTestId('mistake-profile')
  await expect(prof).toHaveAttribute('data-games', '3')
  const cats = page.getByTestId('mistake-cat')
  expect(await cats.count()).toBeGreaterThanOrEqual(1)
  const plan = page.getByTestId('study-plan')
  await expect(plan).toHaveAttribute('data-ready', '1')
  await expect(page.getByTestId('study-day-0')).toBeVisible()
  await expect(page.getByTestId('study-day-6')).toBeVisible()
  await expect(page.getByTestId('coach-mine-line')).toBeVisible()
  await shot('2-kocum')

  // elle işaretleme kalıcı (kv)
  const first = plan.getByTestId('study-task').filter({ has: page.locator('[data-testid^="study-check-"]:not([disabled])') }).first()
  const before = Number(await plan.getAttribute('data-done'))
  await first.locator('[data-testid^="study-check-"]').click()
  await expect(plan).toHaveAttribute('data-done', String(before + 1))
  await page.reload()
  await page.waitForSelector('.sidebar')
  await expect(page.getByTestId('study-plan')).toHaveAttribute('data-done', String(before + 1), { timeout: 20_000 })

  // "Örnek" incelemede ilgili hamleyi açar
  await page.getByTestId('mistake-example').first().click()
  await expect(page.getByTestId('review-screen')).not.toHaveAttribute('data-ply', '0')
})

test('ana sayfa: bugünün çalışması', async () => {
  await page.getByTestId('nav-home').click()
  const plan = page.getByTestId('study-plan')
  await expect(plan).toHaveAttribute('data-ready', '1', { timeout: 15_000 })
  expect(await plan.getByTestId('study-task').count()).toBeGreaterThanOrEqual(2)
  await shot('3-ana-sayfa-bugunun-calismasi')
  await page.getByTestId('study-open').click()
  await expect(page.getByTestId('coach-screen')).toBeVisible()
})

test('ayar: otomatik bulmaca kapatılabilir; turnuva ekranı açılır', async () => {
  await page.getByTestId('nav-settings').click()
  await expect(page.getByTestId('auto-my-puzzles-toggle')).toBeVisible()
  await goto('#/online/tournaments')
  await expect(page.getByTestId('tournaments-screen')).toBeVisible()
})
