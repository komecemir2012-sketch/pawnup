import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { classifyOpening, detectOpening, epdOf, openingAt, openingEntries, openingNameTr } from '../src/shared/openings'

const uciOf = (sans: string): string[] => {
  const c = new Chess()
  return sans.split(' ').map((s) => {
    const m = c.move(s)
    return m.from + m.to + (m.promotion ?? '')
  })
}

describe('açılış veritabanı (Lichess chess-openings, CC0)', () => {
  it('binlerce açılış içerir ve her satır yasal, EPD tutarlı', () => {
    const all = openingEntries()
    expect(all.length).toBeGreaterThan(3000)
    for (const e of all) {
      const c = new Chess()
      for (const u of e.uci) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
      expect(epdOf(c.fen()), `${e.eco} ${e.name}`).toBe(e.epd)
      expect(e.eco).toMatch(/^[A-E]\d\d$/)
    }
  })

  it('Najdorf adını ve kitap uzunluğunu bulur', () => {
    const moves = uciOf('e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Qf3 Qc7')
    const m = detectOpening(null, moves)
    expect(m?.name).toContain('Najdorf')
    expect(m?.eco).toBe('B90')
    const c = new Chess()
    const fens = moves.map((u) => {
      c.move({ from: u.slice(0, 2), to: u.slice(2, 4) })
      return c.fen()
    })
    const { bookPlies } = classifyOpening(null, moves, fens)
    expect(bookPlies).toBeGreaterThanOrEqual(10)
    expect(bookPlies).toBeLessThan(12)
  })

  it('transpozisyonla aynı pozisyona varan oyun aynı adı alır', () => {
    const a = detectOpening(null, uciOf('d4 d5 c4 e6 Nc3 Nf6'))
    const b = detectOpening(null, uciOf('c4 e6 Nc3 d5 d4 Nf6'))
    expect(a?.name).toBeTruthy()
    expect(b?.name).toBe(a?.name)
  })

  it('standart olmayan başlangıçta açılış aranmaz', () => {
    const fen = '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1'
    expect(detectOpening(fen, ['e2e4'])).toBeNull()
  })

  it('pozisyondan açılış', () => {
    const c = new Chess()
    c.move('e4')
    c.move('e5')
    expect(openingAt(c.fen())?.name).toBe("King's Pawn Game")
  })

  it('Türkçe ad çevirisi', () => {
    expect(openingNameTr('Sicilian Defense: Najdorf Variation')).toBe('Sicilya Savunması: Najdorf Varyantı')
    expect(openingNameTr("Queen's Gambit Declined: Exchange Variation")).toBe('Vezir Gambiti Reddi: Değişim Varyantı')
    expect(openingNameTr('Italian Game: Two Knights Defense')).toBe('İtalyan Oyunu: İki At Savunması')
  })
})
