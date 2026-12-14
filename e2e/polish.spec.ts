/**
 * Aşama 7 uçtan uca: görünüm seçenekleri (tema, tahta rengi, taş seti), hamle onayı,
 * yedekle / sıfırla / geri yükle.
 */
import { test, expect, type Page } from '@playwright/test'
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isWeb, launchApp, playUci, type LaunchedApp } from './helpers'

let launched: LaunchedApp
let page: Page
const backupFile = join(tmpdir(), `hamle-yedek-e2e-${Date.now()}.json`)

test.describe.configure({ mode: 'serial' })

test.beforeAll(async () => {
  launched = await launchApp()
  page = launched.page
})

test.afterAll(async () => {
  await launched?.close()
  rmSync(backupFile, { force: true })
})

/**
 * Yedek dosyası işlemleri: masaüstünde dosya pencereleri sabit yola yönlendirilir (beforeEach);
 * web sürümünde indirme ve dosya seçici kullanılır.
 */
async function clickExport(): Promise<void> {
  if (!isWeb) return page.getByTestId('backup-export').click()
  const dl = page.waitForEvent('download')
  await page.getByTestId('backup-export').click()
  await (await dl).saveAs(backupFile)
}
async function clickImport(): Promise<void> {
  await page.getByTestId('backup-import').click()
  if (!isWeb) return page.getByTestId('confirm-yes').click()
  const chooser = page.waitForEvent('filechooser')
  await page.getByTestId('confirm-yes').click()
  await (await chooser).setFiles(backupFile)
}

const plyCount = (): Promise<number> => page.locator('[data-testid=move-list] .move:not(.empty)').count()
const html = (attr: string): Promise<string | null> => page.evaluate((a) => (globalThis as any).document.documentElement.getAttribute(a), attr)

test('görünüm: tema, tahta rengi ve 5 taş seti; seçimler kalıcı', async () => {
  await page.getByTestId('nav-settings').click()
  const root = page.getByTestId('settings-screen')
  await expect(root).toHaveAttribute('data-piece-set', 'pawnup')

  await page.getByTestId('theme-light').click()
  expect(await html('data-theme')).toBe('light')

  for (const id of ['pawnup', 'green', 'brown', 'blue', 'gray', 'purple', 'rose']) await expect(page.getByTestId(`board-theme-${id}`)).toBeVisible()
  await page.getByTestId('board-theme-purple').click()
  await expect(root).toHaveAttribute('data-board-theme', 'purple')

  // her taş seti 12 taş için görsel üretir ve birbirinden farklıdır
  const seen = new Set<string>()
  for (const id of ['wood', 'glyph', 'letter', 'cburnett', 'merida', 'celtic', 'simple', 'pawnup']) {
    await page.getByTestId(`piece-set-${id}`).click()
    await expect(root).toHaveAttribute('data-piece-set', id)
    expect(await html('data-piece-set')).toBe(id)
    const css = await page.evaluate(() => (globalThis as any).document.getElementById('hamle-piece-set').textContent as string)
    expect(css.match(/\.cg-wrap piece\.\w+\.(white|black)/g)).toHaveLength(12)
    expect(css).toContain('data:image/svg+xml')
    seen.add(css)
  }
  expect(seen.size).toBe(8)

  await page.getByTestId('piece-set-letter').click()
  await page.reload()
  await expect(page.getByTestId('settings-screen')).toHaveAttribute('data-piece-set', 'letter')
  await expect(page.getByTestId('settings-screen')).toHaveAttribute('data-board-theme', 'purple')
  expect(await html('data-theme')).toBe('light')

  // tahtadaki taş gerçekten seçili setin görselini kullanıyor
  await page.getByTestId('nav-play').click()
  const bg = await page.locator('.cg-wrap piece.king.white').first().evaluate((el) => (globalThis as any).getComputedStyle(el).backgroundImage as string)
  expect(decodeURIComponent(bg)).toContain('>Ş</text>')
})

