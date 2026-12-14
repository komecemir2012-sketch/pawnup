import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { isNewer, keepNewer } from '../src/shared/liveView'
import { ABANDON_AUTO_MS, NO_START_MS } from '../supabase/functions/_shared/liveGame'
import { GLICKO } from '../supabase/functions/_shared/glicko1'

describe('isNewer (gecikmiş sunucu cevapları)', () => {
  const g = (revision: number | undefined, ply: number, status = 'active', id = 'a') => ({ id, revision, ply, status })
  it('revision varsa o karar verir', () => {
    expect(isNewer(g(5, 10), g(4, 10))).toBe(false)
    expect(isNewer(g(5, 10), g(5, 10))).toBe(true)
    expect(isNewer(g(5, 10), g(6, 10))).toBe(true)
    // beraberlik teklifi gibi ply değiştirmeyen güncellemeler de sıralanır
    expect(isNewer(g(7, 10, 'finished'), g(6, 10, 'active'))).toBe(false)
  })
  it('revision yoksa ply geri gitmez, biten oyun yeniden başlamaz', () => {
    expect(isNewer(g(undefined, 10), g(undefined, 9))).toBe(false)
    expect(isNewer(g(undefined, 10, 'finished'), g(undefined, 10, 'active'))).toBe(false)
    expect(isNewer(g(undefined, 10), g(undefined, 10, 'finished'))).toBe(true)
  })
  it('başka oyun (rövanş) her zaman kabul', () => {
    expect(isNewer(g(40, 50, 'finished', 'a'), g(0, 0, 'active', 'b'))).toBe(true)
    expect(isNewer(null, g(0, 0))).toBe(true)
  })
  it('keepNewer setState için', () => {
    const prev = g(3, 4)
    expect(keepNewer(g(2, 3))(prev)).toBe(prev)
    const next = g(4, 5)
    expect(keepNewer(next)(prev)).toBe(next)
  })
})

describe('1.3.3 migration\'ları TypeScript kurallarıyla aynı sabitleri kullanır', () => {
  const read = (f: string) => readFileSync(new URL(`../supabase/migrations/${f}`, import.meta.url), 'utf8')
  const live = read('20261213000001_live_stability.sql')
  const guests = read('20261213000101_stability.sql')
  it('temizlik süreleri (liveGame.ts)', () => {
    expect(live).toContain(`interval '${NO_START_MS / 1000} seconds'`)
    expect(live).toContain(`interval '${ABANDON_AUTO_MS / 60_000} minutes'`)
  })
  it('Glicko-1 sabitleri (glicko1.ts)', () => {
    expect(live).toContain(`${GLICKO.c * GLICKO.c} * greatest(0`)
    expect(live).toContain(`least(${GLICKO.maxRd}, greatest(${GLICKO.minRd}, sqrt(1 / denom)))`)
    expect(live).toContain(`greatest(${GLICKO.minRating}, points + q / denom`)
    expect(live).toContain(`deviation := ${GLICKO.maxRd}`)
  })
  it('cron işleri tanımlı', () => {
    expect(live).toMatch(/cron\.schedule\('pawnup-live-expire', '\* \* \* \* \*'/)
    expect(guests).toMatch(/cron\.schedule\('pawnup-cleanup-guests'/)
  })
})
