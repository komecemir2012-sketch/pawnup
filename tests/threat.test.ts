import { describe, expect, it } from 'vitest'
import { describeThreat, nullMoveFen } from '../src/shared/threat'

describe('tehdit yardımı', () => {
  it('sırayı çevirir ve geçerken almayı siler', () => {
    const fen = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2'
    expect(nullMoveFen(fen)).toBe('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 2')
  })

  it('şah çekiliyorsa boş hamle yok', () => {
    expect(nullMoveFen('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3')).toBeNull()
  })

  it('mat tehdidini tanır (Çoban matı kurulumu)', () => {
    // beyaz Vh5 + Fc4 kurmuş, sıra siyahta; siyah bir şey yapmasa Vxf7#
    const fen = 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3'
    const nf = nullMoveFen(fen)!
    expect(describeThreat(nf, 'h5f7')).toMatchObject({ kind: 'mate', san: 'Qxf7#' })
  })

  it('sessiz hamle tehdit sayılmaz', () => {
    const nf = nullMoveFen('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1')!
    expect(describeThreat(nf, 'g1f3')).toBeNull()
  })
})
