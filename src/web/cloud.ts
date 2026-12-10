import { createClient } from '@supabase/supabase-js'
import type { CloudResult, CloudStatus, LiveGame } from '../shared/cloud'
import { createCloudAuth, type AuthClientLike, type CloudAuth } from '../main/cloud/auth'
import { createLiveService, type LiveService } from '../main/cloud/live'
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

export function createWebCloud(getProfile: () => { id: string; guest: boolean } | null): HamleApi['cloud'] {
  let cached: { id: string; auth: CloudAuth; live: LiveService } | null = null
  const gameListeners = new Set<Listener<LiveGame>>()
  const viewerListeners = new Set<Listener<{ gameId: string; count: number }>>()

  const session = (): { auth: CloudAuth; live: LiveService } | null => {
    const p = getProfile()
    if (!p || p.guest) return null
    if (cached?.id !== p.id) {
      void cached?.live.stopAll()
      const client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
        auth: { storage: profileStorage(p.id), storageKey: 'sb', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
      })
      cached = {
        id: p.id,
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
    live: {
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
      incoming: () => live((l) => l.incoming()),
      friends: () => live((l) => l.friends()),
      friendRequest: (name) => live((l) => l.friendRequest(name)),
      friendRespond: (userId, accept) => live((l) => l.friendRespond(userId, accept)),
      friendRemove: (userId) => live((l) => l.friendRemove(userId)),
      leaderboard: (category, period) => live((l) => l.leaderboard(category, period)),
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
