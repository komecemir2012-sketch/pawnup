import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import {
  applyAction,
  canMate,
  categoryOf,
  makeInviteCode,
  normalizeInviteCode,
  remainingMs,
  replay,
  START_FEN,
  type GameRow
} from '../supabase/functions/_shared/liveGame'

const W = 'beyaz-id'
const B = 'siyah-id'
const T0 = Date.parse('2026-12-09T10:00:00Z')

function game(over: Partial<GameRow> = {}): GameRow {
  return {
    id: 'g1',
    white_id: W,
    black_id: B,
    status: 'active',
    initial_ms: 180_000,
    increment_ms: 2_000,
    fen: START_FEN,
    moves: [],
    ply: 0,
    white_ms: 180_000,
    black_ms: 180_000,
    last_move_at: new Date(T0).toISOString(),
    draw_offer: null,
    result: null,
    termination: null,
    ended_at: null,
    ...over
  }
}

/** Eylemleri sırayla uygular (sunucunun yazdığı gibi satırı günceller). */
function play(row: GameRow, steps: [string, string, number][]): GameRow {
  let g = row
  for (const [user, uci, at] of steps) {
    const r = applyAction(g, { type: 'move', uci, ply: g.ply }, user, at)
    if (!r.ok) throw new Error(`${uci}: ${r.error}`)
    g = { ...g, ...r.patch }
  }
  return g
}

