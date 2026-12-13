/** Haftalık lig kuralları (SQL league_rollover ile aynı kurallar) */
import { describe, expect, it } from 'vitest'
import {
  demoteCount,
  leagueWeek,
  MAX_TIER,
  msUntilWeekEnd,
  nextTier,
  promoteCount,
  rankMembers,
  tierName,
  zoneOf
} from '../supabase/functions/_shared/leagues'

describe('haftalık lig', () => {
  it('yükselme / düşme sayıları grup büyüklüğüne göre', () => {
    expect(promoteCount(0)).toBe(0)
    expect(promoteCount(1)).toBe(1)
    expect(promoteCount(9)).toBe(3)
    expect(promoteCount(30)).toBe(5)
    expect(demoteCount(5)).toBe(0)
    expect(demoteCount(6)).toBe(2)
    expect(demoteCount(30)).toBe(5)
  })

  it('bölgeler: puansız yükselmez, en üst kademe yükselmez, en alt düşmez', () => {
    expect(zoneOf(1, 30, 2, 10)).toBe('up')
    expect(zoneOf(1, 30, 2, 0)).toBe('stay')
    expect(zoneOf(1, 30, MAX_TIER, 10)).toBe('stay')
    expect(zoneOf(30, 30, 2, 0)).toBe('down')
    expect(zoneOf(26, 30, 2, 3)).toBe('down')
    expect(zoneOf(25, 30, 2, 3)).toBe('stay')
    expect(zoneOf(30, 30, 0, 0)).toBe('stay')
    // küçük grupta yükselme ile düşme çakışmaz
    expect(zoneOf(1, 1, 1, 0)).toBe('stay')
    expect(zoneOf(2, 6, 1, 3)).toBe('up')
    expect(zoneOf(5, 6, 1, 3)).toBe('down')
  })

  it('kademe sınırları', () => {
    expect(nextTier(0, 'down')).toBe(0)
    expect(nextTier(MAX_TIER, 'up')).toBe(MAX_TIER)
    expect(nextTier(2, 'up')).toBe(3)
    expect(tierName(-3)).toBe('bronze')
    expect(tierName(99)).toBe('champion')
  })

  it('sıralama: puan, galibiyet, önce katılan', () => {
    const r = rankMembers([
      { userId: 'a', points: 6, wins: 2, joinedAt: '2026-12-08T10:00:00Z' },
      { userId: 'b', points: 6, wins: 1, joinedAt: '2026-12-08T09:00:00Z' },
      { userId: 'c', points: 9, wins: 3, joinedAt: '2026-12-09T09:00:00Z' },
      { userId: 'd', points: 6, wins: 2, joinedAt: '2026-12-08T08:00:00Z' }
    ])
    expect(r.map((m) => m.userId)).toEqual(['c', 'd', 'a', 'b'])
  })

  it('hafta Pazartesi 00:00 İstanbul saatinde başlar', () => {
    // 2026-12-13 Pazar 20:00 UTC = Pazar 23:00 İstanbul → hafta 7 Aralık
    expect(leagueWeek(Date.parse('2026-12-13T20:00:00Z'))).toBe('2026-12-07')
    // 2026-12-13 Pazar 21:30 UTC = Pazartesi 00:30 İstanbul → yeni hafta
    expect(leagueWeek(Date.parse('2026-12-13T21:30:00Z'))).toBe('2026-12-14')
    expect(msUntilWeekEnd(Date.parse('2026-12-13T20:00:00Z'))).toBe(3_600_000)
  })
})
