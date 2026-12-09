import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { openDatabase } from '../src/main/db'
import { createProfileManager, hashPassword, verifyPassword } from '../src/main/profiles'
import { createRepo } from '../src/main/repo'

const dirs: string[] = []
const tmp = (): string => {
  const d = mkdtempSync(join(tmpdir(), 'hamle-prof-'))
  dirs.push(d)
  return d
}
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true })
})

describe('şifre özeti', () => {
  it('scrypt + tuz; aynı şifre farklı özet, doğrulama çalışır', () => {
    const a = hashPassword('gizli123')
    const b = hashPassword('gizli123')
    expect(a.hash).not.toBe(b.hash)
    expect(a.hash).not.toContain('gizli')
    expect(verifyPassword('gizli123', a)).toBe(true)
    expect(verifyPassword('gizli124', a)).toBe(false)
  })
})

describe('yerel profiller', () => {
  it('oluştur, listele, ad çakışması, ayrı veritabanı klasörü', () => {
    const root = tmp()
    const pm = createProfileManager(root)
    const a = pm.create({ name: '  Deniz  ', avatar: 'q-teal' })
    expect(a.ok).toBe(true)
    if (!a.ok) return
    expect(a.value.name).toBe('Deniz')
    expect(existsSync(pm.dir(a.value.id))).toBe(true)
    expect(pm.create({ name: 'deniz', avatar: 'k-violet' })).toEqual({ ok: false, error: 'nameTaken' })
    expect(pm.create({ name: '', avatar: 'k-violet' })).toEqual({ ok: false, error: 'name' })
    expect(pm.create({ name: 'Ali', avatar: 'k-violet', password: '12' })).toEqual({ ok: false, error: 'password' })
    expect(pm.list().map((p) => p.name)).toEqual(['Deniz'])
  })

  it('şifre dosyada düz metin değil; yanlış şifreyle giriş/silme reddedilir', () => {
    const root = tmp()
    const pm = createProfileManager(root)
    const r = pm.create({ name: 'Ece', avatar: 'n-rose', password: 'satranc!' })
    if (!r.ok) throw new Error('oluşturulamadı')
    const raw = readFileSync(join(root, 'profiles.json'), 'utf8')
    expect(raw).not.toContain('satranc!')
    expect(pm.list()[0].hasPassword).toBe(true)
    expect(pm.authorize(r.value.id)).toEqual({ ok: false, error: 'wrongPassword' })
    expect(pm.authorize(r.value.id, 'yanlis')).toEqual({ ok: false, error: 'wrongPassword' })
    expect(pm.authorize(r.value.id, 'satranc!').ok).toBe(true)
    expect(pm.remove(r.value.id, 'yanlis').ok).toBe(false)
    // şifre değiştir, sonra kaldır
    expect(pm.setPassword(r.value.id, 'satranc!', 'yeni-sifre').ok).toBe(true)
    expect(pm.authorize(r.value.id, 'yeni-sifre').ok).toBe(true)
    expect(pm.setPassword(r.value.id, 'yeni-sifre', '').ok).toBe(true)
    expect(pm.authorize(r.value.id).ok).toBe(true)
    expect(pm.remove(r.value.id).ok).toBe(true)
    expect(existsSync(pm.dir(r.value.id))).toBe(false)
  })

  it('her profilin verisi ayrı: puan ve ayarlar karışmaz', () => {
    const root = tmp()
    const pm = createProfileManager(root)
    const a = pm.create({ name: 'A', avatar: 'k-violet' })
    const b = pm.create({ name: 'B', avatar: 'k-violet' })
    if (!a.ok || !b.ok) throw new Error()
    const dbA = openDatabase(pm.dbPath(a.value.id))
    const dbB = openDatabase(pm.dbPath(b.value.id))
    createRepo(dbA).settingsSet('language', 'de')
    createRepo(dbA).ratingSave('game', { rating: 1700, rd: 80, vol: 0.06 }, 20, null)
    expect(createRepo(dbB).settingsGetAll().language).toBeUndefined()
    expect(createRepo(dbB).ratingGet('game').rating).not.toBe(1700)
    dbA.close()
    dbB.close()
    const list = pm.list()
    expect(list.find((p) => p.name === 'A')?.rating).toBe(1700)
  })

  it('eski tek veritabanı ilk profile taşınır (ad, dil, tema korunur)', () => {
    const root = tmp()
    const legacy = openDatabase(join(root, 'hamle.db'))
    const repo = createRepo(legacy)
    repo.settingsSet('playerName', 'Emir')
    repo.settingsSet('language', 'en')
    repo.settingsSet('theme', 'light')
    legacy.close()
    const pm = createProfileManager(root)
    const [p] = pm.list()
    expect(p.name).toBe('Emir')
    expect(pm.prefs()).toEqual({ language: 'en', theme: 'light' })
    expect(existsSync(join(root, 'hamle.db'))).toBe(false)
    expect(existsSync(pm.dbPath(p.id))).toBe(true)
    // yeniden açılınca ikinci kez taşımaz
    expect(createProfileManager(root).list()).toHaveLength(1)
  })
})
