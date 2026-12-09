/** "Lisanslar / Hakkında" ekranı ve Store sürümü bilgisi. */
import { test, expect } from '@playwright/test'
import { appInfo, launchApp, type LaunchedApp } from './helpers'

let launched: LaunchedApp
test.beforeAll(async () => {
  launched = await launchApp()
})
test.afterAll(async () => {
  await launched?.close()
})

test('Ayarlar → Lisanslar / Hakkında: GPL bildirimi, kaynak adresi, bileşen lisansları', async () => {
  const { page, pageErrors } = launched
  await page.getByTestId('nav-settings').click()
  await page.getByTestId('open-about').click()
  await expect(page.getByTestId('about-screen')).toBeVisible()
  await expect(page.getByTestId('about-source-url')).toContainText('https://')
  await expect(page.getByTestId('about-version')).toContainText((await appInfo(page)).version)

  const pkgs = page.locator('[data-testid=about-packages] > li')
  expect(await pkgs.count()).toBeGreaterThan(20)
  for (const name of ['stockfish', 'chessground', 'chess.js', 'react', 'electron']) {
    await expect(page.getByTestId('about-packages')).toContainText(name)
  }
  await expect(page.getByTestId('about-assets')).toContainText('cburnett')
  await expect(page.getByTestId('about-assets')).toContainText('CC0-1.0')

  // stockfish lisans metni açılabiliyor
  const sf = pkgs.filter({ hasText: 'stockfish' })
  await sf.getByRole('button').click()
  await expect(sf.locator('.license-text')).toContainText('GNU GENERAL PUBLIC LICENSE')

  const info = await appInfo(page)
  expect(info.store).toBe(false)
  expect(info.updates).toBe(false) // test ortamında (HAMLE_FORCE_OFFLINE) güncelleme kapalı
  expect(info.blockedRequests).toEqual([])
  expect(pageErrors).toEqual([])
})
