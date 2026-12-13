import { app, ipcMain, safeStorage, type BrowserWindow } from 'electron'
import { join } from 'node:path'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { BackupStore } from '../backupStore'
import { writeSafetyCopy } from '../backup'
import { createCloudBackup, sendFeedback, type CloudBackupService } from './cloudBackup'
import type { CloudResult, CloudStatus, LiveGame } from '../../shared/cloud'
import { recordBlocked } from '../networkGuard'
import { createCloudAuth, type AuthClientLike, type CloudAuth } from './auth'
import { isCloudUrl, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './config'
import { createEncryptedFileStorage } from './storage'
import { createLiveService, type LiveService } from './live'
import { createTournamentService, type TournamentService } from './tournaments'

/** Çevrimiçi hesap dosyası profil klasöründe durur: her yerel profilin kendi oturumu olur. */
export const CLOUD_SESSION_FILE = 'cloud-session.bin'

interface ProfileRef {
  id: string
  dir: string
  guest: boolean
  backup: BackupStore
}

/** Bulut yedeği / geri bildirimde gönderilen platform etiketi */
const platformTag = (): 'desktop' | 'store' => (process.windowsStore ? 'store' : 'desktop')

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

interface CloudSession {
  client: SupabaseClient
  auth: CloudAuth
  live: LiveService
  backup: CloudBackupService
}

function createSessionFor(profile: ProfileRef, getStore: () => BackupStore, emit: (g: LiveGame) => void, emitViewers: (v: { gameId: string; count: number }) => void): CloudSession {
  const dir = profile.dir
  const storage = createEncryptedFileStorage(join(dir, CLOUD_SESSION_FILE), {
    available: () => safeStorage.isEncryptionAvailable(),
    encrypt: (s) => safeStorage.encryptString(s),
    decrypt: (b) => safeStorage.decryptString(b)
  })
  const client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { storage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    global: { fetch: guardedFetch }
  })
  const backup = createCloudBackup(client, {
    // profilin veritabanı yeniden açılabilir: her seferinde güncel depoyu al
    dump: () => getStore().dump(app.getVersion()),
    counts: () => getStore().counts(),
    restore: async (file) => {
      await writeSafetyCopy(getStore(), dir) // önce yerel güvenlik kopyası (Ayarlar → Veri ile aynı klasör)
      return getStore().restore(file)
    },
    appVersion: app.getVersion(),
    platform: platformTag()
  })
  return { client, auth: createCloudAuth(client as unknown as AuthClientLike), live: createLiveService(client, emit, emitViewers), backup }
}

/**
 * `cloud:*` IPC uçları. İstemci açık profile göre tembel oluşturulur; profil değişince yenisi kurulur.
 * Çevrimdışı modda (HAMLE_FORCE_OFFLINE=1) hiçbir istemci kurulmaz ve hiçbir istek gitmez.
 */
