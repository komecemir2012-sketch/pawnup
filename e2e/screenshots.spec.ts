/**
 * Geliştirme aracı: ekran görüntüsü alır. Yalnızca SHOTS verilince çalışır.
 *   SHOT_DIR=<klasör> SHOTS="ad=#/yol;ad2=#/yol2" npx playwright test e2e/screenshots.spec.ts
 */
import { test } from '@playwright/test'
import { launchApp } from './helpers'

test('ekran görüntüleri', async () => {
  test.skip(!process.env.SHOTS || !process.env.SHOT_DIR, 'SHOTS/SHOT_DIR verilmedi')
  const l = await launchApp()
  const page = l.page
  for (const [name, hash] of process.env.SHOTS!.split(';').map((s) => s.split('='))) {
    await page.evaluate((x) => void ((globalThis as any).location.hash = x), hash)
    await page.waitForTimeout(900)
    await page.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png` })
  }
  await l.close()
})
