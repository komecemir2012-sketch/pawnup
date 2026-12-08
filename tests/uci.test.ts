import { describe, expect, it } from 'vitest'
import { parseBestMove, parseInfo, parseOption } from '../src/renderer/src/engine/uci'
import { formatScore, scoreToCp, toWhitePov, winPercent, winPercentFromCp } from '../src/shared/evaluation'

describe('UCI ayrıştırma', () => {
  it('MultiPV info satırı', () => {
    const i = parseInfo(
      'info depth 12 seldepth 19 multipv 2 score cp -31 nodes 70353 nps 281412 hashfull 25 time 250 pv d2d4 d7d5 c2c4'
    )!
    expect(i.depth).toBe(12)
    expect(i.multipv).toBe(2)
    expect(i.score).toEqual({ type: 'cp', value: -31 })
    expect(i.pv).toEqual(['d2d4', 'd7d5', 'c2c4'])
    expect(i.nps).toBe(281412)
  })

  it('mat skoru ve sınır (bound)', () => {
    expect(parseInfo('info depth 5 multipv 1 score mate -2 pv e1e2')!.score).toEqual({ type: 'mate', value: -2 })
    expect(parseInfo('info depth 9 score cp 40 lowerbound nodes 10 pv e2e4')!.bound).toBe('lower')
  })

  it('info string ve currmove satırları', () => {
    expect(parseInfo('info string NNUE evaluation using nn-xyz.nnue')).toBeNull()
    const c = parseInfo('info depth 10 currmove e2e4 currmovenumber 1')!
    expect(c.pv).toEqual([])
    expect(c.score).toBeUndefined()
  })

  it('bestmove', () => {
    expect(parseBestMove('bestmove e2e4 ponder e7e5')).toEqual({ bestmove: 'e2e4', ponder: 'e7e5' })
    expect(parseBestMove('bestmove (none)')).toEqual({ bestmove: null })
    expect(parseBestMove('info depth 1')).toBeNull()
  })

  it('option satırı', () => {
    expect(parseOption('option name UCI_Elo type spin default 1320 min 1320 max 3190')).toEqual({
      name: 'UCI_Elo',
      type: 'spin',
      default: '1320',
      min: 1320,
      max: 3190
    })
    expect(parseOption('option name Skill Level type spin default 20 min 0 max 20')!.name).toBe('Skill Level')
  })
})

describe('Değerlendirme yardımcıları', () => {
  it('mat skorları sıralanabilir cp değerine çevrilir', () => {
    expect(scoreToCp({ type: 'mate', value: 1 })).toBeGreaterThan(scoreToCp({ type: 'mate', value: 3 }))
    expect(scoreToCp({ type: 'mate', value: 3 })).toBeGreaterThan(scoreToCp({ type: 'cp', value: 900 }))
    expect(scoreToCp({ type: 'mate', value: -1 })).toBeLessThan(scoreToCp({ type: 'mate', value: -5 }))
  })

  it('win% formülü simetrik ve sınırlı', () => {
    expect(winPercentFromCp(0)).toBeCloseTo(50, 6)
    expect(winPercentFromCp(300) + winPercentFromCp(-300)).toBeCloseTo(100, 6)
    expect(winPercentFromCp(100)).toBeCloseTo(59.1, 0)
    expect(winPercent({ type: 'mate', value: 2 })).toBe(100)
    expect(winPercent({ type: 'mate', value: -2 })).toBe(0)
  })

  it('bakış açısı çevirme ve biçim', () => {
    expect(toWhitePov({ type: 'cp', value: 50 }, 'b')).toEqual({ type: 'cp', value: -50 })
    expect(formatScore({ type: 'cp', value: 125 })).toBe('+1.3')
    expect(formatScore({ type: 'cp', value: -40 })).toBe('-0.4')
    expect(formatScore({ type: 'mate', value: 3 })).toBe('M3')
    expect(formatScore({ type: 'mate', value: -2 })).toBe('-M2')
  })
})
