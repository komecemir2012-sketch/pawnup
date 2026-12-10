/**
 * Akıllı Koç uçtan uca: incelenen oyunlarda koç yorumu → ana sayfada kişisel antrenman kartı →
 * özel antrenman oturumu; açılış kütüphanesinde "Açılış tuzakları" grubu.
 * SHOT_DIR verilirse önizleme ekran görüntüleri de alınır.
 */
import { test, expect, type Page } from '@playwright/test'
import { launchApp, type LaunchedApp } from './helpers'

let launched: LaunchedApp
let page: Page
const shot = async (name: string): Promise<void> => {
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png` })
}
const goto = (hash: string): Promise<void> => page.evaluate((h) => void ((globalThis as any).location.hash = h), hash)

// "Oyuncu" (varsayılan oyuncu adı) siyahla iki kez f7'den mat oluyor, bir kez Kızarmış Ciğer'e düşüyor.
const game = (event: string, moves: string, result: string): string =>
  `[Event "${event}"]\n[White "Rakip"]\n[Black "Oyuncu"]\n[Result "${result}"]\n\n${moves} ${result}\n`
const PGNS = [
  game('Çoban 1', '1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7#', '1-0'),
  game('Çoban 2', '1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7#', '1-0'),
  game('Ciğer', '1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5 d5 5. exd5 Nxd5 6. Nxf7 Kxf7 7. Qf3+ Ke6 8. Nc3', '*')
]

test.describe.configure({ mode: 'serial' })

test.beforeAll(async () => {
  launched = await launchApp()
  page = launched.page
  // metin denetimleri ve önizlemeler Türkçe
  await page.evaluate(async () => (globalThis as any).hamle.settings.set('language', 'tr'))
  await page.reload()
  await page.waitForSelector('.sidebar')
})

test.afterAll(async () => {
  await launched?.close()
})

test('koç yorumu: incelemede f7 zayıflığı', async () => {
  await page.getByTestId('nav-library').click()
  await page.getByTestId('lib-import-paste').click()
  await page.getByTestId('lib-paste-text').fill(PGNS.join('\n'))
  await page.getByTestId('lib-paste-import').click()
  const rows = page.locator('[data-testid^="lib-row-"]')
  await expect(rows).toHaveCount(3)
  // bildirimi kapat (ekran görüntülerinde görünmesin)
  for (const el of await page.getByTestId('toast').all()) await el.click().catch(() => undefined)
  const ids = await rows.evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-testid')!.replace('lib-row-', ''))))
  for (const id of ids) {
    await goto(`#/review/${id}`)
    const screen = page.getByTestId('review-screen')
    await page.getByTestId('review-preset-fast').click()
    await page.getByTestId('review-start').click()
    await expect(screen).toHaveAttribute('data-reviewed', 'yes', { timeout: 90_000 })
  }
  // en son incelenen: Kızarmış Ciğer; ilk Çoban oyununda 3...Af6?? → koç yorumu
  const scholar = Math.min(...ids)
  await goto(`#/review/${scholar}`)
  await expect(page.getByTestId('review-screen')).toHaveAttribute('data-reviewed', 'yes')
  await page.getByTestId('review-move-5').click()
  const note = page.getByTestId('coach-note')
  await expect(note).toBeVisible()
  await expect(note).toHaveAttribute('data-motifs', /weakF7/)
  await expect(note).toContainText('f7')
  await shot('inceleme-koc-yorumu')
})

test('ana sayfa: kişisel antrenman kartı ve 5 dakikalık oturum', async () => {
  await page.getByTestId('nav-home').click()
  const card = page.getByTestId('coach-card')
  await expect(card).toHaveAttribute('data-source', 'games', { timeout: 15_000 })
  await expect(page.getByTestId('coach-diagnosis')).toContainText('f7')
  await shot('ana-sayfa-akilli-koc')
  await page.getByTestId('coach-start').click()
  await expect(page).toHaveURL(/theme=attackingF2F7&session=6/)
  await expect(page.getByTestId('coach-session')).toBeVisible()
  await page.waitForTimeout(800)
  await shot('ozel-antrenman')
})

test('açılış tuzakları grubu', async () => {
  await goto('#/openings')
  await page.waitForTimeout(300)
  await page.getByTestId('op-group-traps').click()
  await expect(page.getByTestId('op-results')).toHaveAttribute('data-count', '7')
  await page.getByTestId('op-group-traps').scrollIntoViewIfNeeded()
  await page.mouse.wheel(0, 250)
  await page.waitForTimeout(300)
  await shot('acilis-tuzaklari')
  await page.getByTestId('course-learn-t-legal').click()
  await expect(page).toHaveURL(/mode=learn/)
  await page.waitForTimeout(800)
  await shot('tuzak-legal-ogren')
})
