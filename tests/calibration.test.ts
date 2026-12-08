import { describe, expect, it } from 'vitest'
import {
  engineOptionsFor,
  humanDelayMs,
  SKILL_TABLE,
  strengthFor,
  thinkBudgetMs
} from '../src/renderer/src/engine/calibration'

describe('ELO kalibrasyonu', () => {
  it('1320 altında skill rejimi, üstünde UCI_Elo rejimi', () => {
    expect(strengthFor(400).mode).toBe('skill')
    expect(strengthFor(1300).mode).toBe('skill')
    expect(strengthFor(1320).mode).toBe('limit')
    expect(strengthFor(2400).uciElo).toBe(2400)
    expect(engineOptionsFor(strengthFor(2000))).toMatchObject({ UCI_LimitStrength: true, UCI_Elo: 2000 })
    expect(engineOptionsFor(strengthFor(800))).toMatchObject({ UCI_LimitStrength: false, 'Skill Level': 2 })
  })

  it('aralık dışı değerler kırpılır', () => {
    expect(strengthFor(100).elo).toBe(400)
    expect(strengthFor(5000).elo).toBe(3000)
  })

  it('tablo satırlarını aynen döndürür', () => {
    for (const [elo, skill, depth, movetime, multipv, errorProb] of SKILL_TABLE) {
      const p = strengthFor(elo)
      expect(p.skillLevel).toBe(skill)
      expect(p.depth).toBe(depth)
      expect(p.movetimeMs).toBe(movetime)
      expect(p.multipv).toBe(multipv)
      expect(p.errorProb).toBeCloseTo(errorProb, 6)
    }
  })

  it('ELO arttıkça bot monoton olarak güçlenir', () => {
    let prev = strengthFor(400)
    for (let elo = 450; elo < 1320; elo += 50) {
      const p = strengthFor(elo)
      expect(p.errorProb).toBeLessThanOrEqual(prev.errorProb)
      expect(p.randomMoveProb).toBeLessThanOrEqual(prev.randomMoveProb)
      expect(p.maxLossCp).toBeLessThanOrEqual(prev.maxLossCp)
      expect(p.skillLevel).toBeGreaterThanOrEqual(prev.skillLevel)
      expect(p.depth!).toBeGreaterThanOrEqual(prev.depth!)
      prev = p
    }
    let prevTime = 0
    for (let elo = 1320; elo <= 3000; elo += 100) {
      const p = strengthFor(elo)
      expect(p.movetimeMs).toBeGreaterThanOrEqual(prevTime)
      prevTime = p.movetimeMs
    }
  })

  it('motor farklı bir UCI_Elo alt sınırı bildirirse ona uyar', () => {
    expect(strengthFor(1400, 1500).mode).toBe('skill')
  })

  it('saat varken düşünme süresi kalan zamana göre kısalır', () => {
    expect(thinkBudgetMs(1000, null)).toBe(1000)
    expect(thinkBudgetMs(1000, { remainingMs: 10_000, incrementMs: 0 })).toBe(250)
    expect(thinkBudgetMs(1000, { remainingMs: 100, incrementMs: 0 })).toBe(40)
  })

  it('zaman sıkıntısında insan benzeri bekleme yapılmaz', () => {
    expect(humanDelayMs(() => 0.5, { remainingMs: 5_000 })).toBe(0)
    expect(humanDelayMs(() => 0.5, null)).toBeGreaterThan(400)
  })
})
