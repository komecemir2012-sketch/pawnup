import Database from 'better-sqlite3'
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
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
  type ProfileInput,
  type ProfileSummary
} from '../shared/account'

/**
 * Yerel profil kaydı (Electron'dan bağımsız, testli).
 *
 * Klasör düzeni (kök = Electron userData):
 *   profiles.json                 → profil listesi + uygulama tercihleri
 *   profiles/<id>/hamle.db        → o profilin tüm verisi (puan, oyunlar, ayarlar, açılış ilerlemesi …)
 *   profiles/<id>/backups/        → o profilin otomatik güvenlik kopyaları
 *
 * Şifre düz metin saklanmaz: scrypt (N=2^14, r=8, p=1, 32 bayt) + profil başına rastgele 16 baytlık tuz.
 */
interface StoredPassword {
  algo: 'scrypt'
  N: number
  r: number
  p: number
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
}
interface Registry {
  version: 1
  profiles: StoredProfile[]
  prefs: AppPrefs
}

const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 32 }

export function hashPassword(password: string, salt = randomBytes(16)): StoredPassword {
  const hash = scryptSync(password.normalize('NFC'), salt, SCRYPT.keylen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p })
  return { algo: 'scrypt', N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p, salt: salt.toString('base64'), hash: hash.toString('base64') }
}

