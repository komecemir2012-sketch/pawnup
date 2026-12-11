import { describe, expect, it } from 'vitest'
import { pawnupPieceSvg, pieceSetUrls } from '../src/renderer/src/lib/pieceSets'
import { PIECE_SETS } from '../src/renderer/src/store/settings'

describe('taş setleri', () => {
  // cburnett/wood chessground CSS'inden okunur (Vitest CSS'i boş verir); onları e2e/polish.spec.ts denetler
  it('her set 12 taşın görselini üretir', () => {
    for (const id of PIECE_SETS.filter((p) => p !== 'cburnett' && p !== 'wood')) {
      const urls = pieceSetUrls(id)
      expect(Object.keys(urls), id).toHaveLength(12)
      for (const url of Object.values(urls)) expect(url, id).toMatch(/^url\("data:image\/svg\+xml,/)
    }
  })

  it('PawnUp seti: her taş kalın konturlu, gölgeli ve iki renkte farklı', () => {
    for (const role of ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn']) {
      const w = pawnupPieceSvg(role, 'white')
      const b = pawnupPieceSvg(role, 'black')
      expect(w).toContain('clip-path')
      expect(w).toContain('stroke-width="3.6"')
      expect(w).not.toBe(b)
    }
  })
})