test('hamle onayı: onaylanmadan oynanmaz; Vazgeç geri alır, Enter onaylar, Esc vazgeçer', async () => {
  await page.getByTestId('nav-settings').click()
  await page.getByTestId('confirm-move-toggle').check()
  await page.getByTestId('nav-play').click()
  await page.getByTestId('mode-friend').click()
  await page.getByTestId('start-game').click()
  await expect(page.getByTestId('move-list')).toBeVisible()

  await playUci(page, 'e2e4')
  await expect(page.getByTestId('confirm-bar')).toBeVisible()
  expect(await plyCount()).toBe(0)
  await page.getByTestId('cancel-move').click()
  await expect(page.getByTestId('confirm-bar')).toHaveCount(0)
  expect(await plyCount()).toBe(0)

  await playUci(page, 'e2e4')
  await page.getByTestId('confirm-move').click()
  await expect.poll(plyCount).toBe(1)
  await expect(page.getByTestId('confirm-bar')).toHaveCount(0)

  await playUci(page, 'd7d5')
  await expect(page.getByTestId('confirm-bar')).toBeVisible()
  await page.keyboard.press('Enter')
  await expect.poll(plyCount).toBe(2)

  await playUci(page, 'e4d5')
  await expect(page.getByTestId('confirm-bar')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('confirm-bar')).toHaveCount(0)
  expect(await plyCount()).toBe(2)
  // vazgeçilen hamleden sonra aynı taşla başka hamle oynanabilir
  await playUci(page, 'e4e5')
  await page.getByTestId('confirm-move').click()
  await expect.poll(plyCount).toBe(3)

  // onay kapatılınca hamle hemen oynanır
  await page.getByTestId('nav-settings').click()
  await page.getByTestId('confirm-move-toggle').uncheck()
  await page.getByTestId('nav-play').click()
  await playUci(page, 'd5d4')
  await expect.poll(plyCount).toBe(4)
  await expect(page.getByTestId('confirm-bar')).toHaveCount(0)
})