export function verifyPassword(password: string, stored: StoredPassword): boolean {
  const expected = Buffer.from(stored.hash, 'base64')
  const actual = scryptSync(password.normalize('NFC'), Buffer.from(stored.salt, 'base64'), expected.length, {
    N: stored.N,
    r: stored.r,
    p: stored.p
  })
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

const validPassword = (v: unknown): v is string =>
  typeof v === 'string' && v.length >= PASSWORD_MIN && v.length <= PASSWORD_MAX

const fail = (error: Extract<AccountResult, { ok: false }>['error']): { ok: false; error: typeof error } => ({ ok: false, error })

export type ProfileManager = ReturnType<typeof createProfileManager>

export function createProfileManager(root: string, opts: { legacyName?: () => string } = {}) {
  const registryFile = join(root, 'profiles.json')
  const profilesDir = join(root, 'profiles')
  let reg: Registry = load()

  function load(): Registry {
    mkdirSync(profilesDir, { recursive: true })
    if (existsSync(registryFile)) {
      try {
        const r = JSON.parse(readFileSync(registryFile, 'utf8')) as Registry
        if (r && r.version === 1 && Array.isArray(r.profiles)) {
          r.prefs = { language: r.prefs?.language ?? null, theme: r.prefs?.theme ?? null }
          return r
        }
      } catch {
        // bozuk kayıt: yedeğini bırakıp profil klasörlerinden yeniden kurulamaz; boş başlar ama dosyalar silinmez
        try {
          renameSync(registryFile, `${registryFile}.bozuk-${Date.now()}`)
        } catch {
          /* yoksay */
        }
      }
    }
    const fresh: Registry = { version: 1, profiles: [], prefs: { language: null, theme: null } }
    migrateLegacy(fresh)
    save(fresh)
    return fresh
  }

  /** Profil sisteminden önceki sürümün tek veritabanını ilk profile taşır. */
  function migrateLegacy(r: Registry): void {
    const legacy = join(root, 'hamle.db')
    if (!existsSync(legacy)) return
    let name = 'Oyuncu'
    let lang: string | null = null
    let theme: AppPrefs['theme'] = null
    try {
      const db = new Database(legacy, { readonly: true, fileMustExist: true })
      try {
        const rows = db.prepare('SELECT key, value FROM settings').all() as { key: string; value: string }[]
        for (const { key, value } of rows) {
          const v = JSON.parse(value) as unknown
          if (key === 'playerName') name = cleanName(v) ?? name
          if (key === 'language' && typeof v === 'string') lang = v
          if (key === 'theme' && (v === 'dark' || v === 'light')) theme = v
        }
      } finally {
        db.close()
      }
    } catch {
      name = opts.legacyName?.() ?? name
    }
    const id = randomUUID()
    const dir = join(profilesDir, id)
    mkdirSync(dir, { recursive: true })
    for (const suffix of ['', '-wal', '-shm']) {
      if (existsSync(legacy + suffix)) renameSync(legacy + suffix, join(dir, 'hamle.db' + suffix))
    }
    if (existsSync(join(root, 'backups'))) renameSync(join(root, 'backups'), join(dir, 'backups'))
    const now = Date.now()
    r.profiles.push({ id, kind: 'local', name, avatar: DEFAULT_AVATAR, createdAt: now, lastUsedAt: now })
    r.prefs = { language: lang, theme }
  }

  function save(r: Registry = reg): void {
    const tmp = `${registryFile}.tmp`
    writeFileSync(tmp, JSON.stringify(r, null, 2), 'utf8')
    renameSync(tmp, registryFile)
  }

  const find = (id: unknown): StoredProfile | undefined =>
    typeof id === 'string' ? reg.profiles.find((p) => p.id === id) : undefined

  const nameTaken = (name: string, except?: string): boolean =>
    reg.profiles.some((p) => p.id !== except && p.name.toLocaleLowerCase('tr') === name.toLocaleLowerCase('tr'))

  function readRating(id: string): number | null {
    const file = join(profilesDir, id, 'hamle.db')
    if (!existsSync(file)) return null
    try {
      const db = new Database(file, { readonly: true, fileMustExist: true })
      try {
        const row = db.prepare("SELECT rating FROM ratings WHERE kind = 'game'").get() as { rating: number } | undefined
        return row ? Math.round(row.rating) : null
      } finally {
        db.close()
      }
    } catch {
      return null
    }
  }

  function summary(p: StoredProfile, withRating = true): ProfileSummary {
    return {
      id: p.id,
      kind: p.kind,
      name: p.name,
      avatar: p.avatar,
      hasPassword: !!p.password,
      createdAt: p.createdAt,
      lastUsedAt: p.lastUsedAt,
      rating: withRating ? readRating(p.id) : null
    }
  }

  function validateInput(input: ProfileInput, except?: string): AccountResult<{ name: string; avatar: AvatarId; password?: StoredPassword }> {
    const name = cleanName(input?.name)
    if (!name) return fail('name')
    if (nameTaken(name, except)) return fail('nameTaken')
    const avatar = isAvatarId(input.avatar) ? input.avatar : DEFAULT_AVATAR
    if (input.password !== undefined && input.password !== '' && !validPassword(input.password)) return fail('password')
    return { ok: true, value: { name, avatar, password: input.password ? hashPassword(input.password) : undefined } }
  }

  return {
    dir: (id: string): string => join(profilesDir, id),
    dbPath: (id: string): string => join(profilesDir, id, 'hamle.db'),

    list(): ProfileSummary[] {
      return [...reg.profiles].sort((a, b) => b.lastUsedAt - a.lastUsedAt).map((p) => summary(p))
    },

    get(id: string): ProfileSummary | null {
      const p = find(id)
      return p ? summary(p, false) : null
    },

    create(input: ProfileInput): AccountResult<ProfileSummary> {
      if (reg.profiles.length >= MAX_PROFILES) return fail('limit')
      const v = validateInput(input)
      if (!v.ok) return v
      const now = Date.now()
      const p: StoredProfile = { id: randomUUID(), kind: 'local', name: v.value.name, avatar: v.value.avatar, createdAt: now, lastUsedAt: now }
      if (v.value.password) p.password = v.value.password
      try {
        mkdirSync(join(profilesDir, p.id), { recursive: true })
        reg.profiles.push(p)
        save()
      } catch {
        reg.profiles = reg.profiles.filter((x) => x.id !== p.id)
        return fail('io')
      }
      return { ok: true, value: summary(p, false) }
    },

    /** Şifreyi doğrular ve "son kullanım"ı günceller; veritabanını açmak çağırana kalır. */
    authorize(id: string, password?: string): AccountResult {
      const p = find(id)
      if (!p) return fail('notFound')
      if (p.password && (typeof password !== 'string' || !verifyPassword(password, p.password))) return fail('wrongPassword')
      p.lastUsedAt = Date.now()
      save()
      return { ok: true, value: undefined }
    },

    verify(id: string, password?: string): AccountResult {
      const p = find(id)
      if (!p) return fail('notFound')
      if (p.password && (typeof password !== 'string' || !verifyPassword(password, p.password))) return fail('wrongPassword')
      return { ok: true, value: undefined }
    },

    update(id: string, patch: { name?: string; avatar?: AvatarId }): AccountResult {
      const p = find(id)
      if (!p) return fail('notFound')
      if (patch.name !== undefined) {
        const name = cleanName(patch.name)
        if (!name) return fail('name')
        if (nameTaken(name, id)) return fail('nameTaken')
        p.name = name
      }
      if (patch.avatar !== undefined) {
        if (!isAvatarId(patch.avatar)) return fail('name')
        p.avatar = patch.avatar
      }
      save()
      return { ok: true, value: undefined }
    },

    setPassword(id: string, current: string | undefined, next: string | undefined): AccountResult {
      const p = find(id)
      if (!p) return fail('notFound')
      if (p.password && (typeof current !== 'string' || !verifyPassword(current, p.password))) return fail('wrongPassword')
      if (next === undefined || next === '') delete p.password
      else if (!validPassword(next)) return fail('password')
      else p.password = hashPassword(next)
      save()
      return { ok: true, value: undefined }
    },

    remove(id: string, password?: string): AccountResult {
      const p = find(id)
      if (!p) return fail('notFound')
      if (p.password && (typeof password !== 'string' || !verifyPassword(password, p.password))) return fail('wrongPassword')
      reg.profiles = reg.profiles.filter((x) => x.id !== id)
      save()
      try {
        rmSync(join(profilesDir, id), { recursive: true, force: true })
      } catch {
        // dosya kilitliyse klasör kalır; profil listeden yine de kalkar
      }
      return { ok: true, value: undefined }
    },

    prefs(): AppPrefs {
      return { ...reg.prefs }
    },

    setPrefs(patch: Partial<AppPrefs>): void {
      if (patch.language !== undefined) reg.prefs.language = typeof patch.language === 'string' ? patch.language.slice(0, 8) : null
      if (patch.theme !== undefined) reg.prefs.theme = patch.theme === 'dark' || patch.theme === 'light' ? patch.theme : null
      save()
    },

    /** Testler için: kayıt dosyasını yeniden okur */
    reload(): void {
      reg = load()
    }
  }
}
