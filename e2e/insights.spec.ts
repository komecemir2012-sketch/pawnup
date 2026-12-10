/**
 * Aşama 6 uçtan uca: istatistik ekranı (boş ve verili), günlük plan ve hedef,
 * araçlar (koordinat, görüş, hamle tahmini, sözlük, tahta editörü, odak modu).
 */
import { test, expect, type Page } from '@playwright/test'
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

test('istatistik: veri yokken boş durumlar ve varsayılan plan', async () => {
  await page.getByTestId('nav-insights').click()
  const root = page.getByTestId('insights-screen')
  await expect(root).toHaveAttribute('data-ready', '1')
  await expect(root).toHaveAttribute('data-games', '0')
  await expect(root).toHaveAttribute('data-streak', '0')
  await expect(page.getByTestId('chart-empty')).toBeVisible()
  await expect(page.getByTestId('games-empty')).toBeVisible()
  await expect(page.getByTestId('weak-empty')).toBeVisible()
  for (const kind of ['daily', 'puzzles', 'lesson', 'game']) {
    await expect(page.getByTestId(`plan-${kind}`)).toHaveAttribute('data-done', '0')
  }
  await expect(page.getByTestId('ach-first-game')).toHaveAttribute('data-earned', '0')
  await expect(root).toHaveAttribute('data-badges', '0')
})

test('istatistik: oyun, puan, bulmaca ve ders verisiyle dolar', async () => {
  await page.evaluate(async () => {
    const h = (globalThis as any).hamle
    const base = {
      mode: 'bot', rated: true, white: 'Oyuncu', black: 'Bot', userColor: 'w', botId: 'b1', botElo: 900,
      timeControl: '5+0', startFen: null, termination: 'checkmate', plies: 40, eco: 'C50', opening: 'İtalyan Açılışı'
    }
    const a = await h.games.save({ ...base, result: '1-0', pgn: '1. e4 e5 2. Nf3 Nc6 1-0' })
    const b = await h.games.save({ ...base, result: '1/2-1/2', pgn: '1. e4 e5 2. Nf3 Nf6 1/2-1/2', timeControl: '10+0' })
    await h.games.save({ ...base, result: '1-0', pgn: '1. d4 d5 1-0', userColor: 'b', white: 'Bot', black: 'Oyuncu', eco: null, opening: null })
    await h.ratings.save('game', { rating: 840, rd: 300, vol: 0.06 }, 40, a)
    await h.ratings.save('game', { rating: 835, rd: 280, vol: 0.06 }, -5, b)
    // çatal temasında 6 başarısız deneme → zayıf tema
    const seen: string[] = []
    for (let i = 0; i < 6; i++) {
      const p = await h.puzzles.next({ target: 900 + i * 40, theme: 'fork', exclude: seen })
      seen.push(p.id)
      await h.puzzles.attempt({ puzzleId: p.id, mode: 'theme', success: false, timeMs: 1500, hints: 0 })
    }
    await h.store.set('lesson:l1-tahta-ve-degerler', { done: true, best: 100, attempts: 1, at: Date.now() })
    await h.activity.add('lesson', 'l1-tahta-ve-degerler', 100)
  })
  await page.getByTestId('nav-home').click()
  await page.getByTestId('nav-insights').click()
  const root = page.getByTestId('insights-screen')
  await expect(root).toHaveAttribute('data-ready', '1')
  await expect(root).toHaveAttribute('data-games', '3')
  await expect(root).toHaveAttribute('data-streak', '1')
  await expect(page.getByTestId('ins-game-rating')).toHaveText('835')
  await expect(page.getByTestId('week-games')).toHaveText('3')
  await expect(page.getByTestId('color-w')).toHaveAttribute('data-games', '2')
  await expect(page.getByTestId('color-w')).toHaveAttribute('data-score', '75')
  await expect(page.getByTestId('color-b')).toHaveAttribute('data-score', '0')
  await expect(page.getByTestId('rating-chart')).toHaveAttribute('data-points', '2')
  await expect(page.getByTestId('rating-chart')).toHaveAttribute('data-max', '840')
  await expect(page.getByTestId('ins-times').locator('tbody tr')).toHaveCount(2)
  await expect(page.getByTestId('ins-openings')).toContainText('İtalyan Açılışı')
  await expect(page.getByTestId('weak-fork')).toHaveAttribute('data-rate', '0')
  await expect(page.getByTestId('plan-theme')).toBeVisible()
  await expect(page.getByTestId('plan-lesson')).toHaveAttribute('data-done', '1')
  await expect(page.getByTestId('plan-game')).toHaveAttribute('data-done', '1')
  for (const id of ['first-game', 'first-win']) await expect(page.getByTestId(`ach-${id}`)).toHaveAttribute('data-earned', '1')
  await expect(page.getByTestId('ach-games-10')).toHaveAttribute('data-earned', '0')

  // tema modu derecelidir: 6 deneme → bulmaca grafiğinde 6 nokta
  await page.getByTestId('chart-puzzle').click()
  await expect(page.getByTestId('rating-chart')).toHaveAttribute('data-points', '6')

  // zayıf temadan doğrudan çalışmaya
  await page.getByTestId('weak-go-fork').click()
  await expect(page.getByTestId('puzzle-train')).toBeVisible()
})

