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
import type { DailyStatus } from '../shared/puzzles'
import { LEARNED_DAYS, type SrsState } from '../shared/srs'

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
  const pz = preparePuzzleStatements(db)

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
    },

    // ---- bulmacalar -------------------------------------------------------
    puzzleSeenIds(limit = 50_000): string[] {
      return (pz.seen.all(limit) as { puzzle_id: string }[]).map((r) => r.puzzle_id)
    },
    puzzleAttemptCount(puzzleId: string): number {
      return (pz.attemptCount.get(puzzleId) as { n: number }).n
    },
    puzzleRatedAttemptCount(puzzleId: string): number {
      return (pz.ratedAttemptCount.get(puzzleId) as { n: number }).n
    },
    puzzleAttemptInsert(a: PuzzleAttemptRow): number {
      return Number(pz.attemptInsert.run({ ...a, success: a.success ? 1 : 0, createdAt: a.createdAt ?? Date.now() }).lastInsertRowid)
    },
    puzzleTotals(): { attempts: number; solved: number } {
      return pz.totals.get() as { attempts: number; solved: number }
    },
    puzzleAttemptsSince(since: number): { puzzleId: string; success: boolean; mode: string; createdAt: number }[] {
      return (pz.attemptsSince.all(since) as { puzzle_id: string; success: number; mode: string; created_at: number }[]).map(
        (r) => ({ puzzleId: r.puzzle_id, success: r.success === 1, mode: r.mode, createdAt: r.created_at })
      )
    },

    srsGet(deck: string, ref: string): (SrsState & { payload: unknown }) | null {
      const r = pz.srsGet.get(deck, ref) as SrsRow | undefined
      return r ? mapSrs(r) : null
    },
    srsUpsert(deck: string, ref: string, s: SrsState, payload: unknown = {}): void {
      pz.srsUpsert.run({
        deck,
        ref,
        payload: JSON.stringify(payload),
        ease: s.ease,
        interval: s.intervalDays,
        reps: s.reps,
        lapses: s.lapses,
        due: s.dueAt,
        last: s.lastAt,
        now: Date.now()
      })
    },
    srsDueRefs(deck: string, now: number, limit: number): string[] {
      return (pz.srsDue.all(deck, now, limit) as { ref: string }[]).map((r) => r.ref)
    },
    srsCounts(deck: string, now: number): { due: number; total: number; learned: number } {
      const r = pz.srsCounts.get({ deck, now, learned: LEARNED_DAYS }) as { due: number | null; total: number; learned: number | null }
      return { due: r.due ?? 0, total: r.total, learned: r.learned ?? 0 }
    },
    srsNextDue(deck: string, now: number): number | null {
      const r = pz.srsNextDue.get(deck, now) as { due_at: number } | undefined
      return r ? r.due_at : null
    },

    runInsert(mode: string, score: number, mistakes: number, durationMs: number): void {
      pz.runInsert.run(mode, score, mistakes, durationMs, Date.now())
    },
    runBest(mode: string): number {
      return (pz.runBest.get(mode) as { best: number | null }).best ?? 0
    },

    dailyGet(date: string): { date: string; puzzleId: string; target: number; status: DailyStatus } | null {
      const r = pz.dailyGet.get(date) as { date: string; puzzle_id: string; target: number; status: DailyStatus } | undefined
      return r ? { date: r.date, puzzleId: r.puzzle_id, target: r.target, status: r.status } : null
    },
    dailyInsert(date: string, puzzleId: string, target: number): void {
      pz.dailyInsert.run(date, puzzleId, target, Date.now())
    },
    dailySetStatus(date: string, status: DailyStatus): void {
      pz.dailySetStatus.run(status, date)
    },
    dailySolvedDates(limit = 400): string[] {
      return (pz.dailySolved.all(limit) as { date: string }[]).map((r) => r.date)
    }
  }
}

export interface PuzzleAttemptRow {
  puzzleId: string
  mode: string
  success: boolean
  timeMs: number
  hints: number
  puzzleRating: number
  ratingBefore: number | null
  ratingAfter: number | null
  createdAt?: number
}

