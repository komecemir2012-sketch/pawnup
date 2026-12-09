/** Web sürümünde açık bölümler (Emir, 2026-12-09: tarayıcıda yalnızca oyun) */
import { describe, expect, it } from 'vitest'
import { webAllows } from '../src/renderer/src/lib/platform'
import { STORE_URL } from '../src/shared/appMeta'

describe('web kilidi', () => {
  it("oyun, çevrimiçi ve ayarlar açık; profil (web'de yok) ve çalışma araçları kapalı", () => {
    for (const p of ['/play', '/online', '/online/game/abc', '/online/watch', '/settings', '/about']) expect(webAllows(p)).toBe(true)
    for (const p of ['/puzzles', '/puzzles/rated', '/lessons', '/openings', '/endgames', '/analysis', '/review/3', '/library', '/insights', '/tools', '/report', '/playground', '/profile'])
      expect(webAllows(p)).toBe(false)
  })
  it('Store bağlantısı ürün sayfasına gider', () => {
    expect(STORE_URL).toBe('https://apps.microsoft.com/detail/9PMF2GCRSSBM')
  })
})

describe('misafir adı', () => {
  it('Misafir_/Guest_/Gast_ + 5 rakam tanınır, diğerleri olduğu gibi kalır', async () => {
    const { guestNumber } = await import('../src/renderer/src/features/online/parts')
    expect(guestNumber('Misafir_48213')).toBe('48213')
    expect(guestNumber('Gast_00001')).toBe('00001')
    expect(guestNumber('Guest_12345')).toBe('12345')
    expect(guestNumber('Guest_123')).toBeNull()
    expect(guestNumber('emir_k')).toBeNull()
    expect(guestNumber(null)).toBeNull()
  })
})
