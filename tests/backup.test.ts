import Database from 'better-sqlite3'
import { describe, expect, it } from 'vitest'
import { migrate, SCHEMA_VERSION } from '../src/main/db'
import { BACKUP_FORMAT, BackupFormatError, createBackupStore, parseBackup, USER_TABLES } from '../src/main/backupStore'
import { createExtraStore } from '../src/main/extraStore'
import { createRepo } from '../src/main/repo'

function fresh() {
  const db = new Database(':memory:')
  db.pragma('foreign_keys = ON')
  migrate(db)
  return { db, repo: createRepo(db), extra: createExtraStore(db), backup: createBackupStore(db) }
}

/** Her tür veriden biraz doldurur. */
function seed(ctx: ReturnType<typeof fresh>): number {
  const { db, repo, extra } = ctx
  repo.settingsSet('playerName', 'Emir')
  repo.settingsSet('boardTheme', 'blue')
  const gameId = repo.gameSave({
    mode: 'bot', rated: true, white: 'Emir', black: 'Bot', userColor: 'w', botId: 'b1', botElo: 900, timeControl: '5+0',
    startFen: null, result: '1-0', termination: 'checkmate', plies: 3, pgn: '1. e4 e5 2. Qh5 1-0', eco: 'C20', opening: 'Şah Piyonu'
  } as never)
  repo.ratingSave('game', { rating: 850, rd: 250, vol: 0.06 }, 50, gameId)
  repo.ratingSave('puzzle', { rating: 1040, rd: 280, vol: 0.06 }, 40, null)
  const rep = extra.repCreate({ name: 'İtalyan “ana” repertuvar', color: 'w', pgn: '1. e4 e5 2. Nf3 *' })
  extra.srsReview(`rep:${rep}`, 'e2e4 e7e5', 5)
  extra.kvSet('lesson:l1-tahta-ve-degerler', { done: true, best: 90 })
  extra.kvSet('goal.daily', { puzzles: 5, games: 1, study: 1 })
  extra.activityAdd('lesson', 'l1-tahta-ve-degerler', 90)
  db.prepare(
    "INSERT INTO user_puzzles(game_id, ply, color, fen, moves, cls, created_at) VALUES(?, 2, 'w', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'e2e4 e7e5', 'blunder', 1)"
  ).run(gameId)
  return gameId
}

const snapshot = (db: InstanceType<typeof Database>): Record<string, unknown[]> =>
  Object.fromEntries(USER_TABLES.map((t) => [t, db.prepare(`SELECT * FROM ${t}`).all()]))

