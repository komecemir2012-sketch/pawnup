/**
 * Analiz tahtasındaki öneri oku zıplamamalı: düşük derinlikte gösterilmez,
 * gösterildikten sonra her derinlik değişiminde başka hamleye atlamaz.
 */
import { test, expect } from '@playwright/test'
import { launchApp, type LaunchedApp } from './helpers'
import { ARROW_MIN_DEPTH } from '../src/shared/engineArrow'

let launched: LaunchedApp

test.afterAll(async () => {
  await launched?.close()
})

test('öneri oku kararlı: erken gösterilmez, sık değişmez', async () => {
  launched = await launchApp()
  const page = launched.page
  await page.getByTestId('nav-analysis').click()
  const screen = page.getByTestId('analysis-screen')
  await expect(screen).toBeVisible()
  // karmaşık bir orta oyun pozisyonu (en iyi hamle derinlikle değişebilir)
  await page.getByTestId('load-open').click()
  await page.getByTestId('load-text').fill('r1bq1rk1/pp2bppp/2n1pn2/2pp4/3P4/2PBPN2/PP1N1PPP/R1BQ1RK1 w - - 0 8')
  await page.getByTestId('load-fen').click()

  const samples: { arrow: string; depth: number }[] = []
  const end = Date.now() + 12_000
  while (Date.now() < end) {
    const arrow = (await screen.getAttribute('data-arrow')) ?? ''
    const depth = Number((await screen.getAttribute('data-depth')) ?? '0')
    samples.push({ arrow, depth })
    await page.waitForTimeout(100)
  }
  // ok çıktığında derinlik en az eşik kadardı
  const first = samples.find((s) => s.arrow)
  expect(first, 'ok hiç gösterilmedi').toBeTruthy()
  expect(first!.depth).toBeGreaterThanOrEqual(ARROW_MIN_DEPTH)
  // ok en fazla bir-iki kez değişir
  let changes = 0
  for (let i = 1; i < samples.length; i++) if (samples[i].arrow && samples[i - 1].arrow && samples[i].arrow !== samples[i - 1].arrow) changes++
  expect(changes).toBeLessThanOrEqual(2)
  expect(launched.pageErrors).toEqual([])
})
