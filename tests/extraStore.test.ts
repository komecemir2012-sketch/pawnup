import Database from 'better-sqlite3'
import { describe, expect, it } from 'vitest'
import { migrate } from '../src/main/db'
import { createExtraStore, isOpenDeck } from '../src/main/extraStore'
import { DAY_MS } from '../src/shared/srs'

function fresh(now = { t: 1_700_000_000_000 }) {
  const db = new Database(':memory:')
  db.pragma('foreign_keys = ON')
  migrate(db)
  return { db, now, store: createExtraStore(db, () => now.t) }
}

describe('ek depo (repertuvar, SRS, anahtar-değer, etkinlik)', () => {
  it('repertuvar: oluştur, güncelle, listele, sil (kartlarıyla birlikte)', () => {
    const { store, now } = fresh()
    const id = store.repCreate({ name: 'İtalyan', color: 'w', pgn: '1. e4 e5 *', packId: 'w-e4-italian' })
    expect(store.repGet(id)).toMatchObject({ name: 'İtalyan', color: 'w', packId: 'w-e4-italian' })
    now.t += 1000
    store.repUpdate(id, { pgn: '1. e4 e5 2. Nf3 *' })
    expect(store.repGet(id)!.pgn).toBe('1. e4 e5 2. Nf3 *')
    expect(store.repGet(id)!.updatedAt).toBe(now.t)
    store.srsReview(`rep:${id}`, 'e2e4 e7e5', 5)
    expect(store.srsCounts(`rep:${id}`).total).toBe(1)
    now.t += 1000
    const other = store.repCreate({ name: 'Caro', color: 'b', pgn: '*' })
    expect(store.repList().map((r) => r.id)).toEqual([other, id]) // son güncellenen önce
    store.repDelete(id)
    expect(store.repGet(id)).toBeNull()
    expect(store.srsCounts(`rep:${id}`).total).toBe(0)
  })

  it('SRS: ilk doğru 1 gün, ikinci 6 gün; yanlış sıfırlar', () => {
    const { store, now } = fresh()
    const c1 = store.srsReview('rep:1', 'a', 5)
    expect(c1.intervalDays).toBe(1)
    expect(store.srsCounts('rep:1')).toMatchObject({ due: 0, total: 1 })
    now.t += DAY_MS
    expect(store.srsCounts('rep:1').due).toBe(1)
    const c2 = store.srsReview('rep:1', 'a', 5)
    expect(c2.intervalDays).toBe(6)
    const c3 = store.srsReview('rep:1', 'a', 1)
    expect(c3.intervalDays).toBeLessThanOrEqual(1)
    expect(c3.lapses).toBe(1)
    store.srsRemove('rep:1', 'a')
    expect(store.srsCards('rep:1')).toEqual([])
  })

  it('deste adı doğrulaması: bulmaca desteleri dışarıdan değiştirilemez', () => {
    expect(isOpenDeck('rep:12')).toBe(true)
    expect(isOpenDeck('lesson:l1-pawn')).toBe(true)
    expect(isOpenDeck('puzzle')).toBe(false)
    expect(isOpenDeck('mine')).toBe(false)
    expect(isOpenDeck('rep:')).toBe(false)
  })

  it('anahtar-değer deposu ve önek sorgusu', () => {
    const { store } = fresh()
    expect(store.kvGet('lesson:a')).toBeNull()
    store.kvSet('lesson:a', { done: true, score: 3 })
    store.kvSet('lesson:b', { done: false })
    store.kvSet('goal:daily', 5)
    expect(store.kvGet('lesson:a')).toEqual({ done: true, score: 3 })
    expect(Object.keys(store.kvAll('lesson:')).sort()).toEqual(['lesson:a', 'lesson:b'])
    store.kvSet('lesson:a', { done: true, score: 5 })
    expect(store.kvGet('lesson:a')).toEqual({ done: true, score: 5 })
    // % ve _ önekte joker değildir
    expect(store.kvAll('%')).toEqual({})
  })

  it('etkinlik günlüğü', () => {
    const { store, now } = fresh()
    store.activityAdd('puzzle', 'abc', 1)
    now.t += 5000
    store.activityAdd('lesson', 'l1')
    expect(store.activitySince(0)).toHaveLength(2)
    expect(store.activitySince(now.t).map((a) => a.kind)).toEqual(['lesson'])
  })
})
