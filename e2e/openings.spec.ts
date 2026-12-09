/**
 * Aşama 4 uçtan uca: hazır paket → ezber → tekrar (SM-2) → quiz → ECO gezgini → açılıştan botla oyna
 * → repertuvar düzenleme / PGN birleştirme → hata raporu.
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

/** Bir satırı sonuna kadar doğru oynar (rakip hamleleri otomatik). */
async function playLine(root: Locator): Promise<void> {
  for (let i = 0; i < 40; i++) {
    await expect(root).toHaveAttribute('data-state', /user|done/)
    if ((await root.getAttribute('data-state')) === 'done') return
    const ply = (await root.getAttribute('data-ply'))!
    const expected = (await root.getAttribute('data-expected'))!
    await playUci(page, expected)
    await expect(root).not.toHaveAttribute('data-ply', ply)
  }
  throw new Error('satır bitmedi')
}

test('hazır paket repertuvara eklenir', async () => {
  await page.getByTestId('nav-openings').click()
  await expect(page.getByTestId('openings-hub')).toBeVisible()
  await expect(page.getByTestId('op-empty')).toBeVisible()
  await page.getByTestId('pack-add-w-e4-italian').click()
  const rep = page.getByTestId('rep-screen')
  await expect(rep).toHaveAttribute('data-lines', '11')
  await expect(page.getByTestId('rep-name')).toContainText('İtalyan')
  // ağaçta gezinme
  await page.getByTestId('rep-next').click()
  await page.getByTestId('rep-next').click()
  await expect(rep).toHaveAttribute('data-fen', /^rnbqkbnr\/pppp1ppp\/8\/4p3\/4P3/)
})

test('ezber: oklarla iki satır oynanır', async () => {
  await page.getByTestId('rep-learn').click()
  const root = page.getByTestId('rep-train')
  await expect(root).toHaveAttribute('data-mode', 'learn')
  await playLine(root)
  await expect(page.getByTestId('train-status')).toContainText('Hatasız')
  await page.getByTestId('train-next').click()
  await expect(root).toHaveAttribute('data-line', '1')
  await playLine(root)
  await page.getByTestId('train-back').click()
  await expect(page.getByTestId('rep-screen')).toBeVisible()
})

test('tekrar: yanlış hamle sayılır, satır sonunda kart planlanır', async () => {
  await page.getByTestId('rep-review').click()
  const root = page.getByTestId('rep-train')
  await expect(root).toHaveAttribute('data-mode', 'review')
  await expect(root).toHaveAttribute('data-state', 'user')
  // 1.e4 yerine 1.a3 → yanlış
  await playUci(page, 'a2a3')
  await expect(page.getByTestId('train-status')).toContainText('repertuvarında yok')
  await expect(root).toHaveAttribute('data-ply', '0')
  await playLine(root)
  await expect(page.getByTestId('train-status')).toContainText('1 hata')
  const cards = await page.evaluate(async () => {
    const reps = await (globalThis as any).hamle.repertoires.list()
    return (globalThis as any).hamle.srs.cards(`rep:${reps[0].id}`)
  })
  expect(cards.length).toBeGreaterThanOrEqual(2)
  expect(cards.every((c: { dueAt: number }) => c.dueAt > Date.now())).toBe(true)
  await page.getByTestId('train-back').click()
})

test('quiz: 10 soru, hepsi doğru', async () => {
  await page.getByTestId('rep-quiz').click()
  const root = page.getByTestId('rep-quiz-screen')
  for (let i = 0; i < 10; i++) {
    await expect(root).toHaveAttribute('data-index', String(i))
    await expect(root).toHaveAttribute('data-state', 'ask')
    const answers = (await root.getAttribute('data-answers'))!.split(',')
    await playUci(page, answers[0])
    await expect(root).toHaveAttribute('data-state', 'right')
    await page.getByTestId('quiz-next').click()
  }
  await expect(page.getByTestId('quiz-score')).toContainText('10')
  await page.getByTestId('train-back').click()
})

