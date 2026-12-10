/**
 * Aşama 5 uçtan uca: dersler (rehberli yol, kütüphane, adımlar, sınav, rozet)
 * ve oyun sonu alıştırmaları (Stockfish'e karşı kazan / berabere tut).
 */
import { test, expect, type Locator, type Page } from '@playwright/test'
import { launchApp, playUci, type LaunchedApp } from './helpers'

let launched: LaunchedApp
let page: Page

test.describe.configure({ mode: 'serial' })

test.beforeAll(async () => {
  launched = await launchApp()
  page = launched.page
})

test.afterAll(async () => {
  await launched?.close()
})

const goto = (hash: string): Promise<void> => page.evaluate((h) => void ((globalThis as any).location.hash = h), hash)

async function stepKey(root: Locator): Promise<string> {
  if (await page.getByTestId('lesson-result').count()) return 'result'
  return `${await root.getAttribute('data-phase')}:${await root.getAttribute('data-index')}`
}

/** Geçerli adımı çözer (ya da `wrong` ise seçenekli soruyu bilerek yanlış cevaplar) ve sonrakine geçer. */
async function doStep(root: Locator, wrong = false): Promise<void> {
  const type = await root.getAttribute('data-type')
  if (type === 'choice') {
    const answer = Number(await root.getAttribute('data-answer'))
    await page.getByTestId(`opt-${wrong ? (answer === 0 ? 1 : 0) : answer}`).click()
  } else if (type === 'play' || type === 'mate') {
    for (let i = 0; i < 6; i++) {
      await expect(root).toHaveAttribute('data-state', /todo|solved/)
      if ((await root.getAttribute('data-state')) === 'solved') break
      const expected = (await root.getAttribute('data-expected'))!
      expect(expected).toMatch(/^[a-h][1-8][a-h][1-8][qrbn]?$/)
      await playUci(page, expected)
      await expect(root).not.toHaveAttribute('data-expected', expected)
    }
  }
  await expect(root).toHaveAttribute('data-state', /info|solved|failed/)
  const before = await stepKey(root)
  await page.getByTestId('lesson-next').click()
  await expect.poll(() => stepKey(root)).not.toBe(before)
}

/** Sınavı (ya da dersin kalanını) sonuna kadar oynar. */
async function finish(root: Locator, wrong = false): Promise<void> {
  for (let i = 0; i < 40; i++) {
    if ((await stepKey(root)) === 'result') return
    await doStep(root, wrong)
  }
  throw new Error('ders bitmedi')
}

test('dersler: rehberli yol, rozetler, kütüphane ve arama', async () => {
  await page.getByTestId('nav-lessons').click()
  const hub = page.getByTestId('lessons-hub')
  await expect(hub).toHaveAttribute('data-ready', '1')
  await expect(hub).toHaveAttribute('data-total', '20')
  await expect(hub).toHaveAttribute('data-done', '0')
  for (const lv of [1, 2, 3, 4]) {
    await expect(page.getByTestId(`level-${lv}`)).toHaveAttribute('data-complete', '0')
    await expect(page.getByTestId(`badge-${lv}`)).toHaveAttribute('data-earned', '0')
  }
  await expect(page.locator('[data-testid^="lesson-l"]')).toHaveCount(20)

  await page.getByTestId('les-view-library').click()
  await page.getByTestId('les-search').fill('çatal')
  await expect(page.getByTestId('lesson-l2-catal')).toBeVisible()
  await expect(page.getByTestId('les-list')).not.toHaveAttribute('data-count', '20')
  await page.getByTestId('les-search').fill('')
  await page.getByTestId('les-level-4').click()
  await expect(page.getByTestId('les-list')).toHaveAttribute('data-count', '5')
  await page.getByTestId('les-search').fill('zzzz')
  await expect(page.getByTestId('les-no-results')).toBeVisible()
  await page.getByTestId('les-view-path').click()
})

