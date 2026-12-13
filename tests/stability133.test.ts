import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { isNewer, keepNewer } from '../src/shared/liveView'
import { ABANDON_AUTO_MS, NO_START_MS } from '../supabase/functions/_shared/liveGame'
import { GLICKO, DEFAULT_START } from '../supabase/functions/_shared/glicko1'

describe('isNewer (gecikmiş sunucu cevapları)', () => {
  const g = (rev: number | undefined, ply: number, status = 'active', id = 'a') => ({ id, rev, ply, status })
  it('rev varsa o karar verir', () => {
    expect(isNewer(g(5, 10), g(4, 10))).toBe(false)
    expect(isNewer(g(5, 10), g(5, 10))).toBe(true)
    expect(isNewer(g(5, 10), g(6, 10))).toBe(true)
    // beraberlik teklifi gibi ply değiştirmeyen güncellemeler de sıralanır
    expect(isNewer(g(7, 10, 'finished'), g(6, 10, 'active'))).toBe(false)
  })
  it('rev yoksa ply geri gitmez, biten oyun yeniden başlamaz', () => {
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

describe('migration 20261213000101 TypeScript kurallarıyla aynı sabitleri kullanır', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261213000101_stability.sql', import.meta.url), 'utf8')
  it('temizlik süreleri (liveGame.ts)', () => {
    expect(sql).toContain(`interval '${NO_START_MS / 1000} seconds'`)
    expect(sql).toContain(`interval '${ABANDON_AUTO_MS / 60_000} minutes'`)
  })
  it('Glicko-1 sabitleri (glicko1.ts)', () => {
    expect(sql).toContain(`${GLICKO.c}.0 * ${GLICKO.c}.0`)
    expect(sql).toContain(`least(350, greatest(${GLICKO.minRd}, sqrt(1 / denom)))`)
    expect(sql).toContain(`greatest(${GLICKO.minRating}, r + (q / denom)`)
    expect(GLICKO.maxRd).toBe(350)
    expect(sql).toContain(`rating := ${DEFAULT_START}; rd := 350; games := 0`)
  })
  it('cron işleri tanımlı', () => {
    expect(sql).toMatch(/cron\.schedule\('pawnup-sweep-games', '\* \* \* \* \*'/)
    expect(sql).toMatch(/cron\.schedule\('pawnup-cleanup-guests'/)
  })
})
