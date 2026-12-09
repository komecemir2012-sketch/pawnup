import type { AppInfo } from '../src/shared/api'
import { _electron as electron, chromium, type ElectronApplication, type Page } from '@playwright/test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

export const ROOT = resolve(__dirname, '..')

export type Square = `${'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'h'}${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`

export interface LaunchedApp {
  app: ElectronApplication
  page: Page
  pageErrors: string[]
  close(): Promise<void>
}

/**
 * Uygulamayı çevrimdışı açar (HAMLE_FORCE_OFFLINE=1) ve geçici bir kullanıcı klasörü kullanır.
 * HAMLE_E2E_EXE verilirse paketlenmiş uygulama (ör. dist/win-unpacked/PawnUp.exe) test edilir.
 */
export async function launchApp(opts: { profile?: string | null; userData?: string } = {}): Promise<LaunchedApp> {
  // profile: null → giriş ekranıyla açılır; aksi hâlde verilen adla (varsayılan 'Oyuncu') otomatik giriş
  const userData = opts.userData ?? mkdtempSync(join(tmpdir(), 'hamle-e2e-'))
  const profile = opts.profile === undefined ? 'Oyuncu' : opts.profile
  if (process.env.PAWNUP_E2E_WEB) return launchWeb(process.env.PAWNUP_E2E_WEB, profile, userData, !opts.userData)
  const env: Record<string, string> = { ...(process.env as Record<string, string>), HAMLE_FORCE_OFFLINE: '1', HAMLE_USER_DATA: userData }
  if (profile) env.HAMLE_AUTO_PROFILE = profile
  const exe = process.env.HAMLE_E2E_EXE
  const app = exe
    ? await electron.launch({ executablePath: resolve(ROOT, exe), args: [], env })
    : await electron.launch({ args: [ROOT], cwd: ROOT, env })
  const page = await app.firstWindow()
  const pageErrors: string[] = []
  page.on('pageerror', (e) => pageErrors.push(`pageerror: ${e.message}`))
  if (process.env.E2E_DEBUG_NAV) page.on('framenavigated', (f) => console.log('[nav]', new Date().toISOString(), f.url()))
  page.on('console', (m) => {
    if (m.type() === 'error') pageErrors.push(`console: ${m.text()}`)
  })
  await page.waitForSelector(profile ? '.sidebar' : '[data-testid=profile-gate]')
  return {
    app,
    page,
    pageErrors,
    async close() {
      await app.close()
      if (opts.userData) return // çağıran temizler
      try {
        rmSync(userData, { recursive: true, force: true })
      } catch {
        // Windows dosya kilidi: geçici klasör sonra temizlenir
      }
    }
  }
}

/** Tahtanın o anki yönüne göre bir kareye tıklar. */
export async function clickSquare(page: Page, sq: string): Promise<void> {
  const box = await page.getByTestId('board').boundingBox()
  if (!box) throw new Error('tahta bulunamadı')
  const black = await page.locator('.cg-wrap.orientation-black').count()
  const file = sq.charCodeAt(0) - 97
  const rank = Number(sq[1]) - 1
  const col = black ? 7 - file : file
  const row = black ? rank : 7 - rank
  const size = box.width / 8
  await page.mouse.click(box.x + (col + 0.5) * size, box.y + (row + 0.5) * size)
}

/** UCI hamlesini tıklayarak oynar; terfi varsa terfi seçicisinden taşı seçer. */
export async function playUci(page: Page, uci: string): Promise<void> {
  await clickSquare(page, uci.slice(0, 2))
  await clickSquare(page, uci.slice(2, 4))
  if (uci.length > 4) {
    const promo = page.getByTestId(`promo-${uci[4]}`)
    if (await promo.isVisible().catch(() => false)) await promo.click()
  }
}

export async function appInfo(page: Page): Promise<AppInfo> {
  return page.evaluate(() => (globalThis as any).hamle.app.info())
}

/**
 * Web sürümü (PAWNUP_E2E_WEB=http://localhost:…/play/): aynı testler tarayıcıda. Kalıcı tarayıcı profili
 * `userData` klasöründe durur (aynı klasörle yeniden açmak = sayfayı kapatıp açmak). Electron'a özgü
 * `app.evaluate` yoktur; onu kullanan testler web'de atlanmalıdır (`isWeb`).
 */
export const isWeb = !!process.env.PAWNUP_E2E_WEB

async function launchWeb(url: string, profile: string | null, userData: string, cleanup: boolean): Promise<LaunchedApp> {
  const ctx = await chromium.launchPersistentContext(userData, {
    locale: 'tr-TR',
    viewport: { width: 1440, height: 920 },
    ...(process.env.PAWNUP_E2E_CHROME ? { executablePath: process.env.PAWNUP_E2E_CHROME } : {})
  })
  const page = ctx.pages()[0] ?? (await ctx.newPage())
  const pageErrors: string[] = []
  page.on('pageerror', (e) => pageErrors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error') pageErrors.push(`console: ${m.text()}`)
  })
  // Yalnızca sitenin kendi adresi ve (çevrimiçi testlerde) Supabase; başka her istek engellenir
  const origin = new URL(url).origin
  await ctx.route('**/*', (route) => {
    const u = route.request().url()
    if (u.startsWith(origin) || u.startsWith('data:') || u.startsWith('blob:')) return route.continue()
    return route.abort()
  })
  await page.goto(profile ? `${url}?autoProfile=${encodeURIComponent(profile)}` : url)
  await page.waitForSelector(profile ? '.sidebar' : '[data-testid=profile-gate]')
  const app = { evaluate: async () => { throw new Error('web sürümünde app.evaluate yok') } } as unknown as ElectronApplication
  return {
    app,
    page,
    pageErrors,
    async close() {
      await ctx.close()
      if (cleanup) rmSync(userData, { recursive: true, force: true })
    }
  }
}