type SrsRow = {
  ease: number
  interval_days: number
  reps: number
  lapses: number
  due_at: number
  last_at: number | null
  payload: string
}

function mapSrs(r: SrsRow): SrsState & { payload: unknown } {
  let payload: unknown = {}
  try {
    payload = JSON.parse(r.payload)
  } catch {
    /* bozuk yük: boş say */
  }
  return {
    ease: r.ease,
    intervalDays: r.interval_days,
    reps: r.reps,
    lapses: r.lapses,
    dueAt: r.due_at,
    lastAt: r.last_at,
    payload
  }
}

function preparePuzzleStatements(db: DB) {
  return {
    seen: db.prepare(
      'SELECT puzzle_id FROM puzzle_attempts GROUP BY puzzle_id ORDER BY MAX(created_at) DESC LIMIT ?'
    ),
    attemptCount: db.prepare('SELECT COUNT(*) AS n FROM puzzle_attempts WHERE puzzle_id = ?'),
    ratedAttemptCount: db.prepare(
      "SELECT COUNT(*) AS n FROM puzzle_attempts WHERE puzzle_id = ? AND mode IN ('rated', 'theme')"
    ),
    attemptInsert: db.prepare(`
      INSERT INTO puzzle_attempts(puzzle_id, mode, success, time_ms, hints, puzzle_rating, rating_before, rating_after, created_at)
      VALUES(@puzzleId, @mode, @success, @timeMs, @hints, @puzzleRating, @ratingBefore, @ratingAfter, @createdAt)`),
    totals: db.prepare('SELECT COUNT(*) AS attempts, COALESCE(SUM(success), 0) AS solved FROM puzzle_attempts'),
    attemptsSince: db.prepare(
      'SELECT puzzle_id, success, mode, created_at FROM puzzle_attempts WHERE created_at >= ? ORDER BY created_at'
    ),
    srsGet: db.prepare(
      'SELECT ease, interval_days, reps, lapses, due_at, last_at, payload FROM srs_cards WHERE deck = ? AND ref = ?'
    ),
    srsUpsert: db.prepare(`
      INSERT INTO srs_cards(deck, ref, payload, ease, interval_days, reps, lapses, due_at, last_at, created_at)
      VALUES(@deck, @ref, @payload, @ease, @interval, @reps, @lapses, @due, @last, @now)
      ON CONFLICT(deck, ref) DO UPDATE SET ease = excluded.ease, interval_days = excluded.interval_days,
        reps = excluded.reps, lapses = excluded.lapses, due_at = excluded.due_at, last_at = excluded.last_at`),
    srsDue: db.prepare('SELECT ref FROM srs_cards WHERE deck = ? AND due_at <= ? ORDER BY due_at LIMIT ?'),
    srsCounts: db.prepare(`
      SELECT SUM(due_at <= @now) AS due, COUNT(*) AS total, SUM(interval_days >= @learned) AS learned
      FROM srs_cards WHERE deck = @deck`),
    srsNextDue: db.prepare('SELECT due_at FROM srs_cards WHERE deck = ? AND due_at > ? ORDER BY due_at LIMIT 1'),
    runInsert: db.prepare(
      'INSERT INTO puzzle_runs(mode, score, mistakes, duration_ms, created_at) VALUES(?, ?, ?, ?, ?)'
    ),
    runBest: db.prepare('SELECT MAX(score) AS best FROM puzzle_runs WHERE mode = ?'),
    dailyGet: db.prepare('SELECT date, puzzle_id, target, status FROM daily_puzzles WHERE date = ?'),
    dailyInsert: db.prepare('INSERT INTO daily_puzzles(date, puzzle_id, target, status, created_at) VALUES(?, ?, ?, \'pending\', ?)'),
    dailySetStatus: db.prepare("UPDATE daily_puzzles SET status = ? WHERE date = ? AND status = 'pending'"),
    dailySolved: db.prepare("SELECT date FROM daily_puzzles WHERE status = 'solved' ORDER BY date DESC LIMIT ?")
  }
}

export type Repo = ReturnType<typeof createRepo>
