import { describe, expect, it } from 'vitest'
import { ARROW_MIN_DEPTH, EMPTY_ARROW, nextArrow, type ArrowState } from '../src/shared/engineArrow'

const run = (steps: [string, number][], done = false): ArrowState =>
  steps.reduce((s, [uci, depth], i) => nextArrow(s, { uci, depth }, done && i === steps.length - 1), EMPTY_ARROW)

describe('analiz oku', () => {
  it('düşük derinlikte gösterilmez', () => {
    expect(run([['g1f3', 6], ['d1b3', 10]]).uci).toBeNull()
  })
  it('yeterli derinlikte gösterilir', () => {
    expect(run([['g1f3', ARROW_MIN_DEPTH]]).uci).toBe('g1f3')
  })
  it('tek derinlikte değişen aday oku oynatmaz', () => {
    expect(run([['g1f3', 14], ['d1b3', 15], ['g1f3', 16]]).uci).toBe('g1f3')
  })
  it('yeni hamle iki derinlik boyunca en iyi kalırsa ok değişir', () => {
    expect(run([['g1f3', 14], ['d1b3', 15], ['d1b3', 16]]).uci).toBe('g1f3')
    expect(run([['g1f3', 14], ['d1b3', 15], ['d1b3', 16], ['d1b3', 17]]).uci).toBe('d1b3')
  })
  it('arama bitince son en iyi hamle gösterilir', () => {
    expect(run([['g1f3', 8], ['d1b3', 9]], true).uci).toBe('d1b3')
  })
})