describe('canlı oyun kuralları', () => {
  it('hamle: sıra, yasallık, ply ve saat + artış', () => {
    const g = game()
    expect(applyAction(g, { type: 'move', uci: 'e7e5', ply: 0 }, B, T0)).toEqual({ ok: false, error: 'notYourTurn' })
    expect(applyAction(g, { type: 'move', uci: 'e2e5', ply: 0 }, W, T0)).toEqual({ ok: false, error: 'illegal' })
    expect(applyAction(g, { type: 'move', uci: 'e2e4', ply: 3 }, W, T0)).toEqual({ ok: false, error: 'stale' })
    expect(applyAction(g, { type: 'move', uci: 'e2e4', ply: 0 }, 'yabanci', T0)).toEqual({ ok: false, error: 'notPlayer' })
    const r = applyAction(g, { type: 'move', uci: 'e2e4', ply: 0 }, W, T0 + 5_000)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.patch.moves).toEqual(['e2e4'])
    expect(r.patch.ply).toBe(1)
    expect(r.patch.white_ms).toBe(180_000 - 5_000 + 2_000)
    expect(r.patch.black_ms).toBeUndefined()
    expect(r.patch.fen).toContain(' b ')
  })

  it('mat: oyun biter, kazanan doğru', () => {
    const g = play(game(), [
      [W, 'f2f3', T0 + 1000],
      [B, 'e7e5', T0 + 2000],
      [W, 'g2g4', T0 + 3000],
      [B, 'd8h4', T0 + 4000]
    ])
    expect(g.status).toBe('finished')
    expect(g.result).toBe('0-1')
    expect(g.termination).toBe('mate')
  })

  it('üçlü tekrar berabere (geçmiş baştan oynatılır)', () => {
    const shuffle: [string, string, number][] = []
    const seq = ['g1f3', 'g8f6', 'f3g1', 'f6g8']
    for (let i = 0; i < 8; i++) shuffle.push([i % 2 === 0 ? W : B, seq[i % 4], T0 + i * 100])
    const g = play(game(), shuffle)
    expect(g.result).toBe('1/2-1/2')
    expect(g.termination).toBe('repetition')
  })

  it('terfi hamlesi', () => {
    // Beyaz piyon a7'de, a8'e vezir çıkar
    const moves = ['h2h4', 'g7g5', 'h4g5', 'h7h6', 'g5h6', 'f8g7', 'h6g7', 'g8f6']
    const g = play(game(), moves.map((m, i) => [i % 2 === 0 ? W : B, m, T0 + i] as [string, string, number]))
    const r = applyAction(g, { type: 'move', uci: 'g7h8q', ply: g.ply }, W, T0 + 100)
    expect(r.ok).toBe(true)
    if (r.ok) expect(replay(r.patch.moves!).get('h8')).toEqual({ type: 'q', color: 'w' })
  })

  it('süre biten taraf hamle yapamaz, kaybeder', () => {
    const g = game({ white_ms: 3_000 })
    const r = applyAction(g, { type: 'move', uci: 'e2e4', ply: 0 }, W, T0 + 4_000)
    expect(r).toMatchObject({ ok: true, patch: { status: 'finished', result: '0-1', termination: 'timeout', white_ms: 0 } })
  })

  it('süre iddiası: rakip düşmeden reddedilir, düşünce kabul', () => {
    const g = game({ white_ms: 10_000 })
    expect(applyAction(g, { type: 'claimTimeout' }, B, T0 + 5_000)).toEqual({ ok: false, error: 'notFlagged' })
    expect(applyAction(g, { type: 'claimTimeout' }, B, T0 + 10_001)).toMatchObject({ ok: true, patch: { result: '0-1', termination: 'timeout' } })
  })

  it('mat edebilme denetimi (süre bitince rakip mat edemiyorsa berabere)', () => {
    const lone = '4k3/8/8/8/8/8/8/R3K3 w - - 0 1'
    expect(canMate(new Chess(lone), 'b')).toBe(false)
    expect(canMate(new Chess(lone), 'w')).toBe(true)
    expect(canMate(new Chess('4k3/8/8/8/8/8/8/2N1K3 w - - 0 1'), 'w')).toBe(false)
  })

  it('beraberlik teklifi: teklif, ret, karşılıklı teklif = kabul', () => {
    const g = game()
    const offer = applyAction(g, { type: 'offerDraw' }, W, T0)
    expect(offer).toEqual({ ok: true, patch: { draw_offer: 'w' } })
    const withOffer = { ...g, draw_offer: 'w' as const }
    expect(applyAction(withOffer, { type: 'acceptDraw' }, W, T0)).toEqual({ ok: false, error: 'noOffer' })
    expect(applyAction(withOffer, { type: 'declineDraw' }, B, T0)).toEqual({ ok: true, patch: { draw_offer: null } })
    expect(applyAction(withOffer, { type: 'offerDraw' }, B, T0)).toMatchObject({ ok: true, patch: { result: '1/2-1/2', termination: 'agreement' } })
  })

  it('hamle yapmak bekleyen teklifi düşürür', () => {
    const r = applyAction(game({ draw_offer: 'b' }), { type: 'move', uci: 'd2d4', ply: 0 }, W, T0)
    expect(r).toMatchObject({ ok: true, patch: { draw_offer: null } })
  })

  it('terk ve iptal', () => {
    expect(applyAction(game(), { type: 'resign' }, B, T0 + 2_000)).toMatchObject({ ok: true, patch: { result: '1-0', termination: 'resign', white_ms: 178_000 } })
    expect(applyAction(game(), { type: 'abort' }, B, T0)).toMatchObject({ ok: true, patch: { status: 'aborted' } })
    const later = play(game(), [
      [W, 'e2e4', T0],
      [B, 'e7e5', T0]
    ])
    expect(applyAction(later, { type: 'abort' }, W, T0)).toEqual({ ok: false, error: 'tooLate' })
  })

  it('bitmiş oyunda eylem yok', () => {
    expect(applyAction(game({ status: 'finished' }), { type: 'resign' }, W, T0)).toEqual({ ok: false, error: 'notActive' })
  })

  it('kalan süre yalnızca sıradaki tarafta işler', () => {
    const g = game()
    expect(remainingMs(g, 'w', 'w', T0 + 7_000)).toBe(173_000)
    expect(remainingMs(g, 'b', 'w', T0 + 7_000)).toBe(180_000)
  })
})

describe('davet kodu ve kategori', () => {
  it('kod 6 karakter, karışan harf yok; yazımı sadeleştirilir', () => {
    for (let i = 0; i < 200; i++) expect(makeInviteCode()).toMatch(/^[A-HJKMNP-Z2-9]{6}$/)
    expect(normalizeInviteCode(' ab3-xyz ')).toBe('AB3XYZ')
    expect(normalizeInviteCode('ABC10O')).toBeNull()
    expect(normalizeInviteCode('ABC')).toBeNull()
  })
  it('süre kategorisi', () => {
    expect(categoryOf(180_000, 2_000)).toBe('blitz')
    expect(categoryOf(600_000, 0)).toBe('rapid')
    expect(categoryOf(900_000, 10_000)).toBe('rapid')
    expect(categoryOf(1_800_000, 0)).toBe('rapid')
    expect(categoryOf(60_000, 0)).toBe('bullet')
    expect(categoryOf(120_000, 1_000)).toBe('bullet')
    expect(categoryOf(180_000, 0)).toBe('blitz')
    expect(categoryOf(300_000, 3_000)).toBe('blitz')
  })
})