test('ilk ders baştan sona: anlatım, alıştırmalar, sınav %100, kayıt kalıcı', async () => {
  await page.getByTestId('les-continue').click()
  const root = page.getByTestId('lesson-screen')
  await expect(root).toHaveAttribute('data-phase', 'steps')
  await expect(root).toHaveAttribute('data-index', '0')
  await expect(root).toHaveAttribute('data-type', 'info')
  await expect(page.getByTestId('lesson-text')).not.toBeEmpty()
  await finish(root)
  const result = page.getByTestId('lesson-result')
  await expect(result).toHaveAttribute('data-score', '100')
  await expect(result).toHaveAttribute('data-passed', '1')
  await page.getByTestId('res-back').click()
  const hub = page.getByTestId('lessons-hub')
  await expect(hub).toHaveAttribute('data-done', '1')
  await expect(page.getByTestId('lesson-l1-tahta-ve-degerler')).toHaveAttribute('data-done', '1')
  await expect(page.getByTestId('level-1')).toHaveAttribute('data-done', '1')
  // yeniden yüklemede de duruyor (veritabanına yazıldı)
  await page.reload()
  await expect(page.getByTestId('lessons-hub')).toHaveAttribute('data-done', '1')
})

test('ipucu, çözümü göster ve yanlış hamle (2 hamlede mat)', async () => {
  await goto('#/lessons/l4-hesaplama')
  const root = page.getByTestId('lesson-screen')
  await doStep(root) // anlatım
  await expect(root).toHaveAttribute('data-type', 'mate')
  await expect(page.getByTestId('lesson-next')).toBeDisabled()
  await page.getByTestId('lesson-hint').click()
  await expect(page.getByTestId('lesson-hint-text')).toBeVisible()
  await playUci(page, 'g1g2') // yanlış hamle: tahta geri alınır
  await expect(root).toHaveAttribute('data-state', 'wrong')
  await expect(root).toHaveAttribute('data-expected', 'b3g8')
  await page.getByTestId('lesson-solution').click()
  await playUci(page, 'b3g8') // vezir fedası
  await expect(root).toHaveAttribute('data-expected', 'h6f7') // Kxg8'den sonra boğmaca
  await playUci(page, 'h6f7')
  await expect(root).toHaveAttribute('data-state', 'solved')
  await expect(page.getByTestId('lesson-success')).toBeVisible()
})

