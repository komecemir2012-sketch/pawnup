import { describe, expect, it } from 'vitest'
import { pendingApplies, safeReplay, viewMoves } from '@shared/liveView'

const game = (moves: string[], status = 'active') => ({ moves, ply: moves.length, status })

describe('canlı oyun görünümü (bekleyen hamle)', () => {
  it('sunucu onaylamadan önce bekleyen hamle eklenir', () => {
    expect(viewMoves(game(['e2e4']), { uci: 'e7e5', ply: 1 })).toEqual(['e2e4', 'e7e5'])
  })

  it('onay Realtime ile cevaptan önce gelirse hamle iki kez eklenmez (eski çökme)', () => {
    const g = game(['e2e4', 'e7e5'])
    const pending = { uci: 'e7e5', ply: 1 }
    expect(pendingApplies(g, pending)).toBe(false)
    expect(viewMoves(g, pending)).toEqual(['e2e4', 'e7e5'])
    expect(() => safeReplay(viewMoves(g, pending))).not.toThrow()
  })

  it('rakip de oynamışsa (ply iki ileride) bekleyen hamle yine yok sayılır', () => {
    expect(viewMoves(game(['e2e4', 'e7e5', 'g1f3']), { uci: 'e7e5', ply: 1 })).toEqual(['e2e4', 'e7e5', 'g1f3'])
  })

  it('oyun bittiyse bekleyen hamle gösterilmez', () => {
    expect(viewMoves(game(['e2e4'], 'finished'), { uci: 'e7e5', ply: 1 })).toEqual(['e2e4'])
  })

  it('safeReplay yasadışı hamlede istisna atmaz, öncesinde durur', () => {
    const c = safeReplay(['e2e4', 'e2e4', 'e7e5'])
    expect(c.history()).toEqual(['e4'])
    expect(safeReplay([]).history()).toEqual([])
    expect(safeReplay(['e2e4', 'e7e5']).history()).toEqual(['e4', 'e5'])
  })
})
