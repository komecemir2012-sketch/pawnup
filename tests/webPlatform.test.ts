/** Web sürümünde açık bölümler (Emir, 2026-12-09: tarayıcıda yalnızca oyun) */
import { describe, expect, it } from 'vitest'
import { webAllows } from '../src/renderer/src/lib/platform'
import { STORE_URL } from '../src/shared/appMeta'

describe('web kilidi', () => {
  it("oyun, çevrimiçi ve ayarlar açık; profil (web'de yok) ve çalışma araçları kapalı", () => {
    for (const p of ['/play', '/online', '/online/game/abc', '/online/watch', '/online/friends', '/online/leaderboard', '/settings', '/about'])
      expect(webAllows(p)).toBe(true)
    for (const p of ['/puzzles', '/puzzles/rated', '/lessons', '/openings', '/endgames', '/analysis', '/review/3/test', '/library', '/insights', '/tools', '/report', '/playground', '/profile'])
      expect(webAllows(p)).toBe(false)
  })
  it('tadımlık: günün bulmacası ve oyun incelemesi açık (inceleme günde 1, ekranda sayılır)', () => {
    for (const p of ['/puzzles/daily', '/review/3', '/review/128']) expect(webAllows(p)).toBe(true)
    for (const p of ['/puzzles/daily/x', '/review', '/review/3/test']) expect(webAllows(p)).toBe(false)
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

describe('telefon algılama (telefonda Store düğmesi yok)', () => {
  it('Android, iPhone, iPad (masaüstü kılığında da) telefon sayılır; Windows/Mac değil', async () => {
    const { isPhoneUA } = await import('../src/renderer/src/lib/platform')
    expect(isPhoneUA('Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36')).toBe(true)
    expect(isPhoneUA('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1')).toBe(true)
    expect(isPhoneUA('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15', 5)).toBe(true)
    expect(isPhoneUA('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15', 0)).toBe(false)
    expect(isPhoneUA('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36 Edg/131')).toBe(false)
  })
})
