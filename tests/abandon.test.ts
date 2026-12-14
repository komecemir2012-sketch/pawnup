import { describe, expect, it } from 'vitest'
import {
  ABANDON_AUTO_MS,
  ABANDON_CLAIM_MS,
  applyAction,
  expirePatch,
  NO_START_MS,
  opponentGone,
  seenPatch,
  START_FEN,
  type GameRow
} from '../supabase/functions/_shared/liveGame'

// 2026-12-11: sayfayı kapatan oyuncunun oyunu hiç bitmiyor, "izle" listesinde saatlerce kalıyordu
const W = 'beyaz-id'
const B = 'siyah-id'
const T0 = Date.parse('2026-12-11T10:00:00Z')
const iso = (ms: number): string => new Date(ms).toISOString()

function game(over: Partial<GameRow> = {}): GameRow {
  return {
    id: 'g1', white_id: W, black_id: B, status: 'active', initial_ms: 600_000, increment_ms: 0, fen: START_FEN,
    moves: ['e2e4', 'e7e5'], ply: 2, white_ms: 600_000, black_ms: 600_000, last_move_at: iso(T0),
    draw_offer: null, result: null, termination: null, ended_at: null, white_seen_at: iso(T0), black_seen_at: iso(T0),
    ...over
  }
}

describe('sunucunun kendiliğinden bitirdiği oyunlar (expirePatch)', () => {
  it('süren, saati olan oyun bitmez', () => {
    expect(expirePatch(game(), T0 + 60_000)).toBeNull()
  })

  it('sıradakinin süresi bittiyse süre kaybı (kimse claimTimeout göndermese de)', () => {
    expect(expirePatch(game(), T0 + 600_001)).toMatchObject({ status: 'finished', result: '0-1', termination: 'timeout', white_ms: 0 })
  })

  it('ilk iki yarım hamle 60 sn içinde oynanmazsa oyun iptal (puansız)', () => {
    const g = game({ moves: [], ply: 0 })
    expect(expirePatch(g, T0 + NO_START_MS - 1)).toBeNull()
    expect(expirePatch(g, T0 + NO_START_MS)).toMatchObject({ status: 'aborted', termination: 'abort' })
    expect(expirePatch(game({ moves: ['e2e4'], ply: 1 }), T0 + NO_START_MS)).toMatchObject({ status: 'aborted' })
  })

  it('sırası gelen oyuncu 5 dk yoksa (saati bitmemiş uzun oyunda) terkle biter', () => {
    const g = game({ initial_ms: 1_800_000, white_ms: 1_800_000, black_ms: 1_800_000 })
    expect(expirePatch(g, T0 + ABANDON_AUTO_MS - 1)).toBeNull()
    expect(expirePatch(g, T0 + ABANDON_AUTO_MS)).toMatchObject({ status: 'finished', result: '0-1', termination: 'abandon' })
  })

  it('eski veritabanında (seen sütunu yok) terk kuralı çalışmaz, süre kuralı çalışır', () => {
    const g = game({ initial_ms: 1_800_000, white_ms: 1_800_000, black_ms: 1_800_000 })
    delete g.white_seen_at
    delete g.black_seen_at
    expect(expirePatch(g, T0 + ABANDON_AUTO_MS)).toBeNull()
    expect(opponentGone(g, T0 + ABANDON_AUTO_MS)).toBe(false)
  })

  it('hiç ping atmamış oyuncuya (eski uygulama sürümü) terk kuralı uygulanmaz', () => {
    const g = game({ initial_ms: 1_800_000, white_ms: 1_800_000, black_ms: 1_800_000, white_seen_at: null })
    expect(expirePatch(g, T0 + ABANDON_AUTO_MS * 2)).toBeNull()
    expect(applyAction(g, { type: 'claimAbandon' }, B, T0 + ABANDON_AUTO_MS)).toEqual({ ok: false, error: 'notAbandoned' })
  })

  it('bitmiş ya da bekleyen oyuna dokunulmaz', () => {
    expect(expirePatch(game({ status: 'finished' }), T0 + 10_000_000)).toBeNull()
    expect(expirePatch(game({ status: 'waiting', last_move_at: null }), T0 + 10_000_000)).toBeNull()
  })
})

describe('terk edilen oyunda galibiyeti alma (claimAbandon)', () => {
  it('rakibim (sırası onda) 90 sn yoksa galibiyeti alırım', () => {
    const g = game() // sıra beyazda
    expect(applyAction(g, { type: 'claimAbandon' }, B, T0 + ABANDON_CLAIM_MS - 1)).toEqual({ ok: false, error: 'notAbandoned' })
    expect(applyAction(g, { type: 'claimAbandon' }, B, T0 + ABANDON_CLAIM_MS)).toMatchObject({
      ok: true,
      patch: { status: 'finished', result: '0-1', termination: 'abandon' }
    })
  })

  it('rakip ping atmaya devam ediyorsa (düşünüyor) alınamaz', () => {
    const g = game({ white_seen_at: iso(T0 + 80_000) })
    expect(applyAction(g, { type: 'claimAbandon' }, B, T0 + ABANDON_CLAIM_MS)).toEqual({ ok: false, error: 'notAbandoned' })
  })

  it('sıra bendeyken alınamaz; ilk hamlelerden önce de alınamaz (o zaman iptal kuralı var)', () => {
    expect(applyAction(game(), { type: 'claimAbandon' }, W, T0 + 600_000)).toEqual({ ok: false, error: 'notAbandoned' })
    expect(applyAction(game({ moves: ['e2e4'], ply: 1 }), { type: 'claimAbandon' }, W, T0 + 59_000)).toEqual({ ok: false, error: 'notAbandoned' })
  })

  it('seenPatch yalnızca oyuncular için', () => {
    expect(seenPatch(game(), W, T0)).toEqual({ white_seen_at: iso(T0) })
    expect(seenPatch(game(), B, T0)).toEqual({ black_seen_at: iso(T0) })
    expect(seenPatch(game(), 'izleyici', T0)).toBeNull()
  })
})