export function registerCloudIpc(getProfile: () => ProfileRef | null, offline: boolean, getWindow: () => BrowserWindow | null): void {
  let cached: { id: string; s: CloudSession } | null = null
  const emit = (g: LiveGame): void => getWindow()?.webContents.send('cloud:game', g)
  const emitViewers = (v: { gameId: string; count: number }): void => getWindow()?.webContents.send('cloud:viewers', v)

  const session = (): CloudSession | null => {
    const p = getProfile()
    if (!p || p.guest) return null
    if (cached?.id !== p.id) {
      void cached?.s.live.stopAll()
      cached = { id: p.id, s: createSessionFor(p, () => getProfile()?.backup ?? p.backup, emit, emitViewers) }
    }
    return cached.s
  }
  const current = (): CloudAuth | null => session()?.auth ?? null
  const liveCall = async <T>(fn: (l: LiveService) => Promise<CloudResult<T>>): Promise<CloudResult<T>> => {
    if (offline) return { ok: false, error: 'disabled' }
    const s = session()
    return s ? fn(s.live) : { ok: false, error: 'noProfile' }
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
  ipcMain.handle('cloud:signUp', (_e, email: unknown, pass: unknown, name: unknown, lang: unknown, level: unknown) =>
    call((a) => a.signUp(email, pass, name, lang, level))
  )
  ipcMain.handle('cloud:verifySignup', (_e, email: unknown, code: unknown) => call((a) => a.verifySignup(email, code)))
  ipcMain.handle('cloud:resendSignup', (_e, email: unknown) => call((a) => a.resendSignup(email)))
  ipcMain.handle('cloud:signIn', (_e, email: unknown, pass: unknown, lang: unknown) => call((a) => a.signIn(email, pass, lang)))
  ipcMain.handle('cloud:signOut', async () => {
    if (offline) return
    await session()?.live.stopAll()
    await current()?.signOut()
  })
  ipcMain.handle('cloud:requestPasswordReset', (_e, email: unknown) => call((a) => a.requestPasswordReset(email)))
  ipcMain.handle('cloud:resetPassword', (_e, email: unknown, code: unknown, pass: unknown) =>
    call((a) => a.resetPassword(email, code, pass))
  )

  ipcMain.handle('cloud:live:create', (_e, tc: unknown, color: unknown) => liveCall((l) => l.create(tc, color)))
  ipcMain.handle('cloud:live:join', (_e, code: unknown) => liveCall((l) => l.join(code)))
  ipcMain.handle('cloud:live:cancel', (_e, id: unknown) => liveCall((l) => l.cancel(id)))
  ipcMain.handle('cloud:live:act', (_e, id: unknown, action: unknown) => liveCall((l) => l.act(id, action)))
  ipcMain.handle('cloud:live:get', (_e, id: unknown) => liveCall((l) => l.get(id)))
  ipcMain.handle('cloud:live:mine', () => liveCall((l) => l.mine()))
  ipcMain.handle('cloud:deleteAccount', async () => {
    const r = await liveCall((l) => l.deleteAccount())
    if (r.ok) await current()?.signOut()
    return r
  })
  ipcMain.handle('cloud:live:chat', (_e, id: unknown, msg: unknown) => liveCall((l) => l.chat(id, msg)))
  ipcMain.handle('cloud:live:report', (_e, id: unknown, reported: unknown, reason: unknown, note: unknown) =>
    liveCall((l) => l.report(id, reported, reason, note))
  )

  // Bulut yedeği: yalnızca hesaplı (giriş yapmış, misafir olmayan) kullanıcı
  const backupCall = async <T>(fn: (b: CloudBackupService) => Promise<CloudResult<T>>): Promise<CloudResult<T>> => {
    if (offline) return { ok: false, error: 'disabled' }
    const s = session()
    return s ? fn(s.backup) : { ok: false, error: 'noProfile' }
  }
  ipcMain.handle('cloud:backup:info', () => backupCall((b) => b.info()))
  ipcMain.handle('cloud:backup:upload', () => backupCall((b) => b.upload()))
  ipcMain.handle('cloud:backup:restore', () => backupCall((b) => b.restore()))
  ipcMain.handle('cloud:backup:remove', () => backupCall((b) => b.remove()))

  // Geri bildirim: hesap gerekmez. Profil oturumu varsa onun istemcisi (kullanıcıya bağlanır), yoksa oturumsuz istemci.
  let anonClient: SupabaseClient | null = null
  ipcMain.handle('cloud:feedback', (_e, input: unknown, lang: unknown) => {
    if (offline) return { ok: false, error: 'disabled' }
    const client =
      session()?.client ??
      (anonClient ??= createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        global: { fetch: guardedFetch }
      }))
    return sendFeedback(client, input as never, { appVersion: app.getVersion(), platform: platformTag(), lang: String(lang ?? '') })
  })

  ipcMain.handle('cloud:live:seek', (_e, tc: unknown) => liveCall((l) => l.seek(tc)))
  ipcMain.handle('cloud:live:unseek', async () => {
    if (!offline) await session()?.live.unseek()
  })
  ipcMain.handle('cloud:live:profile', (_e, userId: unknown) => liveCall((l) => l.profile(userId)))
  ipcMain.handle('cloud:live:liveGames', () => liveCall((l) => l.liveGames()))
  ipcMain.handle('cloud:live:watch', async (_e, id: unknown) => {
    if (!offline) await session()?.live.watch(id)
  })
  ipcMain.handle('cloud:live:unwatch', async (_e, id: unknown) => {
    if (!offline) await session()?.live.unwatch(id)
  })
  // rövanş, meydan okuma, arkadaşlar, liderlik tablosu
  ipcMain.handle('cloud:live:rematch', (_e, id: unknown) => liveCall((l) => l.rematch(id)))
  ipcMain.handle('cloud:live:declineRematch', (_e, id: unknown) => liveCall((l) => l.declineRematch(id)))
  ipcMain.handle('cloud:live:challenge', (_e, friendId: unknown, tc: unknown, color: unknown) => liveCall((l) => l.challenge(friendId, tc, color)))
  ipcMain.handle('cloud:live:acceptChallenge', (_e, id: unknown) => liveCall((l) => l.acceptChallenge(id)))
  ipcMain.handle('cloud:live:declineChallenge', (_e, id: unknown) => liveCall((l) => l.declineChallenge(id)))
  ipcMain.handle('cloud:live:ping', (_e, id: unknown) => liveCall((l) => l.ping(id)))
  ipcMain.handle('cloud:live:incoming', () => liveCall((l) => l.incoming()))
  ipcMain.handle('cloud:live:friends', () => liveCall((l) => l.friends()))
  ipcMain.handle('cloud:live:friendRequest', (_e, name: unknown) => liveCall((l) => l.friendRequest(name)))
  ipcMain.handle('cloud:live:friendRespond', (_e, id: unknown, accept: unknown) => liveCall((l) => l.friendRespond(id, accept)))
  ipcMain.handle('cloud:live:friendRemove', (_e, id: unknown) => liveCall((l) => l.friendRemove(id)))
  ipcMain.handle('cloud:live:leaderboard', (_e, cat: unknown, period: unknown) => liveCall((l) => l.leaderboard(cat, period)))
  ipcMain.handle('cloud:live:league', () => liveCall((l) => l.league()))
  ipcMain.handle('cloud:live:setProfileStyle', (_e, color: unknown, flair: unknown) => liveCall((l) => l.setProfileStyle(color, flair)))

  // Arena turnuvaları (1.5.0): istemci başına bir servis
  const tournamentServices = new WeakMap<SupabaseClient, TournamentService>()
  const tourCall = async <T>(fn: (t: TournamentService) => Promise<CloudResult<T>>): Promise<CloudResult<T>> => {
    if (offline) return { ok: false, error: 'disabled' }
    const s = session()
    if (!s) return { ok: false, error: 'noProfile' }
    let t = tournamentServices.get(s.client)
    if (!t) tournamentServices.set(s.client, (t = createTournamentService(s.client)))
    return fn(t)
  }
  ipcMain.handle('cloud:tour:list', () => tourCall((t) => t.list()))
  ipcMain.handle('cloud:tour:get', (_e, id: unknown) => tourCall((t) => t.get(id)))
  ipcMain.handle('cloud:tour:join', (_e, id: unknown) => tourCall((t) => t.join(id)))
  ipcMain.handle('cloud:tour:leave', (_e, id: unknown) => tourCall((t) => t.leave(id)))
  ipcMain.handle('cloud:tour:seek', (_e, id: unknown) => tourCall((t) => t.seek(id)))
  ipcMain.handle('cloud:tour:unseek', async () => {
    await tourCall(async (t) => {
      await t.unseek()
      return { ok: true, value: undefined }
    })
  })
}
