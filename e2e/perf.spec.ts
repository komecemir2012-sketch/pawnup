/**
 * Performans bütçeleri (Aşama 7). Sayılar bilerek bol tutulur: amaç gerilemeyi yakalamak,
 * makineler arası farkta testin kırılmaması. Ölçümler konsola da yazılır.
 */
import { test, expect } from '@playwright/test'
import { launchApp } from './helpers'

test('açılış ve ekran geçişleri bütçe içinde', async () => {
  const t0 = Date.now()
  const launched = await launchApp()
  const { page } = launched
  try {
    await page.getByTestId('nav-home').waitFor()
    const coldStartMs = Date.now() - t0

    // renderer içi: gezinme başlangıcından arayüzün hazır olmasına
    const nav = await page.evaluate(() => {
      const [e] = (performance as any).getEntriesByType('navigation') as { domContentLoadedEventEnd: number; loadEventEnd: number }[]
      return { domContentLoaded: Math.round(e.domContentLoadedEventEnd), load: Math.round(e.loadEventEnd) }
    })

    const routes: [string, string][] = [
      ['nav-play', 'board'],
      ['nav-puzzles', 'puzzle-rating'],
      ['nav-lessons', 'lessons-hub'],
      ['nav-openings', 'openings-hub'],
      ['nav-endgames', 'endgames-hub'],
      ['nav-analysis', 'analysis-screen'],
      ['nav-library', 'library-screen'],
      ['nav-insights', 'insights-screen'],
      ['nav-tools', 'tools-hub'],
      ['nav-settings', 'settings-screen']
    ]
    const times: Record<string, number> = {}
    for (const [navId, readyId] of routes) {
      const start = Date.now()
      await page.getByTestId(navId).click()
      await page.getByTestId(readyId).first().waitFor()
      times[navId] = Date.now() - start
    }
    const slowest = Math.max(...Object.values(times))
    const heapMb = await page.evaluate(() => Math.round(((performance as any).memory?.usedJSHeapSize ?? 0) / 1048576))
    console.log(`[perf] soğuk açılış ${coldStartMs} ms · DOM ${nav.domContentLoaded} ms · en yavaş geçiş ${slowest} ms · JS yığını ${heapMb} MB`)
    console.log(`[perf] geçişler ${JSON.stringify(times)}`)

    expect(coldStartMs).toBeLessThan(15_000)
    expect(nav.domContentLoaded).toBeLessThan(4_000)
    expect(slowest).toBeLessThan(2_500)
    expect(launched.pageErrors).toEqual([])
  } finally {
    await launched.close()
  }
})
