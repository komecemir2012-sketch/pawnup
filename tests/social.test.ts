/** Rövanş / meydan okuma kuralları (Edge Function ile ortak) ve web tadımlık hakkı */
import { describe, expect, it } from 'vitest'
import { canAnswerChallenge, canDeclineRematch, gameLink, REMATCH_WINDOW_MS, rematchStep, type RematchRow } from '../supabase/functions/_shared/social'
import { localDay, readReviewTaster, reviewAllowed } from '../src/renderer/src/features/web/taster'

const NOW = Date.parse('2026-12-10T20:00:00Z')
const row = (p: Partial<RematchRow> = {}): RematchRow => ({
  id: 'g1',
  white_id: 'A',
  black_id: 'B',
  status: 'finished',
  rematch_offer: null,
  rematch_id: null,
  ended_at: new Date(NOW - 5_000).toISOString(),
  ...p
})

describe('rövanş', () => {
  it('ilk istek kaydedilir, rakip de isterse renkler değişmiş oyun açılır', () => {
    expect(rematchStep(row(), 'A', NOW)).toEqual({ kind: 'offer', offer: 'w' })
    expect(rematchStep(row({ rematch_offer: 'w' }), 'B', NOW)).toEqual({ kind: 'create', white_id: 'B', black_id: 'A' })
    // aynı kişi ikinci kez isterse yine yalnızca istek (yeni oyun açılmaz)
    expect(rematchStep(row({ rematch_offer: 'w' }), 'A', NOW)).toEqual({ kind: 'offer', offer: 'w' })
  })
  it('açılmış rövanşa yönlendirir; izleyici, süren oyun, reddedilmiş ve geç istek hata', () => {
    expect(rematchStep(row({ rematch_id: 'g2' }), 'B', NOW)).toEqual({ kind: 'existing', gameId: 'g2' })
    expect(rematchStep(row(), 'C', NOW)).toEqual({ kind: 'error', error: 'notPlayer' })
    expect(rematchStep(row({ status: 'active' }), 'A', NOW)).toEqual({ kind: 'error', error: 'notFinished' })
    expect(rematchStep(row({ rematch_offer: 'no' }), 'A', NOW)).toEqual({ kind: 'error', error: 'declined' })
    expect(rematchStep(row({ ended_at: new Date(NOW - REMATCH_WINDOW_MS - 1).toISOString() }), 'A', NOW)).toEqual({ kind: 'error', error: 'tooLate' })
    expect(rematchStep(row({ black_id: null }), 'A', NOW)).toEqual({ kind: 'error', error: 'noOpponent' })
  })
  it('yalnızca rakibin isteği reddedilebilir', () => {
    expect(canDeclineRematch(row({ rematch_offer: 'w' }), 'B')).toBe(true)
    expect(canDeclineRematch(row({ rematch_offer: 'w' }), 'A')).toBe(false)
    expect(canDeclineRematch(row(), 'B')).toBe(false)
    expect(canDeclineRematch(row({ rematch_offer: 'w', rematch_id: 'g2' }), 'B')).toBe(false)
  })
})

describe('meydan okuma ve paylaşım', () => {
  it('yalnızca davet edilen kişi, oyun beklerken cevaplar', () => {
    expect(canAnswerChallenge({ status: 'waiting', challenged_id: 'B' }, 'B')).toBe(true)
    expect(canAnswerChallenge({ status: 'waiting', challenged_id: 'B' }, 'C')).toBe(false)
    expect(canAnswerChallenge({ status: 'active', challenged_id: 'B' }, 'B')).toBe(false)
    expect(canAnswerChallenge({ status: 'waiting', challenged_id: null }, 'B')).toBe(false)
  })
  it('oyun bağlantısı web sürümünün izleme sayfasına gider', () => {
    expect(gameLink('0b8c-12')).toBe('https://pawnup.net/play/#/online/game/0b8c-12')
  })
})

describe('web tadımlık: günde 1 oyun incelemesi', () => {
  it('ilk inceleme açık; aynı gün başka oyun kapalı, aynı oyun açık; ertesi gün yine açık', () => {
    const today = '2026-12-10'
    expect(reviewAllowed(null, today, '5')).toBe(true)
    expect(reviewAllowed({ day: today, gameId: '5' }, today, '5')).toBe(true)
    expect(reviewAllowed({ day: today, gameId: '5' }, today, '6')).toBe(false)
    expect(reviewAllowed({ day: '2026-12-09', gameId: '5' }, today, '6')).toBe(true)
  })
  it('yerel gün ve bozuk kayıt', () => {
    expect(localDay(new Date(2026, 0, 3, 23, 59))).toBe('2026-01-03')
    expect(readReviewTaster({ getItem: () => '{bozuk' })).toBeNull()
    expect(readReviewTaster({ getItem: () => '{"day":"2026-12-10","gameId":"3"}' })).toEqual({ day: '2026-12-10', gameId: '3' })
  })
})
