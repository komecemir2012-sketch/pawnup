import { describe, expect, it } from 'vitest'
import { ageRd, rateGame, rateSingle, seedRating } from '../supabase/functions/_shared/glicko1'

describe('Glicko-1 (chess.com gibi)', () => {
  it("Glickman'ın makalesindeki örnek (1500/200, üç rakip)", () => {
    // Makale: r' ≈ 1464, RD' ≈ 151.4 (üç oyun tek dönemde). Burada tek tek işlediğimiz için yön ve büyüklük denetlenir.
    let me = { rating: 1500, rd: 200 }
    me = rateSingle(me, { rating: 1400, rd: 30 }, 1)
    me = rateSingle(me, { rating: 1550, rd: 100 }, 0)
    me = rateSingle(me, { rating: 1700, rd: 300 }, 0)
    expect(me.rating).toBeGreaterThan(1440)
    expect(me.rating).toBeLessThan(1480)
    expect(me.rd).toBeLessThan(160)
  })

  it('eşit puanda kazanan alır, kaybeden verir; beraberlikte değişmez', () => {
    const a = { rating: 800, rd: 60 }
    const r = rateGame(a, a, '1-0')
    expect(r.whiteDelta).toBeGreaterThan(5)
    expect(r.blackDelta).toBeCloseTo(-r.whiteDelta, 5)
    expect(rateGame(a, a, '1/2-1/2').whiteDelta).toBeCloseTo(0, 5)
  })

  it('yeni oyuncunun (RD 350) puanı ilk oyunda çok oynar', () => {
    const r = rateGame({ rating: 800, rd: 350 }, { rating: 800, rd: 60 }, '1-0')
    expect(r.whiteDelta).toBeGreaterThan(100)
    expect(r.blackDelta).toBeGreaterThan(-15)
  })

  it('oynamadıkça belirsizlik artar, 350 üstüne çıkmaz', () => {
    expect(ageRd(50, 0)).toBe(50)
    expect(ageRd(50, 30)).toBeGreaterThan(100)
    expect(ageRd(50, 5000)).toBe(350)
  })

  it('yeni türün ilk puanı en yakın oynanmış türden', () => {
    expect(seedRating('rapid', {}, 800)).toBe(800)
    expect(seedRating('rapid', { blitz: { rating: 1100, games: 3 }, bullet: { rating: 900, games: 9 } }, 800)).toBe(1100)
    expect(seedRating('rapid', { bullet: { rating: 900, games: 9 } }, 800)).toBe(900)
    expect(seedRating('blitz', { bullet: { rating: 900, games: 1 }, rapid: { rating: 1000, games: 1 } }, 800)).toBe(1000)
    expect(seedRating('bullet', { rapid: { rating: 1000, games: 0 } }, 400)).toBe(400)
  })
})
