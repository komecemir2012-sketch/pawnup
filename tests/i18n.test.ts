import { describe, expect, it } from 'vitest'
import { en } from '../src/renderer/src/i18n/en'
import { tr } from '../src/renderer/src/i18n/tr'

describe('i18n sözlükleri', () => {
  it('İngilizce sözlük Türkçedeki tüm anahtarları içerir ve boş değer yok', () => {
    const trKeys = Object.keys(tr).sort()
    expect(Object.keys(en).sort()).toEqual(trKeys)
    for (const k of trKeys) {
      expect((tr as Record<string, string>)[k].trim().length, k).toBeGreaterThan(0)
      expect((en as Record<string, string>)[k].trim().length, k).toBeGreaterThan(0)
    }
  })

  it('yer tutucular iki dilde aynı', () => {
    const ph = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort()
    for (const k of Object.keys(tr) as (keyof typeof tr)[]) {
      expect(ph(en[k]), k).toEqual(ph(tr[k]))
    }
  })
})
