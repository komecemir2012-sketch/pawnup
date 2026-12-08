import Database from 'better-sqlite3'
import { describe, expect, it } from 'vitest'
import { migrate, SCHEMA_VERSION } from '../src/main/db'
import { createRepo } from '../src/main/repo'

function freshRepo(): ReturnType<typeof createRepo> {
  const db = new Database(':memory:')
  migrate(db)
  return createRepo(db)
}

describe('Veritabanı', () => {
  it('göçler sürümü kaydeder ve tekrar çalıştırılabilir', () => {
    const db = new Database(':memory:')
    migrate(db)
    migrate(db)
    const v = db.prepare("SELECT value FROM meta WHERE key='schema_version'").get() as { value: string }
    expect(Number(v.value)).toBe(SCHEMA_VERSION)
  })

  it('ayarlar JSON olarak saklanır', () => {
    const repo = freshRepo()
    repo.settingsSet('language', 'en')
    repo.settingsSet('volume', 0.4)
    expect(repo.settingsGetAll()).toEqual({ language: 'en', volume: 0.4 })
  })

  it('puan yoksa varsayılan döner; kayıt geçmişe yazılır', () => {
    const repo = freshRepo()
    expect(repo.ratingGet('game')).toMatchObject({ rating: 800, rd: 350, count: 0 })
    const saved = repo.ratingSave('game', { rating: 950, rd: 250, vol: 0.06 }, 150, 1)
    expect(saved).toMatchObject({ rating: 950, rd: 250, count: 1 })
    repo.ratingSave('game', { rating: 930, rd: 220, vol: 0.06 }, -20, 2)
    expect(repo.ratingGet('game').count).toBe(2)
    const hist = repo.ratingHistory('game')
    expect(hist.map((h) => h.delta)).toEqual([-20, 150])
  })

  it('oyun kaydet / listele / sil', () => {
    const repo = freshRepo()
    const id = repo.gameSave({
      mode: 'bot',
      rated: true,
      white: 'Oyuncu',
      black: 'Çaylak Cem',
      userColor: 'w',
      botId: 'cem',
      botElo: 400,
      timeControl: '600+0',
      startFen: null,
      result: '1-0',
      termination: 'checkmate',
      plies: 7,
      pgn: '1. e4 e5 *',
      tags: ['test']
    })
    const g = repo.gameGet(id)!
    expect(g).toMatchObject({ id, rated: true, black: 'Çaylak Cem', tags: ['test'] })
    expect(repo.gameList(10, 0)).toHaveLength(1)
    repo.gameDelete(id)
    expect(repo.gameGet(id)).toBeNull()
  })
})
