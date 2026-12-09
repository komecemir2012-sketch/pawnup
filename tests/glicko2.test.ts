import { describe, expect, it } from 'vitest'
import { expectedScore, isProvisional, rateSingle, updateGlicko2 } from '../src/shared/rating/glicko2'

describe('Glicko-2', () => {
  it("Glickman'ın makalesindeki örneği yeniden üretir", () => {
    // Glickman (2013), "Example of the Glicko-2 system": r=1500, RD=200, σ=0.06, τ=0.5
    const out = updateGlicko2(
      { rating: 1500, rd: 200, vol: 0.06 },
      [
        { rating: 1400, rd: 30, score: 1 },
        { rating: 1550, rd: 100, score: 0 },
        { rating: 1700, rd: 300, score: 0 }
      ],
      { tau: 0.5 }
    )
    expect(out.rating).toBeCloseTo(1464.06, 1)
    expect(out.rd).toBeCloseTo(151.52, 1)
    expect(out.vol).toBeCloseTo(0.05999, 4)
  })

  it('galibiyet puanı artırır, mağlubiyet azaltır, beraberlik eşit rakipte değiştirmez', () => {
    const p = { rating: 1200, rd: 100, vol: 0.06 }
    const opp = { rating: 1200, rd: 60 }
    expect(rateSingle(p, opp, 1).rating).toBeGreaterThan(1200)
    expect(rateSingle(p, opp, 0).rating).toBeLessThan(1200)
    expect(rateSingle(p, opp, 0.5).rating).toBeCloseTo(1200, 5)
  })

  it('güçlü rakibi yenmek zayıf rakibi yenmekten çok puan kazandırır', () => {
    const p = { rating: 1000, rd: 120, vol: 0.06 }
    const vsStrong = rateSingle(p, { rating: 1400, rd: 60 }, 1).rating - 1000
    const vsWeak = rateSingle(p, { rating: 700, rd: 60 }, 1).rating - 1000
    expect(vsStrong).toBeGreaterThan(vsWeak)
  })

  it('yeni oyuncunun (RD 350) puanı hızlı hareket eder ve RD küçülür', () => {
    const p = { rating: 800, rd: 350, vol: 0.06 }
    const out = rateSingle(p, { rating: 800, rd: 60 }, 1)
    expect(out.rating - 800).toBeGreaterThan(100)
    expect(out.rd).toBeLessThan(350)
  })

  it('oyun yoksa yalnızca RD büyür; sınırlar korunur', () => {
    const out = updateGlicko2({ rating: 1500, rd: 50, vol: 0.06 }, [])
    expect(out.rating).toBe(1500)
    expect(out.rd).toBeGreaterThan(50)
    const floor = rateSingle({ rating: 110, rd: 300, vol: 0.06 }, { rating: 2500, rd: 60 }, 0)
    expect(floor.rating).toBeGreaterThanOrEqual(100)
  })

  it('beklenen skor ve geçici puan', () => {
    expect(expectedScore({ rating: 1500, rd: 50, vol: 0.06 }, { rating: 1500, rd: 50 })).toBeCloseTo(0.5, 5)
    expect(isProvisional({ rd: 200 })).toBe(true)
    expect(isProvisional({ rd: 80 })).toBe(false)
  })
})

describe('rateGame (çevrimiçi dereceli oyun)', () => {
  it('kazanan alır, kaybeden verir; eşit puanda simetrik; beraberlikte değişim küçük', async () => {
    const { rateGame } = await import('../src/shared/rating/glicko2')
    const p = { rating: 1500, rd: 200, vol: 0.06 }
    const r = rateGame(p, p, '1-0')
    expect(r.whiteDelta).toBeGreaterThan(0)
    expect(r.blackDelta).toBeLessThan(0)
    expect(r.whiteDelta).toBeCloseTo(-r.blackDelta, 6)
    const d = rateGame({ rating: 1700, rd: 80, vol: 0.06 }, { rating: 1500, rd: 80, vol: 0.06 }, '1/2-1/2')
    expect(d.whiteDelta).toBeLessThan(0)
    expect(d.blackDelta).toBeGreaterThan(0)
    expect(Math.abs(d.whiteDelta)).toBeLessThan(15)
  })
})