test('sınavda %70 altı geçmez; tekrar denenince geçer', async () => {
  await goto('#/lessons/l4-plan-yapma')
  const root = page.getByTestId('lesson-screen')
  await expect(root).toHaveAttribute('data-phase', 'steps')
  await page.getByTestId('lesson-skip').click()
  await expect(root).toHaveAttribute('data-phase', 'quiz')
  await finish(root, true)
  const result = page.getByTestId('lesson-result')
  await expect(result).toHaveAttribute('data-score', '0')
  await expect(result).toHaveAttribute('data-passed', '0')
  await expect(result).toHaveAttribute('data-done', '0')
  await expect(page.getByTestId('res-next')).toHaveCount(0)
  await page.getByTestId('res-retry').click()
  await expect(root).toHaveAttribute('data-phase', 'quiz')
  await finish(root)
  await expect(result).toHaveAttribute('data-passed', '1')
  await expect(result).toHaveAttribute('data-done', '1')
  // Ders → bulmaca köprüsü: konunun bulmacalarına 10'luk oturum
  await expect(page.getByTestId('lesson-bridge')).toBeVisible()
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/ders-sonu-bulmaca.png` })
  await page.getByTestId('res-puzzles').click()
  await expect(page).toHaveURL(/#\/puzzles\/train\?theme=quietMove&session=10&lesson=l4-plan-yapma/)
  await expect(page.getByTestId('coach-session')).toBeVisible()
})

test('seviyenin son dersi bitince rozet kazanılır', async () => {
  await page.evaluate(async () => {
    const done = { done: true, best: 100, attempts: 1, at: Date.now() }
    for (const id of ['l1-taslar-nasil-oynar', 'l1-sah-mat-pat', 'l1-ozel-hamleler']) {
      await (globalThis as any).hamle.store.set(`lesson:${id}`, done)
    }
  })
  await goto('#/lessons/l1-ilk-matlar')
  const root = page.getByTestId('lesson-screen')
  await page.getByTestId('lesson-skip').click()
  await finish(root)
  await expect(page.getByTestId('lesson-result')).toHaveAttribute('data-passed', '1')
  await expect(page.getByTestId('lesson-badge-won')).toBeVisible()
  await page.getByTestId('res-back').click()
  await expect(page.getByTestId('badge-1')).toHaveAttribute('data-earned', '1')
  await expect(page.getByTestId('level-1')).toHaveAttribute('data-complete', '1')
  await expect(page.getByTestId('badge-2')).toHaveAttribute('data-earned', '0')
})

/** Alıştırmayı motorun ipuçlarını oynayarak bitirir. */
async function playWithHints(root: Locator, maxMoves: number): Promise<void> {
  for (let i = 0; i < maxMoves; i++) {
    await expect(root).toHaveAttribute('data-state', /user|success|fail/, { timeout: 20_000 })
    if ((await root.getAttribute('data-state')) !== 'user') return
    const moves = (await root.getAttribute('data-moves'))!
    await page.getByTestId('eg-hint').click()
    await expect(root).toHaveAttribute('data-hint', /^[a-h][1-8][a-h][1-8][qrbn]?$/, { timeout: 20_000 })
    await playUci(page, (await root.getAttribute('data-hint'))!)
    await expect(root).not.toHaveAttribute('data-moves', moves)
  }
  throw new Error('alıştırma bitmedi')
}

test('oyun sonu: iki kale ile Stockfish’e karşı mat', async () => {
  await page.getByTestId('nav-endgames').click()
  const hub = page.getByTestId('endgames-hub')
  await expect(hub).toHaveAttribute('data-ready', '1')
  await expect(hub).toHaveAttribute('data-total', '10')
  await expect(hub).toHaveAttribute('data-solved', '0')
  await page.getByTestId('eg-eg-iki-kale').click()
  const root = page.getByTestId('endgame-screen')
  await expect(root).toHaveAttribute('data-state', 'user')
  await expect(page.getByTestId('eg-goal')).toHaveText('Kazan')
  await playWithHints(root, 30)
  await expect(root).toHaveAttribute('data-state', 'success')
  await expect(root).toHaveAttribute('data-reason', 'mate')
  await expect(page.getByTestId('eg-best')).toBeVisible()
  await page.getByTestId('eg-back').click()
  await expect(page.getByTestId('endgames-hub')).toHaveAttribute('data-solved', '1')
  await expect(page.getByTestId('eg-eg-iki-kale')).toHaveAttribute('data-done', '1')
})

test('oyun sonu: veziri vermek beraberlik → başarısız, tekrar dene sıfırlar', async () => {
  await page.getByTestId('eg-eg-vezir').click()
  const root = page.getByTestId('endgame-screen')
  await expect(root).toHaveAttribute('data-state', 'user')
  await playUci(page, 'd1d4') // Vd4+?? Şxd4: yetersiz malzeme
  await expect(root).toHaveAttribute('data-state', 'fail', { timeout: 20_000 })
  await expect(root).toHaveAttribute('data-reason', 'drawn')
  await page.getByTestId('eg-retry').click()
  await expect(root).toHaveAttribute('data-state', 'user')
  await expect(root).toHaveAttribute('data-moves', '0')
  await expect(root).toHaveAttribute('data-fen', /^8\/8\/8\/4k3\/8\/8\/8\/3QK3 w/)
})

test('oyun sonu: siyahla savunma (motor ilk hamleyi yapar) ve berabere tutma', async () => {
  await goto('#/endgames/eg-philidor')
  const root = page.getByTestId('endgame-screen')
  await expect(page.getByTestId('eg-goal')).toHaveText('Berabere tut')
  await expect(page.locator('.cg-wrap.orientation-black')).toHaveCount(1)
  await expect(root).toHaveAttribute('data-state', 'user', { timeout: 20_000 })
  await expect(root).not.toHaveAttribute('data-fen', /^4k3\/R7\/1r6\/3KP3\/8\/8\/8\/8 w/)

  await goto('#/endgames/eg-piyon-berabere')
  await expect(root).toHaveAttribute('data-fen', /^4k3\/8\/8\/4K3\/4P3\/8\/8\/8 b/)
  await playWithHints(root, 40)
  await expect(root).toHaveAttribute('data-state', 'success')
  await expect(root).toHaveAttribute('data-reason', /draw|held/)
  expect(launched.pageErrors).toEqual([])
})
