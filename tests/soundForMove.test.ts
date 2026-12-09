import { describe, expect, it } from 'vitest'
import { soundForMove } from '../src/renderer/src/lib/soundSynth'

describe('hamle sesi seçimi', () => {
  it('mat, şah, terfi, alma, rok ve normal hamle ayrı sesler', () => {
    expect(soundForMove({ san: 'Qxf7#', captured: 'p', flags: 'c' })).toBe('mate')
    expect(soundForMove({ san: 'Bb5+', flags: 'n' })).toBe('check')
    expect(soundForMove({ san: 'e8=Q', flags: 'p', promotion: 'q' })).toBe('promote')
    expect(soundForMove({ san: 'Nxe5', captured: 'p', flags: 'c' })).toBe('capture')
    expect(soundForMove({ san: 'O-O', flags: 'k' })).toBe('castle')
    expect(soundForMove({ san: 'Nf3', flags: 'n' })).toBe('move')
  })
})