test('günlük hedef düzenlenir ve kalıcıdır; ana sayfada plan görünür', async () => {
  await page.getByTestId('nav-insights').click()
  const root = page.getByTestId('insights-screen')
  await expect(root).toHaveAttribute('data-ready', '1')
  const before = await root.getAttribute('data-goal')
  await page.getByTestId('goal-edit').click()
  await page.getByTestId('goal-puzzles').fill('6')
  await page.getByTestId('goal-games').fill('0')
  await page.getByTestId('goal-save').click()
  await expect(root).toHaveAttribute('data-goal', '100') // 6 bulmaca denemesi + 1 ders
  expect(before).not.toBe('100')
  await page.reload()
  await page.getByTestId('nav-insights').click()
  await expect(page.getByTestId('insights-screen')).toHaveAttribute('data-goal', '100')

  await page.getByTestId('nav-home').click()
  await expect(page.getByTestId('daily-plan')).toBeVisible()
  await page.getByTestId('plan-go-lesson').click()
  await expect(page.getByTestId('lesson-screen')).toBeVisible()
})

test('araçlar: odak modu menüyü gizler, Esc ile çıkılır', async () => {
  await page.getByTestId('nav-tools').click()
  await expect(page.getByTestId('tools-hub')).toBeVisible()
  for (const id of ['coords', 'vision', 'knight', 'attacked', 'guess', 'glossary', 'editor']) await expect(page.getByTestId(`tool-${id}`)).toBeVisible()
  await page.getByTestId('tool-focus').click()
  await expect(page.locator('.sidebar')).toHaveCount(0)
  await expect(page.getByTestId('focus-exit')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.sidebar')).toHaveCount(1)
  await page.getByTestId('tool-focus').click()
  await page.getByTestId('focus-exit').click()
  await expect(page.locator('.sidebar')).toHaveCount(1)
})

test('koordinat antrenörü: doğru/yanlış sayılır, rekor kaydedilir', async () => {
  await page.getByTestId('tool-coords').click()
  const root = page.getByTestId('coords-screen')
  await expect(root).toHaveAttribute('data-state', 'idle')
  await page.getByTestId('coords-start').click()
  await expect(root).toHaveAttribute('data-state', 'running')
  for (let i = 1; i <= 5; i++) {
    const target = (await root.getAttribute('data-target'))!
    expect(target).toMatch(/^[a-h][1-8]$/)
    await page.getByTestId(`sq-${target}`).click()
    await expect(root).toHaveAttribute('data-score', String(i))
  }
  const target = (await root.getAttribute('data-target'))!
  await page.getByTestId(`sq-${target === 'a1' ? 'h8' : 'a1'}`).click()
  await expect(root).toHaveAttribute('data-mistakes', '1')
  await page.getByTestId('coords-finish').click()
  await expect(root).toHaveAttribute('data-state', 'over')
  await expect(root).toHaveAttribute('data-best', '5')
  await expect(page.getByTestId('coords-result')).toContainText('5')
  // ikinci tur 0 puan: rekor değişmez
  await page.getByTestId('coords-start').click()
  await page.getByTestId('coords-finish').click()
  await expect(root).toHaveAttribute('data-best', '5')
  await page.getByTestId('coords-black').click()
  await expect(page.getByTestId('sq-grid')).toHaveAttribute('data-orientation', 'black')
  await expect(root).toHaveAttribute('data-best', '0')
})

test('görüş: kare rengi (10/10) ve hamleleri kafanda oyna', async () => {
  await goto('#/tools/vision')
  const root = page.getByTestId('vision-screen')
  await expect(root).toHaveAttribute('data-mode', 'color')
  for (let i = 0; i < 10; i++) {
    await expect(root).toHaveAttribute('data-round', String(i))
    const answer = (await root.getAttribute('data-answer'))!
    await page.getByTestId(`vision-${answer}`).click()
    await expect(root).toHaveAttribute('data-state', 'answered')
    await page.getByTestId('vision-next').click()
  }
  await expect(root).toHaveAttribute('data-state', 'done')
  await expect(page.getByTestId('vision-result')).toContainText('10/10')

  await page.getByTestId('vision-follow').click()
  await page.getByTestId('vision-plies-2').click()
  await expect(root).toHaveAttribute('data-mode', 'follow')
  for (let i = 0; i < 5; i++) {
    await expect(root).toHaveAttribute('data-round', String(i))
    await expect(page.getByTestId('vision-moves')).not.toBeEmpty()
    const answer = (await root.getAttribute('data-answer'))!
    expect(answer).toMatch(/^[a-h][1-8]$/)
    // ilk soruda bilerek yanlış kare
    await page.getByTestId(`sq-${i === 0 ? (answer === 'a1' ? 'h8' : 'a1') : answer}`).click()
    await expect(root).toHaveAttribute('data-state', 'answered')
    await expect(page.getByTestId('vision-status')).toHaveClass(i === 0 ? /bad/ : /ok/)
    await page.getByTestId('vision-next').click()
  }
  await expect(page.getByTestId('vision-result')).toContainText('4/5')
})

test('at kaç hamlede gider: doğru/yanlış, yol gösterilir, tahtasız mod', async () => {
  await goto('#/tools/knight')
  const root = page.getByTestId('knight-screen')
  for (let i = 0; i < 10; i++) {
    await expect(root).toHaveAttribute('data-round', String(i))
    const answer = Number(await root.getAttribute('data-answer'))
    expect(answer).toBeGreaterThanOrEqual(1)
    // ilk soruda bilerek yanlış
    const pick = i === 0 ? (answer === 1 ? 2 : 1) : answer
    await page.getByTestId(`knight-${pick}`).click()
    await expect(root).toHaveAttribute('data-state', 'answered')
    await expect(page.getByTestId('knight-status')).toHaveClass(i === 0 ? /bad/ : /ok/)
    await expect(page.getByTestId('knight-status')).toContainText('→')
    await page.getByTestId('knight-next').click()
  }
  await expect(root).toHaveAttribute('data-state', 'done')
  await expect(page.getByTestId('knight-result')).toContainText('9/10')
  await page.getByTestId('knight-blind').click()
  await expect(root).toHaveAttribute('data-state', 'ask')
  await expect(page.locator('.blind-board')).toHaveCount(1)
  await expect(page.locator('[data-testid="sq-grid"] .pc')).toHaveCount(0)
})

test('hangi taşlar saldırı altında: işaretle, kontrol et, açıklama', async () => {
  await goto('#/tools/attacked')
  const root = page.getByTestId('attacked-screen')
  for (let i = 0; i < 10; i++) {
    await expect(root).toHaveAttribute('data-round', String(i))
    const answer = (await root.getAttribute('data-answer'))!.split(',').filter(Boolean)
    if (i === 0 && answer.length) {
      // ilk soruda birini eksik bırak
      for (const sq of answer.slice(1)) await page.getByTestId(`sq-${sq}`).click()
    } else for (const sq of answer) await page.getByTestId(`sq-${sq}`).click()
    await page.getByTestId('attacked-check').click()
    await expect(root).toHaveAttribute('data-state', 'answered')
    await expect(page.getByTestId('attacked-status')).toHaveClass(i === 0 && answer.length ? /bad/ : /ok/)
    if (answer.length) await expect(page.getByTestId('attacked-why')).toContainText(answer[0])
    await page.getByTestId('attacked-next').click()
  }
  await expect(root).toHaveAttribute('data-state', 'done')
  await expect(page.getByTestId('attacked-result')).toContainText(/(9|10)\/10/)
})

test('hamleyi tahmin et: tam isabet, motorla değerlendirilen farklı hamle, sonuç ve rekor', async () => {
  await goto('#/tools/guess')
  await expect(page.locator('[data-testid^="guess-"].card')).toHaveCount(8)
  await page.getByTestId('guess-legal').click()
  const root = page.getByTestId('guess-screen')
  await expect(root).toHaveAttribute('data-state', 'guess')
  await expect(root).toHaveAttribute('data-ply', '6')
  await expect(root).toHaveAttribute('data-expected', 'b1c3')
  await expect(page.getByTestId('guess-note')).toContainText('açmaz') // başlangıç pozisyonunun notu
  await playUci(page, 'a2a3') // ustanın hamlesi değil: motor değerlendirir
  await expect(root).toHaveAttribute('data-state', 'shown', { timeout: 20_000 })
  await expect(page.getByTestId('guess-status')).toHaveAttribute('data-kind', /good|miss/)
  await expect(page.getByTestId('guess-status')).toContainText('Ac3')
  await page.getByTestId('guess-continue').click()
  for (const expected of ['f3e5', 'c4f7', 'c3d5']) {
    await expect(root).toHaveAttribute('data-expected', expected)
    await playUci(page, expected)
    await expect(root).not.toHaveAttribute('data-expected', expected)
    // bu oyunda ustanın her hamlesinin notu var: okumak için durur, Devam ile sürer
    await expect(root).toHaveAttribute('data-state', 'shown')
    await expect(page.getByTestId('guess-note')).toBeVisible()
    await page.getByTestId('guess-continue').click()
  }
  await expect(page.getByTestId('guess-note')).toContainText('Mat')
  await expect(root).toHaveAttribute('data-state', 'over')
  await expect(root).toHaveAttribute('data-pct', /^(75|83)$/)
  await expect(page.getByTestId('guess-result')).toContainText('3 tam isabet')
  await page.getByTestId('guess-other').click()
  await expect(page.getByTestId('guess-legal')).toContainText(/En iyi: %(75|83)/)
})

test('sözlük: Türkçe ve İngilizce arama', async () => {
  await goto('#/tools/glossary')
  const root = page.getByTestId('glossary-screen')
  await expect(page.getByTestId('gloss-item')).toHaveCount(Number(await root.getAttribute('data-count')))
  expect(Number(await root.getAttribute('data-count'))).toBeGreaterThanOrEqual(50)
  await page.getByTestId('gloss-search').fill('fork')
  await expect(page.getByTestId('gloss-item')).toHaveCount(2)
  await expect(page.getByTestId('gloss-item').first()).toContainText('Çatal')
  await page.getByTestId('gloss-search').fill('zzzz')
  await expect(page.getByTestId('gloss-empty')).toBeVisible()
})

test('tahta editörü: taş koy/sil, geçersiz pozisyon uyarısı, FEN yükle, analiz ve botla oyna', async () => {
  await goto('#/tools/editor')
  const root = page.getByTestId('editor-screen')
  await expect(root).toHaveAttribute('data-fen', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1')
  await expect(root).toHaveAttribute('data-problem', '')
  await page.getByTestId('ed-clear').click()
  await expect(root).toHaveAttribute('data-fen', '4k3/8/8/8/8/8/8/4K3 w - - 0 1')
  await expect(root).toHaveAttribute('data-problem', 'over')
  await page.getByTestId('pal-Q').click()
  await page.getByTestId('sq-d1').click()
  await expect(root).toHaveAttribute('data-fen', '4k3/8/8/8/8/8/8/3QK3 w - - 0 1')
  await expect(root).toHaveAttribute('data-problem', '')
  await page.getByTestId('pal-k').click()
  await page.getByTestId('sq-a8').click()
  await expect(root).toHaveAttribute('data-problem', 'kings')
  await expect(page.getByTestId('ed-analyse')).toBeDisabled()
  await page.getByTestId('sq-a8').click() // aynı taş tekrar: silinir
  await expect(root).toHaveAttribute('data-problem', '')
  await page.getByTestId('ed-turn-b').click()
  await expect(root).toHaveAttribute('data-fen', '4k3/8/8/8/8/8/8/3QK3 b - - 0 1')
  await page.getByTestId('ed-fen-input').fill('saçma')
  await page.getByTestId('ed-fen-load').click()
  await expect(root).toHaveAttribute('data-fen', '4k3/8/8/8/8/8/8/3QK3 b - - 0 1')

  const fen = '6k1/5ppp/8/8/8/8/8/R3K3 w Q - 0 1'
  await page.getByTestId('ed-fen-input').fill(fen)
  await page.getByTestId('ed-fen-load').click()
  await expect(root).toHaveAttribute('data-fen', fen)
  await page.getByTestId('ed-analyse').click()
  await expect(page.getByTestId('analysis-screen')).toHaveAttribute('data-fen', fen)

  await goto('#/tools/editor')
  await page.getByTestId('ed-fen-input').fill(fen)
  await page.getByTestId('ed-fen-load').click()
  await page.getByTestId('ed-play').click()
  await expect(page.getByTestId('fen-input')).toHaveValue(fen)
  expect(launched.pageErrors).toEqual([])
})
