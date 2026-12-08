import { describe, expect, it } from 'vitest'
import { DAY_MS, MIN_EASE, isDue, isLearned, newCard, puzzleQuality, review } from '@shared/srs'

const T0 = Date.UTC(2026, 11, 8, 12)

describe('SM-2 aralıklı tekrar', () => {
  it('yeni kart hemen vadesi gelmiş olarak başlar', () => {
    const c = newCard(T0)
    expect(c.ease).toBe(2.5)
    expect(isDue(c, T0)).toBe(true)
    expect(c.reps).toBe(0)
  })

  it('doğru cevaplarda aralık 1 → 6 → 6×EF gün olur', () => {
    let c = newCard(T0)
    c = review(c, 4, T0)
    expect(c.intervalDays).toBe(1)
    expect(c.dueAt).toBe(T0 + DAY_MS)
    c = review(c, 4, c.dueAt)
    expect(c.intervalDays).toBe(6)
    c = review(c, 4, c.dueAt)
    expect(c.intervalDays).toBe(Math.round(6 * c.ease))
    expect(c.reps).toBe(3)
  })

  it('EF formülü: q=5 artırır, q=4 değiştirmez, q=3 azaltır', () => {
    const c = newCard(T0)
    expect(review(c, 5, T0).ease).toBeCloseTo(2.6, 5)
    expect(review(c, 4, T0).ease).toBeCloseTo(2.5, 5)
    expect(review(c, 3, T0).ease).toBeCloseTo(2.36, 5)
  })

  it('yanlış cevap kartı sıfırlar: reps 0, aralık 1 gün, lapses+1, EF −0.2', () => {
    let c = newCard(T0)
    c = review(c, 5, T0)
    c = review(c, 5, c.dueAt)
    const failed = review(c, 1, c.dueAt)
    expect(failed.reps).toBe(0)
    expect(failed.intervalDays).toBe(1)
    expect(failed.lapses).toBe(1)
    expect(failed.ease).toBeCloseTo(c.ease - 0.2, 5)
  })

  it('EF hiçbir zaman 1.3 altına düşmez', () => {
    let c = newCard(T0)
    for (let i = 0; i < 20; i++) c = review(c, i % 2 === 0 ? 0 : 3, T0 + i * DAY_MS)
    expect(c.ease).toBeGreaterThanOrEqual(MIN_EASE)
  })

  it('aralık 21 günü geçince kart öğrenilmiş sayılır', () => {
    let c = newCard(T0)
    let now = T0
    while (!isLearned(c)) {
      c = review(c, 5, now)
      now = c.dueAt
    }
    expect(c.intervalDays).toBeGreaterThanOrEqual(21)
    expect(c.reps).toBeLessThanOrEqual(5)
  })

  it('bulmaca sonucu → kalite', () => {
    expect(puzzleQuality(false, 0, 5000)).toBe(1)
    expect(puzzleQuality(true, 1, 5000)).toBe(3)
    expect(puzzleQuality(true, 0, 10_000)).toBe(5)
    expect(puzzleQuality(true, 0, 60_000)).toBe(4)
  })
})