test('repertuvar düzenleme: hamle ekleme, PGN birleştirme, yeniden adlandırma', async () => {
  const rep = page.getByTestId('rep-screen')
  await expect(rep).toHaveAttribute('data-lines', '11')
  // düzenleme kapalıyken repertuvarda olmayan hamle eklenmez
  await playUci(page, 'a2a3')
  await expect(rep).toHaveAttribute('data-lines', '11')
  await page.getByTestId('rep-edit').click()
  await playUci(page, 'd2d4')
  await expect(rep).toHaveAttribute('data-lines', '12')
  await page.getByTestId('rep-comment-input').fill('Vezir piyonu denemesi')
  await page.getByTestId('rep-comment-input').blur()
  await page.getByTestId('rep-delete-move').click()
  await expect(rep).toHaveAttribute('data-lines', '11')

  await page.getByTestId('rep-import').click()
  await page.getByTestId('rep-import-text').fill('1. e4 g6 2. d4 Bg7 3. Nc3 d6 (3... c6 4. Nf3) 4. Nf3 *')
  await page.getByTestId('rep-import-ok').click()
  await expect(rep).toHaveAttribute('data-lines', '13')

  await page.getByTestId('rep-rename').click()
  await page.getByTestId('rep-rename-input').fill('Benim e4 repertuvarım')
  await page.getByTestId('rep-rename-ok').click()
  await expect(page.getByTestId('rep-name')).toContainText('Benim e4 repertuvarım')
  // kalıcı mı?
  await page.getByTestId('rep-back').click()
  await expect(page.getByTestId('openings-hub')).toContainText('Benim e4 repertuvarım')
  await expect(page.getByTestId('openings-hub')).toContainText('13 satır')
})

test('ECO gezgini: gezinme, arama ve açılıştan botla oynama', async () => {
  await page.getByTestId('op-explorer').click()
  const ex = page.getByTestId('explorer-screen')
  await page.getByTestId('explorer-move-e2e4').click()
  await page.getByTestId('explorer-move-c7c5').click()
  await expect(page.getByTestId('explorer-name')).toContainText('B20')
  await expect(page.getByTestId('explorer-name')).toContainText('Sicilya')
  await page.getByTestId('explorer-prev').click()
  await expect(ex).toHaveAttribute('data-ply', '1')

  await page.getByTestId('explorer-search').fill('C50')
  await page.getByTestId('explorer-results').locator('button').first().click()
  await expect(page.getByTestId('explorer-name')).toContainText('C50')
  await expect(page.getByTestId('explorer-line')).toContainText('3. Fc4')
  const ply = Number(await ex.getAttribute('data-ply'))

  await page.getByTestId('explorer-play-w').click()
  await expect(page.getByTestId('opening-start')).toContainText('C50')
  await page.getByTestId('start-game').click()
  await expect(page.getByTestId('move-list')).toBeVisible()
  await expect
    .poll(() => page.locator('[data-testid=move-list] .move:not(.empty)').count(), { timeout: 30_000 })
    .toBeGreaterThanOrEqual(ply)
  await page.getByTestId('resign').click()
  await page.getByTestId('confirm-yes').click()
  await expect(page.getByTestId('game-over')).toBeVisible()
  await page.getByTestId('game-over-new').click()
})

