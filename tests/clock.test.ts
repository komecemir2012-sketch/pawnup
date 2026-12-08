import { describe, expect, it } from 'vitest'
import { createClock, flaggedSide, onMoveMade, stopClock, timeLeft } from '../src/renderer/src/chess/clock'
import { customTimeControl, pgnTimeControl, tcCategory, tcLabel, TIME_CONTROLS } from '../src/renderer/src/chess/timeControls'

describe('Satranç saati', () => {
  it('ilk hamle süre düşürmez; rakibin saatini başlatır', () => {
    let c = createClock(60_000, 2_000)
    c = onMoveMade(c, 'w', 1000)
    expect(c.running).toBe('b')
    expect(timeLeft(c, 'w', 5000)).toBe(60_000)
    expect(timeLeft(c, 'b', 4000)).toBe(57_000)
  })

  it('hamle yapan taraftan geçen süre düşer ve artış eklenir', () => {
    let c = createClock(60_000, 2_000)
    c = onMoveMade(c, 'w', 0) // siyahın saati 0'da başladı
    c = onMoveMade(c, 'b', 10_000) // siyah 10 sn düşündü
    expect(c.remaining.b).toBe(52_000) // 60 − 10 + 2
    expect(c.running).toBe('w')
    c = onMoveMade(c, 'w', 13_000) // beyaz 3 sn düşündü
    expect(c.remaining.w).toBe(59_000)
  })

  it('süre bitince bayrak düşer', () => {
    let c = createClock(5_000, 0)
    c = onMoveMade(c, 'w', 0)
    expect(flaggedSide(c, 4_999)).toBeNull()
    expect(flaggedSide(c, 5_000)).toBe('b')
    expect(timeLeft(c, 'b', 9_000)).toBe(0)
  })

  it('durdurulan saat değişmez', () => {
    let c = createClock(60_000, 0)
    c = onMoveMade(c, 'w', 0)
    c = stopClock(c, 2_000)
    expect(c.running).toBeNull()
    expect(timeLeft(c, 'b', 100_000)).toBe(58_000)
    expect(flaggedSide(c, 1e9)).toBeNull()
  })

  it('süre kontrolleri listesi ve etiketler', () => {
    expect(TIME_CONTROLS.map((t) => t.id)).toEqual(['none', '1+0', '3+0', '3+2', '5+0', '10+0', '15+10', '30+0'])
    const tc = customTimeControl(7, 3)
    expect(tcLabel(tc)).toBe('7+3')
    expect(pgnTimeControl(tc)).toBe('420+3')
    expect(pgnTimeControl(TIME_CONTROLS[0])).toBe('-')
    expect(tcCategory(TIME_CONTROLS[1])).toBe('bullet')
    expect(tcCategory(TIME_CONTROLS[3])).toBe('blitz')
    expect(tcCategory(TIME_CONTROLS[5])).toBe('rapid')
    expect(tcCategory(TIME_CONTROLS[7])).toBe('classical')
  })
})
