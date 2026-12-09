/**
 * Bulmaca bölümü uçtan uca (çevrimdışı): gerçek puzzles.db ile
 * dereceli çözüm + puan, yanlış → tekrar kutusu → SM-2, tema filtresi,
 * Puzzle Rush (skor ve 3 hata), Survival ve günlük bulmaca.
 */
import { test, expect, type Locator, type Page } from '@playwright/test'
import { Chess } from 'chess.js'
import { appInfo, isWeb, launchApp, playUci, type LaunchedApp } from './helpers'

interface Puzzle {
  id: string
  fen: string
  moves: string[]
  themes: string[]
}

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

async function openMode(card: string): Promise<void> {
  await page.getByTestId('nav-puzzles').click()
  await page.getByTestId(card).click()
}

/** Ekrandaki bulmacanın kullanıcı sırası gelene kadar bekler ve kaydını API'den okur. */
async function currentPuzzle(root: Locator, notId?: string): Promise<Puzzle> {
  await expect(root).toHaveAttribute('data-phase', 'play', { timeout: 20_000 })
  if (notId) await expect(root).not.toHaveAttribute('data-puzzle-id', notId)
  const id = await root.getAttribute('data-puzzle-id')
  const p = await page.evaluate((pid) => (globalThis as any).hamle.puzzles.get(pid), id)
  expect(p, `bulmaca ${id}`).toBeTruthy()
  return p as Puzzle
}

/** Çözümün kullanıcı hamlelerini sırayla oynar (rakip cevapları uygulama oynar). */
async function solve(root: Locator, p: Puzzle): Promise<void> {
  const solution = p.moves.slice(1)
  for (let i = 0; i < solution.length; i += 2) {
    // önceki hamleye rakibin cevabı oynanmış ve sıra kullanıcıda olmalı
    await expect(root).toHaveAttribute('data-step', String(i))
    await expect(root).toHaveAttribute('data-phase', 'play')
    await playUci(page, solution[i])
  }
  await expect(root).toHaveAttribute('data-phase', 'done')
}

/** Beklenen hamle olmayan, mat etmeyen ve terfi içermeyen yasal bir hamle. */
function wrongMove(p: Puzzle): string {
  const chess = new Chess(p.fen)
  const s = p.moves[0]
  chess.move({ from: s.slice(0, 2), to: s.slice(2, 4), promotion: s[4] })
  for (const m of chess.moves({ verbose: true })) {
    const uci = m.from + m.to
    if (uci === p.moves[1].slice(0, 4) || m.promotion || m.san.includes('#')) continue
    return uci
  }
  throw new Error('yanlış hamle bulunamadı')
}

const puzzleRating = async (): Promise<number> =>
  (await page.evaluate(() => (globalThis as any).hamle.ratings.get('puzzle'))).rating

test('bulmaca veritabanı yüklü', async () => {
  const st = await page.evaluate(() => (globalThis as any).hamle.puzzles.status())
  expect(st.available).toBe(true)
  // web sürümü küçük alt kümeyle gelir (scripts/build-web-puzzles.mjs)
  expect(st.count).toBeGreaterThan(isWeb ? 20_000 : 150_000)
  expect(st.count).toBeLessThan(isWeb ? 40_000 : 300_000)
})

test('dereceli: doğru çözüm puanı artırır ve açıklama gösterilir', async () => {
  await openMode('pm-rated')
  const root = page.getByTestId('puzzle-train')
  const before = await puzzleRating()
  const p = await currentPuzzle(root)
  await solve(root, p)
  await expect(page.getByTestId('puzzle-status')).toContainText('Çözdün')
  await expect(page.getByTestId('puzzle-rating-change')).toBeVisible()
  await expect(page.getByTestId('puzzle-explain')).toBeVisible()
  expect(await puzzleRating()).toBeGreaterThan(before)
})

let failedId = ''