test('hata raporu: repertuvardan çıkılan hamle bulunur', async () => {
  const added = await page.evaluate(async () => {
    const pgn = '[White "Oyuncu"]\n[Black "Rakip"]\n[Result "0-1"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 0-1'
    const res = await (globalThis as any).hamle.games.importMany([
      {
        mode: 'import', rated: false, white: 'Oyuncu', black: 'Rakip', userColor: null, botId: null, botElo: null,
        timeControl: '-', startFen: null, result: '0-1', termination: 'import', plies: 8, pgn, eco: 'C60', opening: 'Ruy Lopez'
      }
    ])
    return res.ids[0] as number
  })
  await page.getByTestId('nav-openings').click()
  await page.getByTestId('op-report').click()
  await expect(page.getByTestId('op-report-screen')).toBeVisible()
  await expect(page.getByTestId('report-mine')).toHaveText('1')
  const row = page.getByTestId(`dev-${added}`)
  await expect(row).toContainText('3. hamlede Bb5 oynadın')
  await expect(row).toContainText('Bc4')
  await expect(page.getByTestId('report-openings')).toContainText('İspanyol Açılışı')
  await page.getByTestId(`dev-open-${added}`).click()
  // repertuvarda 2...Ac6 sonrası pozisyon açılır
  await expect(page.getByTestId('rep-screen')).toHaveAttribute('data-fen', /^r1bqkbnr\/pppp1ppp\/2n5\/4p3\/4P3\/5N2/)

  // silme
  await page.getByTestId('rep-delete').click()
  await page.getByTestId('confirm-yes').click()
  await expect(page.getByTestId('op-empty')).toBeVisible()
  expect(launched.pageErrors).toEqual([])
})

test('açılış kütüphanesi: arama, süzgeç ve "Öğren" doğrudan ezbere götürür', async () => {
  await expect(page.getByTestId('course-library')).toBeVisible()
  const cards = page.locator('[data-testid^="course-c-"]')
  expect(await cards.count()).toBeGreaterThanOrEqual(70)

  // arama: Türkçe ad, ECO kodu, hamle dizisi
  const search = page.getByTestId('op-search')
  await search.fill('najdorf')
  await expect(page.getByTestId('course-c-najdorf')).toBeVisible()
  await expect(page.getByTestId('course-c-italian')).toHaveCount(0)
  await search.fill('C42')
  await expect(page.getByTestId('course-c-petrov')).toBeVisible()
  await search.fill('1.e4 c6')
  await expect(page.getByTestId('course-c-caro-kann')).toBeVisible()
  await search.fill('böyle bir açılış yok')
  await expect(page.getByTestId('op-no-results')).toBeVisible()

  // renk + grup süzgeci
  await search.fill('')
  await page.getByTestId('op-color-b').click()
  await page.getByTestId('op-group-sicilian').click()
  const n = Number(await page.getByTestId('op-results').getAttribute('data-count'))
  expect(n).toBeGreaterThanOrEqual(5)
  await expect(page.getByTestId('course-c-alapin')).toHaveCount(0)
  await expect(page.getByTestId('course-c-dragon')).toBeVisible()
  await page.getByTestId('op-group-all').click()
  await page.getByTestId('op-color-all').click()

  // Öğren: repertuvar oluşturulur ve ezber modu açılır
  await search.fill('iskandinav savunması')
  await page.getByTestId('course-learn-c-scandinavian').click()
  const root = page.getByTestId('rep-train')
  await expect(root).toHaveAttribute('data-mode', 'learn')
  await expect(page.getByTestId('train-intro')).toContainText('1...d5')
  await playLine(root)
  await page.getByTestId('train-back').click()
  await expect(page.getByTestId('rep-name')).toContainText('İskandinav')

  // ikinci kez "Öğren" aynı repertuvarı kullanır (yeni kopya yok)
  await page.getByTestId('nav-openings').click()
  await expect(page.getByTestId('course-open-c-scandinavian')).toBeVisible()
  await expect(page.locator('[data-testid^="rep-"].rep-card')).toHaveCount(1)
  await page.getByTestId('course-learn-c-scandinavian').click()
  await expect(page.getByTestId('rep-train')).toHaveAttribute('data-mode', 'learn')
  await page.getByTestId('nav-openings').click()
  await expect(page.locator('[data-testid^="rep-"].rep-card')).toHaveCount(1)
  expect(launched.pageErrors).toEqual([])
})