test('yedekle → sıfırla → geri yükle: veriler dosyadan aynen döner', async () => {
  // dosya pencereleri yerine sabit yol (ana süreçte)
  if (!isWeb) {
    await launched.app.evaluate(({ dialog }, p) => {
      dialog.showSaveDialog = (async () => ({ canceled: false, filePath: p })) as never
      dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: [p] })) as never
    }, backupFile)
  }

  await page.evaluate(async () => {
    const h = (globalThis as any).hamle
    const base = {
      mode: 'bot', rated: true, white: 'Oyuncu', black: 'Bot', userColor: 'w', botId: 'b1', botElo: 900,
      timeControl: '5+0', startFen: null, termination: 'checkmate', plies: 4, eco: 'C50', opening: 'İtalyan Açılışı'
    }
    const a = await h.games.save({ ...base, result: '1-0', pgn: '1. e4 e5 2. Nf3 Nc6 1-0' })
    await h.games.save({ ...base, result: '0-1', pgn: '1. e4 e5 2. Nf3 Nf6 0-1' })
    await h.ratings.save('game', { rating: 840, rd: 300, vol: 0.06 }, 40, a)
    await h.store.set('lesson:l1-tahta-ve-degerler', { done: true, best: 100, attempts: 1, at: Date.now() })
    await h.repertoires.create({ name: 'Deneme repertuvarı', color: 'w', pgn: '1. e4 e5 *' })
  })
  await page.getByTestId('nav-home').click()
  await page.getByTestId('nav-settings').click()
  // arkadaşla oynanan yarım oyun kaydedilmez: yalnızca eklenen 2 oyun
  await expect(page.getByTestId('data-counts')).toHaveAttribute('data-games', '2')

  await clickExport()
  await expect(page.getByTestId('toast').filter({ hasText: 'Yedek kaydedildi' })).toBeVisible()
  expect(existsSync(backupFile)).toBe(true)
  const file = JSON.parse(readFileSync(backupFile, 'utf8'))
  expect(file.format).toBe('hamle-backup')
  expect(file.tables.games).toHaveLength(2)
  expect(file.tables.repertoires).toHaveLength(1)
  expect(file.tables.settings.map((r: { key: string }) => r.key)).toContain('pieceSet')

  // sıfırla: her şey varsayılana döner
  await page.getByTestId('backup-reset').click()
  await page.getByTestId('confirm-yes').click()
  await expect(page.getByTestId('toast').filter({ hasText: 'sıfırlandı' })).toBeVisible()
  await expect(page.getByTestId('data-counts')).toHaveAttribute('data-games', '0')
  await expect(page.getByTestId('settings-screen')).toHaveAttribute('data-piece-set', 'pawnup')
  await expect(page.getByTestId('settings-screen')).toHaveAttribute('data-board-theme', 'pawnup')
  // tema profil verisi değil, son kullanılan uygulama tercihi (giriş ekranıyla aynı) olarak kalır
  expect(await html('data-theme')).toBe('light')
  let raw = await page.evaluate(() => (globalThis as any).hamle.stats.raw())
  expect(raw.games).toHaveLength(0)
  expect(raw.ratings.game).toMatchObject({ rating: 800, count: 0 })
  expect(raw.lessonsDone).toEqual([])

  // geri yükle: oyunlar, puan, ilerleme ve ayarlar geri gelir
  await clickImport()
  await expect(page.getByTestId('toast').filter({ hasText: 'geri yüklendi' })).toBeVisible()
  await expect(page.getByTestId('data-counts')).toHaveAttribute('data-games', '2')
  await expect(page.getByTestId('settings-screen')).toHaveAttribute('data-piece-set', 'letter')
  await expect(page.getByTestId('settings-screen')).toHaveAttribute('data-board-theme', 'purple')
  expect(await html('data-theme')).toBe('light')
  raw = await page.evaluate(() => (globalThis as any).hamle.stats.raw())
  expect(raw.games).toHaveLength(2)
  expect(raw.ratings.game).toMatchObject({ rating: 840, count: 1 })
  expect(raw.lessonsDone).toEqual(['l1-tahta-ve-degerler'])
  expect(raw.totals.repertoires).toBe(1)
  await page.getByTestId('nav-library').click()
  await expect(page.getByTestId('library-screen')).toContainText('İtalyan Açılışı')
})

test('bozuk yedek reddedilir, veriler değişmez; otomatik güvenlik kopyaları alınmış', async () => {
  writeFileSync(backupFile, '{"format":"baska-bir-sey"}', 'utf8')
  await page.getByTestId('nav-settings').click()
  await clickImport()
  await expect(page.getByTestId('toast').filter({ hasText: 'PawnUp yedeği değil' })).toBeVisible()
  await expect(page.getByTestId('data-counts')).toHaveAttribute('data-games', '2')

  const good = JSON.parse('{"format":"hamle-backup","version":1,"schema":99,"tables":{}}')
  writeFileSync(backupFile, JSON.stringify(good), 'utf8')
  await clickImport()
  await expect(page.getByTestId('toast').filter({ hasText: 'daha yeni bir PawnUp' })).toBeVisible()
  const counts = await page.evaluate(() => (globalThis as any).hamle.backup.counts())
  expect(counts).toMatchObject({ games: 2, repertoires: 1 })

  // sıfırlama ve geri yüklemeden önce alınan kopyalar (bozuk dosyalar kopya üretmez)
  if (isWeb) {
    // web: profil başına son güvenlik kopyası tarayıcı deposunda (geri yüklemeden önceki durum = 2 oyun)
    expect(launched.pageErrors).toEqual([])
    return
  }
  const info = await page.evaluate(() => (globalThis as any).hamle.app.info())
  const copies = readdirSync(join(info.userDataPath, 'backups')).filter((f) => f.startsWith('otomatik-'))
  expect(copies.length).toBe(2)
  const first = JSON.parse(readFileSync(join(info.userDataPath, 'backups', copies.sort()[0]), 'utf8'))
  expect(first.tables.games).toHaveLength(2) // sıfırlamadan önceki durum
  expect(launched.pageErrors).toEqual([])
})
