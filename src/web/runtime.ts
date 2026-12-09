import Database from './sqlite'
import { migrate } from '../main/db'
import { createRepo, type Repo } from '../main/repo'
import { createExtraStore, type ExtraStore } from '../main/extraStore'
import { createStatsStore, type StatsStore } from '../main/statsStore'
import { createBackupStore, type BackupStore } from '../main/backupStore'
import { createPuzzleService, type PuzzleService } from '../main/puzzleService'
import { createMyPuzzleService, type MyPuzzleService } from '../main/myPuzzles'
import { createPuzzleSource, type PuzzleSource } from '../main/puzzleDb'
import {
  cleanName,
  DEFAULT_AVATAR,
  isAvatarId,
  MAX_PROFILES,
  PASSWORD_MAX,
  PASSWORD_MIN,
  type AccountResult,
  type AppPrefs,
  type AvatarId,
  type CurrentProfile,
  type ProfileInput,
  type ProfileSummary
} from '../shared/account'
import { idb } from './idb'

/**
 * Tarayıcıdaki "ana süreç": yerel profiller ve açık profilin veritabanı. Masaüstündeki
 * `profiles.ts` + `session.ts` + `account.ts`'in karşılığıdır; veri kodu aynıdır, yalnızca depolama farklı:
 *   localStorage 'pawnup.profiles'  → profil listesi + tercihler (küçük JSON)
 *   IndexedDB  'db:<profil id>'     → o profilin SQLite dosyası (sql.js ile bellekte açılır)
 *   sessionStorage 'pawnup.session' → bu sekmede açık profil (sayfa yenilenince oturum sürsün)
 */

interface StoredPassword {
  algo: 'pbkdf2-sha256'
  iter: number
  salt: string
  hash: string
}
interface StoredProfile {
  id: string
  kind: 'local'
  name: string
  avatar: AvatarId
  createdAt: number
  lastUsedAt: number
  password?: StoredPassword
  /** liste ekranı için son bilinen oyun puanı */
  rating?: number | null
}
interface Registry {
  version: 1
  profiles: StoredProfile[]
  prefs: AppPrefs
}

export interface WebSession {
  id: string
  guest: boolean
  db: Database
  repo: Repo
  puzzles: PuzzleService
  myPuzzles: MyPuzzleService
  extra: ExtraStore
  stats: StatsStore
  backup: BackupStore
  /** bekleyen yazmayı hemen kalıcı depoya yaz */
  flush(): Promise<void>
}

const REG_KEY = 'pawnup.profiles'
const SESSION_KEY = 'pawnup.session'
export const GUEST_ID = 'guest'
const PBKDF2_ITER = 210_000
/** Yazmalar aynı görev içinde toplanır ve hemen kaydedilir: sekme kapanırken/yenilenirken kayıp olmasın. */
const SAVE_DELAY_MS = 0

const b64 = (u: Uint8Array): string => btoa(String.fromCharCode(...u))
const unb64 = (s: string): Uint8Array => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

async function pbkdf2(password: string, salt: Uint8Array, iter: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFC')), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: iter }, key, 256)
  return new Uint8Array(bits)
}
export async function hashPassword(password: string): Promise<StoredPassword> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  return { algo: 'pbkdf2-sha256', iter: PBKDF2_ITER, salt: b64(salt), hash: b64(await pbkdf2(password, salt, PBKDF2_ITER)) }
}
export async function verifyPassword(password: string, stored: StoredPassword): Promise<boolean> {
  const got = await pbkdf2(password, unb64(stored.salt), stored.iter)
  const want = unb64(stored.hash)
  if (got.length !== want.length) return false
  let diff = 0
  for (let i = 0; i < got.length; i++) diff |= got[i] ^ want[i]
  return diff === 0
}

const validPassword = (v: unknown): v is string => typeof v === 'string' && v.length >= PASSWORD_MIN && v.length <= PASSWORD_MAX
const fail = <T = void>(error: Extract<AccountResult, { ok: false }>['error']): AccountResult<T> => ({ ok: false, error })
const okv = <T>(value: T): AccountResult<T> => ({ ok: true, value })

