import { createClient } from '@supabase/supabase-js'
import type { CloudResult, CloudStatus, LiveGame } from '../shared/cloud'
import { createCloudAuth, type AuthClientLike, type CloudAuth } from '../main/cloud/auth'
import { createLiveService, type LiveService } from '../main/cloud/live'
import { createTournamentService, type TournamentService } from '../main/cloud/tournaments'
import { createCloudBackup, sendFeedback, type CloudBackupDeps, type CloudBackupService } from '../main/cloud/cloudBackup'
import type { SupabaseClient } from '@supabase/supabase-js'
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../main/cloud/config'
import type { HamleApi } from '../shared/api'

/**
 * Tarayıcıdaki çevrimiçi hesap: masaüstüyle aynı Supabase projesi, aynı auth/live kodu (`main/cloud/*`).
 * Oturum belirteci yerel profile bağlıdır (localStorage, önek `pawnup.cloud.<profil>.`); misafirde çevrimiçi yok.
 */
type Listener<T> = (v: T) => void

/** Web giriş kapısının dinlediği olay (oturum açıldı/kapandı) */
export const CLOUD_CHANGED = 'pawnup:cloud-changed' // src/renderer/src/features/web/WebSignIn.tsx ile aynı
const announce = (): void => {
  window.dispatchEvent(new Event(CLOUD_CHANGED))
}

function profileStorage(profileId: string) {
  const prefix = `pawnup.cloud.${profileId}.`
  return {
    getItem: (k: string) => localStorage.getItem(prefix + k),
    setItem: (k: string, v: string) => localStorage.setItem(prefix + k, v),
    removeItem: (k: string) => localStorage.removeItem(prefix + k)
  }
}

/** Bulut yedeği için yerel veritabanı erişimi (api.ts verir: döküm, güvenlik kopyası + geri yükleme) */
export type WebBackupDeps = Omit<CloudBackupDeps, 'platform'>

