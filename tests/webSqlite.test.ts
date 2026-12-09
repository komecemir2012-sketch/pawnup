/**
 * Web sürümünün `better-sqlite3` uyarlayıcısı (src/web/sqlite.ts, sql.js üzerinde): masaüstünün veri kodu
 * (göçler, repo, yedek) aynen çalışmalı; dışa aktarma hazır ifadeleri bozmamalı ve baytlardan yeniden açılmalı.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import initSqlJs from 'sql.js'
import Database, { setSqlJs } from '../src/web/sqlite'
import { migrate, SCHEMA_VERSION } from '../src/main/db'
import { createRepo } from '../src/main/repo'
import { createBackupStore } from '../src/main/backupStore'
import { createExtraStore } from '../src/main/extraStore'

beforeAll(async () => {
  setSqlJs(await initSqlJs())
})

const game = {
  mode: 'bot' as const, rated: true, white: 'Oyuncu', black: 'Bot', userColor: 'w' as const, botId: 'cem', botElo: 900,
  timeControl: '5+0', startFen: null, result: '1-0' as const, termination: 'checkmate', plies: 4, pgn: '1. e4 e5 2. Qh5 Nc6 1-0',
  eco: null, opening: null, tags: []
}

describe('web sqlite uyarlayıcısı', () => {
  it('göçler, repo, adlı/sıralı parametreler ve lastInsertRowid', () => {
    const db = new Database('t')
    migrate(db as never)
    expect((db.prepare("SELECT value FROM meta WHERE key = 'schema_version'").get() as { value: string }).value).toBe(String(SCHEMA_VERSION))
    const repo = createRepo(db as never)
    const id = repo.gameSave(game)
    expect(id).toBe(1)
    expect(repo.gameSave({ ...game, pgn: '1. d4 *', result: '*' })).toBe(2)
    expect(repo.gameList(10, 0)).toHaveLength(2)
    repo.settingsSet('theme', 'light')
    expect(repo.settingsGetAll()).toMatchObject({ theme: 'light' })
  })

  it('işlem (transaction) hata verirse geri alınır; iç içe işlem çalışır', () => {
    const db = new Database('t')
    migrate(db as never)
    const extra = createExtraStore(db as never)
    expect(() =>
      db.transaction(() => {
        extra.kvSet('a', 1)
        throw new Error('dur')
      })()
    ).toThrow('dur')
    expect(extra.kvGet('a')).toBeNull()
    db.transaction(() => {
      extra.kvSet('b', 2)
      db.transaction(() => extra.kvSet('c', 3))()
    })()
    expect(extra.kvAll('')).toMatchObject({ b: 2, c: 3 })
  })

  it('dışa aktarma sonrası hazır ifadeler çalışır; baytlardan yeniden açılır; her yazmada onChange', () => {
    let changes = 0
    const db = new Database('t', { onChange: () => changes++ })
    migrate(db as never)
    const repo = createRepo(db as never)
    repo.gameSave(game)
    const before = changes
    const bytes = db.serialize()
    repo.gameSave(game) // aynı hazır ifade, dışa aktarmadan sonra
    expect(changes).toBeGreaterThan(before)
    expect(repo.gameList(10, 0)).toHaveLength(2)

    const again = new Database('t2', { data: bytes })
    migrate(again as never)
    expect(createRepo(again as never).gameList(10, 0)).toHaveLength(1)
  })

  it('yedek: dök → sıfırla → geri yükle', () => {
    const db = new Database('t')
    migrate(db as never)
    db.pragma('foreign_keys = ON')
    const repo = createRepo(db as never)
    const backup = createBackupStore(db as never)
    repo.gameSave(game)
    repo.ratingSave('game', { rating: 840, rd: 300, vol: 0.06 }, 40, 1)
    const dump = backup.dump('test')
    backup.reset()
    expect(backup.counts()).toMatchObject({ games: 0 })
    backup.restore(JSON.parse(JSON.stringify(dump)))
    expect(backup.counts()).toMatchObject({ games: 1 })
    expect(repo.ratingGet('game')).toMatchObject({ rating: 840 })
  })
})