/** Bulmaca kaynağı: ilk istekte indirilir; o zamana kadar boş kaynak gibi davranır. */
export function createLazyPuzzleSource(url: string) {
  let real: PuzzleSource | null = null
  let loading: Promise<void> | null = null
  const empty: PuzzleSource = {
    status: () => ({ available: false, count: 0, source: null, builtAt: null, themes: [], openings: [] }),
    get: () => null,
    next: () => null,
    ladder: () => [],
    themesOf: () => new Map(),
    close: () => undefined
  }
  const cur = (): PuzzleSource => real ?? empty
  const source: PuzzleSource = {
    status: () => cur().status(),
    get: (id) => cur().get(id),
    next: (req, seen) => cur().next(req, seen),
    ladder: (req, seen) => cur().ladder(req, seen),
    themesOf: (ids) => cur().themesOf(ids),
    close: () => cur().close()
  }
  return {
    source,
    ensure(): Promise<void> {
      loading ??= (async () => {
        try {
          const res = await fetch(url)
          if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`)
          const stream = res.body.pipeThrough(new DecompressionStream('gzip'))
          const data = new Uint8Array(await new Response(stream).arrayBuffer())
          real = createPuzzleSource(new Database('puzzles', { data, readonly: true }) as never)
        } catch (e) {
          console.warn('[web] bulmacalar yüklenemedi', e)
          loading = null // sonraki istekte yeniden dene
        }
      })()
      return loading
    }
  }
}

export function createRuntime(puzzleSource: PuzzleSource) {
  let reg: Registry = loadRegistry()
  let current: WebSession | null = null

  function loadRegistry(): Registry {
    try {
      const r = JSON.parse(localStorage.getItem(REG_KEY) ?? 'null') as Registry | null
      if (r && r.version === 1 && Array.isArray(r.profiles)) {
        r.prefs = { language: r.prefs?.language ?? null, theme: r.prefs?.theme ?? null }
        return r
      }
    } catch {
      /* bozuk kayıt: boş başla */
    }
    return { version: 1, profiles: [], prefs: { language: null, theme: null } }
  }
  const save = (): void => localStorage.setItem(REG_KEY, JSON.stringify(reg))
  const find = (id: unknown): StoredProfile | undefined => (typeof id === 'string' ? reg.profiles.find((p) => p.id === id) : undefined)
  const nameTaken = (name: string, except?: string): boolean =>
    reg.profiles.some((p) => p.id !== except && p.name.toLocaleLowerCase('tr') === name.toLocaleLowerCase('tr'))
  const summary = (p: StoredProfile): ProfileSummary => ({
    id: p.id,
    kind: p.kind,
    name: p.name,
    avatar: p.avatar,
    hasPassword: !!p.password,
    createdAt: p.createdAt,
    lastUsedAt: p.lastUsedAt,
    rating: p.rating ?? null
  })
  const checkPassword = async (p: StoredProfile, password: unknown): Promise<boolean> =>
    !p.password || (typeof password === 'string' && (await verifyPassword(password, p.password)))

  async function openSession(id: string, guest: boolean, fresh = false): Promise<WebSession> {
    const key = `db:${id}`
    const data = fresh ? null : ((await idb.get(key)) ?? null)
    let timer: ReturnType<typeof setTimeout> | null = null
    let pending: Promise<void> = Promise.resolve()
    const write = (): Promise<void> => {
      if (timer) clearTimeout(timer)
      timer = null
      if (!db.open) return pending
      const bytes = db.serialize()
      pending = pending.then(() => idb.set(key, bytes).then(() => undefined)).catch((e) => console.warn('[web] kayıt hatası', e))
      return pending
    }
    const db: Database = new Database(key, {
      data,
      onChange: () => {
        if (timer) clearTimeout(timer)
        timer = setTimeout(() => void write(), SAVE_DELAY_MS)
      }
    })
    db.pragma('foreign_keys = ON')
    migrate(db as never)
    const repo = createRepo(db as never)
    const s: WebSession = {
      id,
      guest,
      db,
      repo,
      puzzles: createPuzzleService(repo, puzzleSource),
      myPuzzles: createMyPuzzleService(repo),
      extra: createExtraStore(db as never),
      stats: createStatsStore(db as never, (ids) => puzzleSource.themesOf(ids)),
      backup: createBackupStore(db as never),
      flush: () => (timer ? write() : pending)
    }
    if (fresh) await write()
    return s
  }

  async function close(): Promise<void> {
    if (!current) return
    const s = current
    current = null
    await s.flush()
    if (!s.guest) {
      const p = find(s.id)
      if (p) {
        p.rating = ratingOf(s)
        save()
      }
    }
    s.db.close()
  }
  const ratingOf = (s: WebSession): number | null => {
    try {
      const r = s.db.prepare("SELECT rating FROM ratings WHERE kind = 'game'").get() as { rating: number } | undefined
      return r ? Math.round(r.rating) : null
    } catch {
      return null
    }
  }

  async function signInTo(id: string): Promise<void> {
    await close()
    current = await openSession(id, id === GUEST_ID)
    sessionStorage.setItem(SESSION_KEY, id)
  }

  return {
    get: (): WebSession | null => current,
    flush: async (): Promise<void> => {
      await current?.flush()
      if (current && !current.guest) {
        const p = find(current.id)
        if (p) {
          p.rating = ratingOf(current)
          save()
        }
      }
    },

    /** Sayfa açılışında: bu sekmede açık profil varsa onu aç. */
    /**
     * `single`: profil sistemi olmayan web sürümü — şifresiz en son profil (yoksa yeni) açılır, misafir yok.
     */
    async restore(autoProfile?: string | null, single = false): Promise<void> {
      const id = sessionStorage.getItem(SESSION_KEY)
      if (id === GUEST_ID && !single) current = await openSession(GUEST_ID, true)
      else if (id && find(id) && !(single && find(id)?.password)) current = await openSession(id, false)
      else if (autoProfile) {
        let p = reg.profiles.find((x) => x.name === autoProfile && !(single && x.password))
        if (!p && single) p = [...reg.profiles].sort((a, b) => b.lastUsedAt - a.lastUsedAt).find((x) => !x.password)
        if (!p && single && nameTaken(autoProfile)) autoProfile = `${autoProfile} ${reg.profiles.length + 1}`
        if (!p) {
          const r = await this.create({ name: autoProfile, avatar: DEFAULT_AVATAR })
          p = r.ok ? find(r.value.id) : undefined
        }
        if (p) await signInTo(p.id)
      }
    },

    list: (): ProfileSummary[] => [...reg.profiles].sort((a, b) => b.lastUsedAt - a.lastUsedAt).map(summary),

    current(): CurrentProfile | null {
      const s = current
      if (!s) return null
      if (s.guest) return { id: s.id, kind: 'guest', name: '', avatar: 'p-slate', hasPassword: false, guest: true }
      const p = find(s.id)
      return p ? { id: p.id, kind: p.kind, name: p.name, avatar: p.avatar, hasPassword: !!p.password, guest: false } : null
    },

    async create(input: ProfileInput): Promise<AccountResult<ProfileSummary>> {
      if (reg.profiles.length >= MAX_PROFILES) return fail('limit')
      const name = cleanName(input?.name)
      if (!name) return fail('name')
      if (nameTaken(name)) return fail('nameTaken')
      if (input.password !== undefined && input.password !== '' && !validPassword(input.password)) return fail('password')
      const now = Date.now()
      const p: StoredProfile = {
        id: crypto.randomUUID(),
        kind: 'local',
        name,
        avatar: isAvatarId(input.avatar) ? input.avatar : DEFAULT_AVATAR,
        createdAt: now,
        lastUsedAt: now
      }
      if (input.password) p.password = await hashPassword(input.password)
      reg.profiles.push(p)
      save()
      return okv(summary(p))
    },

    async signIn(id: unknown, password?: unknown): Promise<AccountResult> {
      const p = find(id)
      if (!p) return fail('notFound')
      if (!(await checkPassword(p, password))) return fail('wrongPassword')
      p.lastUsedAt = Date.now()
      save()
      try {
        await signInTo(p.id)
      } catch {
        return fail('io')
      }
      return okv(undefined)
    },

    async continueAsGuest(): Promise<AccountResult> {
      await close()
      current = await openSession(GUEST_ID, true, true)
      sessionStorage.setItem(SESSION_KEY, GUEST_ID)
      return okv(undefined)
    },

    async saveGuest(input: ProfileInput): Promise<AccountResult<ProfileSummary>> {
      const s = current
      if (!s?.guest) return fail('notFound')
      const created = await this.create(input)
      if (!created.ok) return created
      try {
        await s.flush()
        await idb.set(`db:${created.value.id}`, s.db.serialize())
        await close()
        await idb.remove(`db:${GUEST_ID}`)
        await signInTo(created.value.id)
      } catch {
        return fail('io')
      }
      return created
    },

    async signOut(): Promise<void> {
      const wasGuest = current?.guest
      await close()
      sessionStorage.removeItem(SESSION_KEY)
      if (wasGuest) await idb.remove(`db:${GUEST_ID}`).catch(() => undefined)
    },

    update(id: unknown, patch: { name?: string; avatar?: AvatarId }): AccountResult {
      const p = find(id)
      if (!p) return fail('notFound')
      if (patch?.name !== undefined) {
        const name = cleanName(patch.name)
        if (!name) return fail('name')
        if (nameTaken(name, p.id)) return fail('nameTaken')
        p.name = name
      }
      if (patch?.avatar !== undefined) {
        if (!isAvatarId(patch.avatar)) return fail('name')
        p.avatar = patch.avatar
      }
      save()
      return okv(undefined)
    },

    async setPassword(id: unknown, cur: unknown, next: unknown): Promise<AccountResult> {
      const p = find(id)
      if (!p) return fail('notFound')
      if (!(await checkPassword(p, cur))) return fail('wrongPassword')
      if (next === undefined || next === '') delete p.password
      else if (!validPassword(next)) return fail('password')
      else p.password = await hashPassword(next)
      save()
      return okv(undefined)
    },

    async verify(id: unknown, password?: unknown): Promise<AccountResult> {
      const p = find(id)
      if (!p) return fail('notFound')
      return (await checkPassword(p, password)) ? okv(undefined) : fail('wrongPassword')
    },

    async remove(id: unknown, password?: unknown): Promise<AccountResult> {
      const p = find(id)
      if (!p) return fail('notFound')
      if (!(await checkPassword(p, password))) return fail('wrongPassword')
      if (current?.id === p.id) {
        await close()
        sessionStorage.removeItem(SESSION_KEY)
      }
      reg.profiles = reg.profiles.filter((x) => x.id !== p.id)
      save()
      await idb.remove(`db:${p.id}`).catch(() => undefined)
      await idb.remove(`backup:${p.id}`).catch(() => undefined)
      for (const k of Object.keys(localStorage)) if (k.startsWith(`pawnup.cloud.${p.id}.`)) localStorage.removeItem(k)
      return okv(undefined)
    },

    prefs: (): AppPrefs => ({ ...reg.prefs }),
    setPrefs(patch: Partial<AppPrefs>): void {
      if (!patch || typeof patch !== 'object') return
      if (patch.language !== undefined) reg.prefs.language = typeof patch.language === 'string' ? patch.language.slice(0, 8) : null
      if (patch.theme !== undefined) reg.prefs.theme = patch.theme === 'dark' || patch.theme === 'light' ? patch.theme : null
      save()
    }
  }
}
export type WebRuntime = ReturnType<typeof createRuntime>
