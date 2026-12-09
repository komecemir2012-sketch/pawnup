import { ipcMain, safeStorage } from 'electron'
import { join } from 'node:path'
import { createClient } from '@supabase/supabase-js'
import type { CloudResult, CloudStatus } from '../../shared/cloud'
import { recordBlocked } from '../networkGuard'
import { createCloudAuth, type AuthClientLike, type CloudAuth } from './auth'
import { isCloudUrl, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './config'
import { createEncryptedFileStorage } from './storage'

/** Çevrimiçi hesap dosyası profil klasöründe durur: her yerel profilin kendi oturumu olur. */
export const CLOUD_SESSION_FILE = 'cloud-session.bin'

interface ProfileRef {
  id: string
  dir: string
  guest: boolean
}

/**
 * Yalnızca PawnUp'ın Supabase adresine izin veren fetch. Ana süreçteki Node fetch'i Electron'un
 * ağ bekçisinden geçmediği için aynı kural burada uygulanır; engellenen adres bekçinin listesine yazılır.
 */
const guardedFetch: typeof fetch = (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  if (!isCloudUrl(url)) {
    recordBlocked(url)
    return Promise.reject(new TypeError('fetch failed: adres izinli değil'))
  }
  return fetch(input, init)
}

function createAuthFor(dir: string): CloudAuth {
  const storage = createEncryptedFileStorage(join(dir, CLOUD_SESSION_FILE), {
    available: () => safeStorage.isEncryptionAvailable(),
    encrypt: (s) => safeStorage.encryptString(s),
    decrypt: (b) => safeStorage.decryptString(b)
  })
  const client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { storage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    global: { fetch: guardedFetch }
  })
  return createCloudAuth(client as unknown as AuthClientLike)
}

/**
 * `cloud:*` IPC uçları. İstemci açık profile göre tembel oluşturulur; profil değişince yenisi kurulur.
 * Çevrimdışı modda (HAMLE_FORCE_OFFLINE=1) hiçbir istemci kurulmaz ve hiçbir istek gitmez.
 */
export function registerCloudIpc(getProfile: () => ProfileRef | null, offline: boolean): void {
  let cached: { id: string; auth: CloudAuth } | null = null

  const current = (): CloudAuth | null => {
    const p = getProfile()
    if (!p || p.guest) return null
    if (cached?.id !== p.id) cached = { id: p.id, auth: createAuthFor(p.dir) }
    return cached.auth
  }

  const call = async <T>(fn: (a: CloudAuth) => Promise<CloudResult<T>>): Promise<CloudResult<T>> => {
    if (offline) return { ok: false, error: 'disabled' }
    const a = current()
    return a ? fn(a) : { ok: false, error: 'noProfile' }
  }

  ipcMain.handle('cloud:status', async (): Promise<CloudStatus> => {
    if (offline) return { state: 'disabled' }
    const a = current()
    return a ? a.status() : { state: 'noProfile' }
  })
  ipcMain.handle('cloud:usernameAvailable', (_e, name: unknown) => call((a) => a.usernameAvailable(name)))
  ipcMain.handle('cloud:signUp', (_e, email: unknown, pass: unknown, name: unknown, lang: unknown) => call((a) => a.signUp(email, pass, name, lang)))
  ipcMain.handle('cloud:verifySignup', (_e, email: unknown, code: unknown) => call((a) => a.verifySignup(email, code)))
  ipcMain.handle('cloud:resendSignup', (_e, email: unknown) => call((a) => a.resendSignup(email)))
  ipcMain.handle('cloud:signIn', (_e, email: unknown, pass: unknown, lang: unknown) => call((a) => a.signIn(email, pass, lang)))
  ipcMain.handle('cloud:signOut', async () => {
    if (!offline) await current()?.signOut()
  })
  ipcMain.handle('cloud:requestPasswordReset', (_e, email: unknown) => call((a) => a.requestPasswordReset(email)))
  ipcMain.handle('cloud:resetPassword', (_e, email: unknown, code: unknown, pass: unknown) =>
    call((a) => a.resetPassword(email, code, pass))
  )
}
