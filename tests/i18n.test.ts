import { beforeAll, describe, expect, it } from 'vitest'
import { DE } from '../src/shared/i18n/content/de'
import { EN } from '../src/shared/i18n/content/en'
import { collectContentStrings } from '../src/shared/i18n/collect'
import { contentKey, loadContentCatalog, localize, tx, txComments } from '../src/shared/i18n/content'
import { LESSONS } from '../src/shared/data/lessons'
import { de } from '../src/renderer/src/i18n/de'
import { en } from '../src/renderer/src/i18n/en'
import { tr } from '../src/renderer/src/i18n/tr'

beforeAll(async () => {
  await Promise.all([loadContentCatalog('en'), loadContentCatalog('de')])
})

const ph = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort()

// Arayüz sözlükleri: Türkçe kaynak; İngilizce ve Almanca tam (tip de bunu zorlar).
describe('i18n sözlükleri', () => {
  it('hiçbir dilde boş değer ya da fazla anahtar yok', () => {
    for (const [name, d] of [['tr', tr], ['en', en], ['de', de]] as const) {
      for (const [k, v] of Object.entries(d)) {
        expect(v.trim().length, `${name}:${k}`).toBeGreaterThan(0)
        expect(k in tr, `${name}:${k}`).toBe(true)
      }
    }
    for (const k of Object.keys(tr)) {
      expect(k in en, `en:${k}`).toBe(true)
      expect(k in de, `de:${k}`).toBe(true)
    }
  })

  it('yer tutucular üç dilde aynı', () => {
    for (const k of Object.keys(tr) as (keyof typeof tr)[]) {
      expect(ph(en[k]), `en:${k}`).toEqual(ph(tr[k]))
      expect(ph(de[k]), `de:${k}`).toEqual(ph(tr[k]))
    }
  })
})

// İçerik kataloğu: her Türkçe içerik metninin İngilizce ve Almanca çevirisi var, katalogda artık anahtar yok.
describe('içerik çevirisi', () => {
  const keys = new Set(collectContentStrings().map((s) => s.key))

  for (const [name, cat] of [['en', EN], ['de', DE]] as const) {
    it(`${name}: eksik ve artık anahtar yok`, () => {
      const missing = collectContentStrings().filter((s) => !cat[s.key]).map((s) => `${s.key} ${s.text.slice(0, 50)}`)
      expect(missing).toEqual([])
      const stale = Object.keys(cat).filter((k) => !keys.has(k))
      expect(stale).toEqual([])
      for (const [k, v] of Object.entries(cat)) expect(v.trim().length, k).toBeGreaterThan(0)
    })
  }

  it('anahtar boşluklara duyarsız, çeviri yoksa kaynak döner', () => {
    expect(contentKey('a  b\n c')).toBe(contentKey('a b c'))
    expect(tx('Kullanıcının kendi notu', 'en')).toBe('Kullanıcının kendi notu')
    expect(tx('Çatal nedir?', 'tr')).toBe('Çatal nedir?')
    expect(tx('Çatal nedir?', 'en')).toBe('What is a fork?')
  })

  it('hamle yorumları çevrilir, hamleler korunur', () => {
    expect(txComments('1.e4 {Çatal nedir?} e5', 'de')).toBe('1.e4 {Was ist eine Gabel?} e5')
  })

  it('localize kimlik ve FEN gibi alanlara dokunmaz, sonucu önbellekler', () => {
    const l = LESSONS[0]
    const a = localize(l, 'en')
    expect(a.id).toBe(l.id)
    expect(a.title).not.toBe(l.title)
    expect(localize(l, 'en')).toBe(a)
    expect(localize(l, 'tr')).toBe(l)
  })
})

describe('hamle gösterimi', () => {
  it('taş harfleri dile göre, simge modunda ♘; rok ve kareler aynen', async () => {
    const { formatSan } = await import('../src/shared/notation')
    expect(formatSan('1.e4 e5 2.Nf3 Nc6 3.Bb5', 'tr', 'letters')).toBe('1.e4 e5 2.Af3 Ac6 3.Fb5')
    expect(formatSan('Qxh7#', 'de', 'letters')).toBe('Dxh7#')
    expect(formatSan('exd8=Q+', 'de', 'letters')).toBe('exd8=D+')
    expect(formatSan('Kxe2', 'tr', 'letters')).toBe('Şxe2')
    expect(formatSan('Rae1', 'en', 'letters')).toBe('Rae1')
    expect(formatSan('Nbd7', 'en', 'figurine')).toBe('♘bd7')
    expect(formatSan('O-O-O', 'de', 'figurine')).toBe('O-O-O')
  })
})

describe('bulmaca temaları', () => {
  it('her temanın Almanca adı ve açıklaması var', async () => {
    const { readFileSync } = await import('node:fs')
    const { THEMES_DE } = await import('../src/renderer/src/features/puzzles/themesDe')
    const keys = [...readFileSync('src/renderer/src/features/puzzles/themes.ts', 'utf8').matchAll(/^  (\w+): \{/gm)].map((m) => m[1])
    expect(keys.length).toBeGreaterThan(50)
    for (const k of keys) {
      expect(THEMES_DE[k]?.[0], k).toBeTruthy()
      expect(THEMES_DE[k]?.[1], k).toBeTruthy()
    }
    expect(Object.keys(THEMES_DE).filter((k) => !keys.includes(k))).toEqual([])
  })
})
