/** Yerel profiller: oluştur, şifre, misafir, profil değiştir, ayrı veriler, sil. */
import { test, expect, type Page } from '@playwright/test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isWeb, launchApp, type LaunchedApp } from './helpers'

let launched: LaunchedApp
let page: Page
const userData = mkdtempSync(join(tmpdir(), 'hamle-e2e-prof-'))

test.beforeAll(async () => {
  launched = await launchApp({ profile: null, userData })
  page = launched.page
})
test.afterAll(async () => {
  await launched?.close()
  rmSync(userData, { recursive: true, force: true })
})

async function createProfile(name: string, password?: string): Promise<void> {
  await page.getByTestId('profile-name').fill(name)
  if (password) {
    await page.getByTestId('profile-password').fill(password)
    await page.getByTestId('profile-password2').fill(password)
  }
  await page.getByTestId('profile-submit').click()
  await page.waitForSelector('.sidebar')
}

async function switchProfile(): Promise<void> {
  await page.getByTestId('nav-profile').click()
  await page.getByTestId('profile-switch').click()
  await page.waitForSelector('[data-testid=profile-gate]')
}

test('ilk açılış: profil yok → oluşturma formu; profil oluşturulup girilir', async () => {
  await expect(page.getByTestId('profile-form')).toBeVisible()
  await createProfile('Deniz')
  await expect(page.getByTestId('nav-profile')).toContainText('Deniz')
})

test('her profilin ayarları ayrı; şifreli profil hash ile saklanır', async () => {
  // Deniz: açık temaya geç
  await page.getByTestId('nav-settings').click()
  await page.getByTestId('theme-light').click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')

  await switchProfile()
  await page.getByTestId('gate-new').click()
  await createProfile('Ece', 'gizli-1234')
  // yeni profil: Deniz'in değil, son kullanılan tercihle (açık) başlar ama ayarı kendine ait
  await page.getByTestId('nav-settings').click()
  await page.getByTestId('theme-dark').click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

  const raw = isWeb
    ? ((await page.evaluate(() => localStorage.getItem('pawnup.profiles'))) ?? '')
    : readFileSync(join(userData, 'profiles.json'), 'utf8')
  expect(raw).not.toContain('gizli-1234')
  expect(raw).toContain(isWeb ? 'pbkdf2' : 'scrypt')

  // Deniz'e dön: tema hâlâ açık
  await switchProfile()
  await page.locator('[data-testid=gate-profile][data-name="Deniz"]').click()
  await page.waitForSelector('.sidebar')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
})

test('şifreli profil: yanlış şifre reddedilir, doğrusu girer', async () => {
  await switchProfile()
  await page.locator('[data-testid=gate-profile][data-name="Ece"]').click()
  await page.getByTestId('gate-password').fill('yanlis')
  await page.getByTestId('gate-signin').click()
  await expect(page.getByTestId('gate-error')).toBeVisible()
  await page.getByTestId('gate-password').fill('gizli-1234')
  await page.getByTestId('gate-signin').click()
  await page.waitForSelector('.sidebar')
  await expect(page.getByTestId('nav-profile')).toContainText('Ece')
})

test('misafir: geçici oturum, profil olarak kaydedilebilir', async () => {
  await switchProfile()
  await page.getByTestId('gate-guest').click()
  await page.waitForSelector('.sidebar')
  await page.getByTestId('nav-profile').click()
  await expect(page.getByTestId('profile-screen')).toHaveAttribute('data-guest', '1')
  await page.getByTestId('profile-name').fill('Kalıcı')
  await page.getByTestId('profile-submit').click()
  await page.waitForSelector('.sidebar')
  await expect(page.getByTestId('nav-profile')).toContainText('Kalıcı')
})

test('profil silme: liste ve klasör temizlenir', async () => {
  await page.getByTestId('nav-profile').click()
  await page.getByTestId('profile-delete').click()
  await page.getByTestId('confirm-yes').click()
  await page.waitForSelector('[data-testid=profile-gate]')
  const names = await page.locator('[data-testid=gate-profile]').evaluateAll((els) => els.map((e) => e.getAttribute('data-name')))
  expect(names.sort()).toEqual(['Deniz', 'Ece'])
  expect(launched.pageErrors).toEqual([])
})
