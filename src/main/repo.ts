import type { DB } from './db'
import {
  DEFAULT_RATINGS,
  type GameRecord,
  type GameRecordInput,
  type RatingHistoryEntry,
  type RatingKind,
  type RatingState,
  type RatingValue
} from '../shared/api'

/** Veritabanı erişim katmanı: IPC işleyicileri yalnızca bu fonksiyonları çağırır. */
export function createRepo(db: DB) {
  const stmts = {
    settingsAll: db.prepare('SELECT key, value FROM settings'),
    settingsSet: db.prepare(
      'INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    ),
    ratingGet: db.prepare('SELECT rating, rd, vol, count, updated_at FROM ratings WHERE kind = ?'),
    ratingUpsert: db.prepare(`
      INSERT INTO ratings(kind, rating, rd, vol, count, updated_at) VALUES(@kind, @rating, @rd, @vol, 1, @now)
      ON CONFLICT(kind) DO UPDATE SET rating = excluded.rating, rd = excluded.rd, vol = excluded.vol,
        count = ratings.count + 1, updated_at = excluded.updated_at`),
    historyInsert: db.prepare(
      'INSERT INTO rating_history(kind, rating, rd, delta, ref_id, created_at) VALUES(?, ?, ?, ?, ?, ?)'
    ),
    historyList: db.prepare(
      'SELECT id, kind, rating, rd, delta, ref_id, created_at FROM rating_history WHERE kind = ? ORDER BY created_at DESC, id DESC LIMIT ?'
    ),
    gameInsert: db.prepare(`
      INSERT INTO games(created_at, mode, rated, white, black, user_color, bot_id, bot_elo, time_control, start_fen,
        result, termination, plies, pgn, eco, opening, tags)
      VALUES(@createdAt, @mode, @rated, @white, @black, @userColor, @botId, @botElo, @timeControl, @startFen,
        @result, @termination, @plies, @pgn, @eco, @opening, @tags)`),
    gameList: db.prepare('SELECT * FROM games ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?'),
    gameGet: db.prepare('SELECT * FROM games WHERE id = ?'),
    gameDelete: db.prepare('DELETE FROM games WHERE id = ?')
  }

  const mapGame = (r: Record<string, unknown>): GameRecord => ({
    id: r.id as number,
    createdAt: r.created_at as number,
    mode: r.mode as GameRecord['mode'],
    rated: r.rated === 1,
    white: r.white as string,
    black: r.black as string,
    userColor: (r.user_color as 'w' | 'b' | null) ?? null,
    botId: (r.bot_id as string | null) ?? null,
    botElo: (r.bot_elo as number | null) ?? null,
    timeControl: r.time_control as string,
    startFen: (r.start_fen as string | null) ?? null,
    result: r.result as GameRecord['result'],
    termination: r.termination as string,
    plies: r.plies as number,
    pgn: r.pgn as string,
    eco: (r.eco as string | null) ?? null,
    opening: (r.opening as string | null) ?? null,
    tags: JSON.parse((r.tags as string) || '[]') as string[]
  })

  return {
    settingsGetAll(): Record<string, unknown> {
      const out: Record<string, unknown> = {}
      for (const row of stmts.settingsAll.all() as { key: string; value: string }[]) {
        try {
          out[row.key] = JSON.parse(row.value)
        } catch {
          /* bozuk değer: yok say */
        }
      }
      return out
    },
    settingsSet(key: string, value: unknown): void {
      stmts.settingsSet.run(key, JSON.stringify(value))
    },
    ratingGet(kind: RatingKind): RatingState {
      const r = stmts.ratingGet.get(kind) as
        | { rating: number; rd: number; vol: number; count: number; updated_at: number }
        | undefined
      if (!r) return { ...DEFAULT_RATINGS[kind], count: 0, updatedAt: 0 }
      return { rating: r.rating, rd: r.rd, vol: r.vol, count: r.count, updatedAt: r.updated_at }
    },
    ratingSave(kind: RatingKind, next: RatingValue, delta: number, refId: number | null): RatingState {
      const now = Date.now()
      db.transaction(() => {
        stmts.ratingUpsert.run({ kind, rating: next.rating, rd: next.rd, vol: next.vol, now })
        stmts.historyInsert.run(kind, next.rating, next.rd, delta, refId, now)
      })()
      return this.ratingGet(kind)
    },
    ratingHistory(kind: RatingKind, limit = 500): RatingHistoryEntry[] {
      return (stmts.historyList.all(kind, limit) as Record<string, unknown>[]).map((r) => ({
        id: r.id as number,
        kind: r.kind as RatingKind,
        rating: r.rating as number,
        rd: r.rd as number,
        delta: r.delta as number,
        refId: (r.ref_id as number | null) ?? null,
        createdAt: r.created_at as number
      }))
    },
    gameSave(input: GameRecordInput): number {
      const info = stmts.gameInsert.run({
        createdAt: Date.now(),
        mode: input.mode,
        rated: input.rated ? 1 : 0,
        white: input.white,
        black: input.black,
        userColor: input.userColor,
        botId: input.botId,
        botElo: input.botElo,
        timeControl: input.timeControl,
        startFen: input.startFen,
        result: input.result,
        termination: input.termination,
        plies: input.plies,
        pgn: input.pgn,
        eco: input.eco ?? null,
        opening: input.opening ?? null,
        tags: JSON.stringify(input.tags ?? [])
      })
      return Number(info.lastInsertRowid)
    },
    gameList(limit = 50, offset = 0): GameRecord[] {
      return (stmts.gameList.all(limit, offset) as Record<string, unknown>[]).map(mapGame)
    },
    gameGet(id: number): GameRecord | null {
      const r = stmts.gameGet.get(id) as Record<string, unknown> | undefined
      return r ? mapGame(r) : null
    },
    gameDelete(id: number): void {
      stmts.gameDelete.run(id)
    }
  }
}

export type Repo = ReturnType<typeof createRepo>