export function createWebCloud(getProfile: () => { id: string; guest: boolean } | null, backupDeps: WebBackupDeps): HamleApi['cloud'] {
  let cached: { id: string; client: SupabaseClient; auth: CloudAuth; live: LiveService; backup: CloudBackupService } | null = null
  let anonClient: SupabaseClient | null = null
  const gameListeners = new Set<Listener<LiveGame>>()
  const viewerListeners = new Set<Listener<{ gameId: string; count: number }>>()

  const session = (): { client: SupabaseClient; auth: CloudAuth; live: LiveService; backup: CloudBackupService } | null => {
    const p = getProfile()
    if (!p || p.guest) return null
    if (cached?.id !== p.id) {
      void cached?.live.stopAll()
      const client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
        auth: { storage: profileStorage(p.id), storageKey: 'sb', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
      })
      cached = {
        id: p.id,
        client,
        backup: createCloudBackup(client, { ...backupDeps, platform: 'web' }),
        auth: createCloudAuth(client as unknown as AuthClientLike),
        live: createLiveService(
          client,
          (g) => gameListeners.forEach((fn) => fn(structuredClone(g))),
          (v) => viewerListeners.forEach((fn) => fn(v))
        )
      }
    }
    return cached
  }
  const call = async <T>(fn: (a: CloudAuth) => Promise<CloudResult<T>>): Promise<CloudResult<T>> => {
    const s = session()
    return s ? fn(s.auth) : { ok: false, error: 'noProfile' }
  }
  const live = async <T>(fn: (l: LiveService) => Promise<CloudResult<T>>): Promise<CloudResult<T>> => {
    const s = session()
    return s ? fn(s.live) : { ok: false, error: 'noProfile' }
  }

  /** Oturum değişti (giriş/çıkış/misafir/silme): web giriş kapısı yeniden bakar */
  const changed = <T>(r: CloudResult<T>): CloudResult<T> => {
    if (r.ok) announce()
    return r
  }

  // Arena turnuvaları: istemci başına bir servis
  const tourServices = new WeakMap<SupabaseClient, TournamentService>()
  const tour = async <T>(fn: (t: TournamentService) => Promise<CloudResult<T>>): Promise<CloudResult<T>> => {
    const s = session()
    if (!s) return { ok: false, error: 'noProfile' }
    let t = tourServices.get(s.client)
    if (!t) tourServices.set(s.client, (t = createTournamentService(s.client)))
    return fn(t)
  }

  const backupCall = async <T>(fn: (b: CloudBackupService) => Promise<CloudResult<T>>): Promise<CloudResult<T>> => {
    const s = session()
    return s ? fn(s.backup) : { ok: false, error: 'noProfile' }
  }

  return {
    status: async (): Promise<CloudStatus> => session()?.auth.status() ?? { state: 'noProfile' },
    usernameAvailable: (name) => call((a) => a.usernameAvailable(name)),
    signUp: (email, password, username, lang, level) => call((a) => a.signUp(email, password, username, lang, level)),
    verifySignup: async (email, code) => changed(await call((a) => a.verifySignup(email, code))),
    resendSignup: (email) => call((a) => a.resendSignup(email)),
    signIn: async (email, password, lang) => changed(await call((a) => a.signIn(email, password, lang))),
    signInGuest: async (lang) => changed(await call((a) => a.signInGuest(lang))),
    signOut: async () => {
      const s = session()
      await s?.live.stopAll()
      await s?.auth.signOut()
      announce()
    },
    requestPasswordReset: (email) => call((a) => a.requestPasswordReset(email)),
    resetPassword: async (email, code, password) => changed(await call((a) => a.resetPassword(email, code, password))),
    deleteAccount: async () => {
      const r = await live((l) => l.deleteAccount())
      if (r.ok) await session()?.auth.signOut()
      return changed(r)
    },
    feedback: (input, lang) => {
      const client =
        session()?.client ??
        (anonClient ??= createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
          auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'sb-anon' }
        }))
      return sendFeedback(client, input, { appVersion: backupDeps.appVersion, platform: 'web', lang: lang ?? '' })
    },
    tournaments: {
      list: () => tour((t) => t.list()),
      get: (id) => tour((t) => t.get(id)),
      join: (id) => tour((t) => t.join(id)),
      leave: (id) => tour((t) => t.leave(id)),
      seek: (id) => tour((t) => t.seek(id)),
      unseek: async () => {
        await tour(async (t) => {
          await t.unseek()
          return { ok: true, value: undefined }
        })
      }
    },
    backup: {
      info: () => backupCall((b) => b.info()),
      upload: () => backupCall((b) => b.upload()),
      restore: () => backupCall((b) => b.restore()),
      remove: () => backupCall((b) => b.remove())
    },
    live: {
      chat: (gameId, msg) => live((l) => l.chat(gameId, msg)),
      report: (gameId, reportedId, reason, note) => live((l) => l.report(gameId, reportedId, reason, note)),
      create: (tc, color) => live((l) => l.create(tc, color)),
      join: (code) => live((l) => l.join(code)),
      cancel: (gameId) => live((l) => l.cancel(gameId)),
      act: (gameId, action) => live((l) => l.act(gameId, action)),
      get: (gameId) => live((l) => l.get(gameId)),
      mine: () => live((l) => l.mine()),
      watch: async (gameId) => {
        await session()?.live.watch(gameId)
      },
      unwatch: async (gameId) => {
        await session()?.live.unwatch(gameId)
      },
      seek: (tc) => live((l) => l.seek(tc)),
      unseek: async () => {
        await session()?.live.unseek()
      },
      profile: (userId) => live((l) => l.profile(userId)),
      liveGames: () => live((l) => l.liveGames()),
      rematch: (gameId) => live((l) => l.rematch(gameId)),
      declineRematch: (gameId) => live((l) => l.declineRematch(gameId)),
      challenge: (friendId, tc, color) => live((l) => l.challenge(friendId, tc, color)),
      acceptChallenge: (gameId) => live((l) => l.acceptChallenge(gameId)),
      declineChallenge: (gameId) => live((l) => l.declineChallenge(gameId)),
      ping: (gameId) => live((l) => l.ping(gameId)),
      incoming: () => live((l) => l.incoming()),
      friends: () => live((l) => l.friends()),
      friendRequest: (name) => live((l) => l.friendRequest(name)),
      friendRespond: (userId, accept) => live((l) => l.friendRespond(userId, accept)),
      friendRemove: (userId) => live((l) => l.friendRemove(userId)),
      leaderboard: (category, period) => live((l) => l.leaderboard(category, period)),
      league: () => live((l) => l.league()),
      setProfileStyle: (color, flair) => live((l) => l.setProfileStyle(color, flair)),
      onViewers: (cb) => {
        viewerListeners.add(cb)
        return () => viewerListeners.delete(cb)
      },
      onGame: (cb) => {
        gameListeners.add(cb)
        return () => gameListeners.delete(cb)
      }
    }
  } as HamleApi['cloud']
}
