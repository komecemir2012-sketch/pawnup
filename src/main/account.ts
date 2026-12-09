import { app, ipcMain } from 'electron'
import { mkdtempSync, rmSync } from 'node:fs'
import { userInfo } from 'node:os'
import { join } from 'node:path'
import type { AccountResult, AppPrefs, AvatarId, CurrentProfile, ProfileInput, ProfileSummary } from '../shared/account'
import type { PuzzleSource } from './puzzleDb'
import type { ProfileManager } from './profiles'
import { openSession, type ProfileSession } from './session'

const GUEST_ID = 'guest'
const FAIL_DELAY_MS = 600

/** Oturum yöneticisi: hangi profilin veritabanının açık olduğunu tutar. */
export function createSessionHolder(profiles: ProfileManager, puzzleSource: PuzzleSource) {
  let current: ProfileSession | null = null
  let guestDir: string | null = null

  function close(): void {
    if (!current) return
    try {
      current.db.close()
    } catch {
      /* yoksay */
    }
    current = null
    if (guestDir) {
      rmSync(guestDir, { recursive: true, force: true })
      guestDir = null
    }
  }

  return {
    get: (): ProfileSession | null => current,
    open(id: string): void {
      close()
      current = openSession(id, profiles.dbPath(id), profiles.dir(id), puzzleSource)
    },
    openGuest(): void {
      close()
      guestDir = mkdtempSync(join(app.getPath('temp'), 'hamle-misafir-'))
      current = openSession(GUEST_ID, ':memory:', guestDir, puzzleSource, true)
    },
    close
  }
}
export type SessionHolder = ReturnType<typeof createSessionHolder>

const delay = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

/** `account:*` IPC uçları (AccountApi'nin yerel uygulaması). */
export function registerAccountIpc(profiles: ProfileManager, sessions: SessionHolder): void {
  const withDelay = async <T>(r: AccountResult<T>): Promise<AccountResult<T>> => {
    // yanlış şifre denemelerini yavaşlat
    if (!r.ok && r.error === 'wrongPassword') await delay(FAIL_DELAY_MS)
    return r
  }

  ipcMain.handle('account:list', (): ProfileSummary[] => profiles.list())

  ipcMain.handle('account:current', (): CurrentProfile | null => {
    const s = sessions.get()
    if (!s) return null
    if (s.guest) return { id: s.id, kind: 'guest', name: '', avatar: 'p-slate', hasPassword: false, guest: true }
    const p = profiles.get(s.id)
    if (!p) return null
    return { id: p.id, kind: p.kind, name: p.name, avatar: p.avatar, hasPassword: p.hasPassword, guest: false }
  })

  ipcMain.handle('account:create', (_e, input: ProfileInput) => profiles.create(input))

  ipcMain.handle('account:signIn', async (_e, id: unknown, password: unknown) => {
    if (typeof id !== 'string') return { ok: false, error: 'notFound' }
    const r = profiles.authorize(id, typeof password === 'string' ? password : undefined)
    if (r.ok) {
      try {
        sessions.open(id)
      } catch {
        return { ok: false, error: 'io' }
      }
    }
    return withDelay(r)
  })

  ipcMain.handle('account:guest', (): AccountResult => {
    sessions.openGuest()
    return { ok: true, value: undefined }
  })

  ipcMain.handle('account:saveGuest', (_e, input: ProfileInput): AccountResult<ProfileSummary> => {
    const s = sessions.get()
    if (!s?.guest) return { ok: false, error: 'notFound' }
    const created = profiles.create(input)
    if (!created.ok) return created
    try {
      s.db.prepare('VACUUM INTO ?').run(profiles.dbPath(created.value.id))
      profiles.authorize(created.value.id, input.password)
      sessions.open(created.value.id)
    } catch {
      return { ok: false, error: 'io' }
    }
    return created
  })

  ipcMain.handle('account:signOut', () => sessions.close())

  ipcMain.handle('account:update', (_e, id: unknown, patch: { name?: string; avatar?: AvatarId }) =>
    typeof id === 'string' && patch && typeof patch === 'object' ? profiles.update(id, patch) : { ok: false, error: 'notFound' }
  )

  ipcMain.handle('account:setPassword', async (_e, id: unknown, cur: unknown, next: unknown) => {
    if (typeof id !== 'string') return { ok: false, error: 'notFound' }
    const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined)
    return withDelay(profiles.setPassword(id, str(cur), str(next)))
  })

  ipcMain.handle('account:verify', async (_e, id: unknown, password: unknown) =>
    typeof id === 'string' ? withDelay(profiles.verify(id, typeof password === 'string' ? password : undefined)) : { ok: false, error: 'notFound' }
  )

  ipcMain.handle('account:remove', async (_e, id: unknown, password: unknown) => {
    if (typeof id !== 'string') return { ok: false, error: 'notFound' }
    // açık profil siliniyorsa önce veritabanını kapat (Windows dosya kilidi)
    const wasCurrent = sessions.get()?.id === id
    const check = profiles.get(id)
    if (!check) return { ok: false, error: 'notFound' }
    if (wasCurrent) sessions.close()
    const r = profiles.remove(id, typeof password === 'string' ? password : undefined)
    if (!r.ok && wasCurrent) sessions.open(id) // yanlış şifre: oturumu geri aç
    return withDelay(r)
  })

  ipcMain.handle('account:prefs', (): AppPrefs => profiles.prefs())
  ipcMain.handle('account:setPrefs', (_e, patch: Partial<AppPrefs>) => {
    if (patch && typeof patch === 'object') profiles.setPrefs(patch)
  })

  ipcMain.handle('account:systemHints', () => {
    let userName = ''
    try {
      userName = userInfo().username
    } catch {
      /* yoksay */
    }
    return { userName, locale: app.getLocale() }
  })
}