describe('yedekleme / geri yükleme / sıfırlama', () => {
  it('yedek tüm kullanıcı tablolarını içerir ve başlığı doğrudur', () => {
    const ctx = fresh()
    seed(ctx)
    const file = ctx.backup.dump('0.1.0', new Date('2026-12-08T10:00:00Z'))
    expect(file).toMatchObject({ format: BACKUP_FORMAT, version: 1, schema: SCHEMA_VERSION, appVersion: '0.1.0', createdAt: '2026-12-08T10:00:00.000Z' })
    expect(Object.keys(file.tables).sort()).toEqual([...USER_TABLES].sort())
    expect(file.tables.games).toHaveLength(1)
    expect(ctx.backup.counts()).toMatchObject({ games: 1, repertoires: 1, cards: 1, myPuzzles: 1, progress: 2, settings: 2 })
  })

  it('gidiş-dönüş: JSON → başka bir veritabanına geri yükleme aynı satırları verir', () => {
    const a = fresh()
    seed(a)
    const text = JSON.stringify(a.backup.dump('0.1.0'))
    const b = fresh()
    b.repo.settingsSet('playerName', 'Silinecek')
    b.extra.kvSet('lesson:eski', { done: true })
    const counts = b.backup.restore(parseBackup(text))
    expect(counts).toMatchObject({ games: 1, repertoires: 1, myPuzzles: 1 })
    expect(snapshot(b.db)).toEqual(snapshot(a.db))
    expect(b.repo.settingsGetAll().playerName).toBe('Emir')
    expect(b.extra.kvGet('lesson:eski')).toBeNull()
    expect(b.repo.ratingGet('game').rating).toBe(850)
    // geri yüklemeden sonra yeni kayıtlar eski kimliklerle çakışmaz
    const id = b.repo.gameSave({
      mode: 'bot', rated: false, white: 'A', black: 'B', userColor: 'w', botId: null, botElo: null, timeControl: '-',
      startFen: null, result: '*', termination: 'abandoned', plies: 0, pgn: '*', eco: null, opening: null
    } as never)
    expect(id).toBe(2)
  })

  it('sıfırlama her şeyi siler; puanlar varsayılana döner, kimlikler 1’den başlar', () => {
    const ctx = fresh()
    seed(ctx)
    ctx.backup.reset()
    for (const t of USER_TABLES) expect(ctx.db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get()).toEqual({ n: 0 })
    expect(ctx.repo.ratingGet('game').count).toBe(0)
    expect(ctx.repo.settingsGetAll()).toEqual({})
    expect(seed(ctx)).toBe(1)
  })

  it('geçersiz dosyalar reddedilir ve mevcut veri bozulmaz', () => {
    const ctx = fresh()
    seed(ctx)
    const before = snapshot(ctx.db)
    const good = ctx.backup.dump('0.1.0')
    const code = (text: string): string => {
      try {
        parseBackup(text)
        return 'ok'
      } catch (e) {
        return e instanceof BackupFormatError ? e.code : 'other'
      }
    }
    expect(code('bu json değil')).toBe('format')
    expect(code('[]')).toBe('format')
    expect(code(JSON.stringify({ format: 'baska', version: 1, schema: 1, tables: {} }))).toBe('format')
    expect(code(JSON.stringify({ ...good, schema: SCHEMA_VERSION + 1 }))).toBe('newer')
    expect(code(JSON.stringify({ ...good, version: 99 }))).toBe('newer')
    expect(code(JSON.stringify({ ...good, tables: { games: 'x' } }))).toBe('corrupt')
    expect(code(JSON.stringify({ ...good, tables: { games: [{ id: { $ne: 1 } }] } }))).toBe('corrupt')
    expect(code(JSON.stringify(good))).toBe('ok')

    // doğrulamadan geçen ama kısıtı bozan yedek (zorunlu sütun eksik): işlem geri alınır
    const broken = parseBackup(JSON.stringify({ ...good, tables: { ...good.tables, games: [{ id: 7, white: 'yalnızca bu' }] } }))
    expect(() => ctx.backup.restore(broken)).toThrow()
    expect(snapshot(ctx.db)).toEqual(before)
  })

  it('bilinmeyen tablo ve sütunlar yok sayılır; eksik tablolar boş kalır (eski yedek)', () => {
    const ctx = fresh()
    seed(ctx)
    const good = ctx.backup.dump('0.1.0')
    const old = {
      ...good,
      schema: 1,
      tables: {
        settings: [{ key: 'playerName', value: '"Eski"', fazladan: 1 }],
        'sqlite_master; DROP TABLE games': [{ a: 1 }],
        meta: [{ key: 'schema_version', value: '999' }]
      }
    }
    const parsed = parseBackup(JSON.stringify(old))
    expect(Object.keys(parsed.tables)).toEqual(['settings'])
    ctx.backup.restore(parsed)
    expect(ctx.repo.settingsGetAll().playerName).toBe('Eski')
    expect(ctx.backup.counts()).toMatchObject({ games: 0, repertoires: 0, settings: 1 })
    expect(ctx.db.prepare("SELECT value FROM meta WHERE key = 'schema_version'").get()).toEqual({ value: String(SCHEMA_VERSION) })
  })
})