test('dereceli: yanlış hamle → çözümü göster → tekrar kutusu', async () => {
  const root = page.getByTestId('puzzle-train')
  const prevId = (await root.getAttribute('data-puzzle-id')) ?? undefined
  await page.getByTestId('puzzle-next').click()
  const p = await currentPuzzle(root, prevId)
  const before = await puzzleRating()
  await playUci(page, wrongMove(p))
  await expect(page.getByTestId('puzzle-status')).toContainText('Bu hamle değil')
  await expect(root).toHaveAttribute('data-phase', 'play')
  await page.getByTestId('puzzle-solution').click()
  await expect(root).toHaveAttribute('data-phase', 'done', { timeout: 20_000 })
  await expect(page.getByTestId('puzzle-status')).toContainText('Çözülemedi')
  expect(await puzzleRating()).toBeLessThan(before)
  failedId = p.id

  await page.getByTestId('nav-puzzles').click()
  await expect(page.getByTestId('pm-review')).toContainText('1 bulmaca bekliyor')
})

test('tekrar kutusu: kaçırılan bulmaca gelir, çözülünce ileri tarihe planlanır', async () => {
  await page.getByTestId('pm-review').click()
  const root = page.getByTestId('puzzle-review')
  const p = await currentPuzzle(root)
  expect(p.id).toBe(failedId)
  await solve(root, p)
  await expect(page.getByTestId('review-next-at')).toContainText('sonra')
  await page.getByTestId('puzzle-next').click()
  await expect(page.getByTestId('review-empty')).toBeVisible()
})

test('tema: çatal filtresi', async () => {
  await openMode('pm-themes')
  await page.getByTestId('theme-fork').click()
  await page.getByTestId('themes-start').click()
  const root = page.getByTestId('puzzle-train')
  const p = await currentPuzzle(root)
  expect(p.themes).toContain('fork')
})

test('Puzzle Rush 3 dk: doğru çözüm skor, 3 hata oyunu bitirir', async () => {
  await openMode('pm-rush3')
  await page.getByTestId('run-start').click()
  const root = page.getByTestId('run-rush3')
  let p = await currentPuzzle(root)
  await solve(root, p)
  await expect(page.getByTestId('run-score')).toHaveText('1')
  for (let i = 0; i < 3; i++) {
    p = await currentPuzzle(root, p.id)
    await playUci(page, wrongMove(p))
    await expect(root).toHaveAttribute('data-phase', 'done')
  }
  await expect(page.getByTestId('run-over')).toBeVisible({ timeout: 10_000 })
  await expect(page.getByTestId('run-record')).toBeVisible()
  await page.getByTestId('nav-puzzles').click()
  await expect(page.getByTestId('pm-rush3')).toContainText('Rekor: 1')
  await expect(page.getByTestId('pm-review')).toContainText('3 bulmaca bekliyor')
})

test('Survival: başlar, süre yok, bitir düğmesiyle biter', async () => {
  await openMode('pm-survival')
  await page.getByTestId('run-start').click()
  const root = page.getByTestId('run-survival')
  await currentPuzzle(root)
  await expect(page.getByTestId('run-time')).toHaveCount(0)
  await page.getByTestId('run-stop').click()
  await expect(page.getByTestId('run-over')).toBeVisible()
})

test('günün bulmacası: çözülünce seri başlar', async () => {
  await openMode('pm-daily')
  const root = page.getByTestId('puzzle-daily')
  await expect(page.getByTestId('daily-info')).toBeVisible()
  const p = await currentPuzzle(root)
  await solve(root, p)
  await expect(root.getByText('Bugünün bulmacasını çözdün')).toBeVisible()
  await page.getByTestId('nav-puzzles').click()
  await expect(page.getByTestId('pm-daily')).toContainText('1 günlük seri')
})

test('bulmacalar boyunca hiçbir dış istek yok, sayfa hatası yok', async () => {
  expect(launched.pageErrors).toEqual([])
  expect((await appInfo(page)).blockedRequests).toEqual([])
})
