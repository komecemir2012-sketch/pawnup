import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { BOOKS, bookLineMoves, bookMove, GAMBIT_BOOK, MAIN_BOOK } from '../src/renderer/src/engine/book'
import { seededRng } from './helpers/nodeEngine'

describe('Bot açılış kitabı', () => {
  it('her hat chess.js ile baştan sona yasal', () => {
    for (const line of [...MAIN_BOOK, ...GAMBIT_BOOK]) {
      const chess = new Chess()
      for (const san of bookLineMoves(line.moves)) {
        expect(() => chess.move(san), `${line.name}: ${san}`).not.toThrow()
      }
    }
  })

  it('yazılan SAN chess.js ile birebir aynı (kitap eşleşmesi SAN ile yapılır)', () => {
    for (const line of [...MAIN_BOOK, ...GAMBIT_BOOK]) {
      const chess = new Chess()
      for (const san of bookLineMoves(line.moves)) expect(chess.move(san).san).toBe(san)
    }
  })

  it('geçmişe uyan hattın devamını önerir', () => {
    const rng = seededRng(1)
    const m = bookMove(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'], MAIN_BOOK, 'b', rng)
    expect(['Bc5', 'Nf6']).toContain(m)
  })

  it('kitap dışına çıkınca null döner', () => {
    expect(bookMove(['a3'], MAIN_BOOK, 'b', Math.random)).toBeNull()
  })

  it('yalnızca bot rengine uygun gambit hatlarını kullanır', () => {
    const rng = seededRng(7)
    // d4'e karşı siyah gambitçi: Englund/Budapeşte/Benko/Albin veya ana kitap cevapları
    const moves = new Set<string>()
    for (let i = 0; i < 50; i++) moves.add(bookMove(['d4'], BOOKS.gambit, 'b', rng)!)
    expect(moves.has('e5')).toBe(true)
    // Beyaz gambit hattı siyah bot için kullanılmaz: Evans 7.O-O beyaz hamlesi
    expect(bookMove(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'], GAMBIT_BOOK, 'w', rng)).toBe('b4')
    expect(bookMove(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'], GAMBIT_BOOK, 'b', rng)).toBeNull()
  })
})
