import { describe, expect, it } from 'vitest'
import { en } from '../src/renderer/src/i18n/en'
import { tr } from '../src/renderer/src/i18n/tr'

// Türkçe ana dildir; İngilizce isteğe bağlıdır (eksik anahtar Türkçeye düşer).
describe('i18n sözlükleri', () => {
  it('Türkçede boş değer yok; İngilizcede Türkçede olmayan anahtar yok', () => {
    for (const [k, v] of Object.entries(tr)) expect(v.trim().length, k).toBeGreaterThan(0)
    for (const k of Object.keys(en)) expect(k in tr, k).toBe(true)
  })

  it('yer tutucular iki dilde aynı', () => {
    const ph = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort()
    for (const [k, v] of Object.entries(en) as [keyof typeof tr, string][]) {
      expect(ph(v), k).toEqual(ph(tr[k]))
    }
  })
})
