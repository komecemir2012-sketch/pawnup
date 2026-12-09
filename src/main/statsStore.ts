import type { DB } from './db'
import type { RatingKind } from '../shared/api'
import { emptyDay, type Outcome, type StatsDay, type StatsGame, type StatsRaw, type ThemeStat } from '../shared/insights'
import { localDateKey } from '../shared/puzzles'
import type { GamePhase } from '../shared/review'

/** Etkinlik günlüğündeki tür → günlük sayaç alanı. */
const ACTIVITY_FIELD: Record<string, keyof Omit<StatsDay, 'day'>> = {
  lesson: 'lessons',
  opening: 'openings',
  'opening-quiz': 'openings',
  endgame: 'endgames',
  tool: 'tools'
}

const HISTORY_LIMIT = 2000

/**
 * İstatistik ekranı için ham özet. Yalnızca okur; ağır JSON (inceleme) ayrıştırılmaz,
 * gereken alanlar SQLite `json_extract` ile çekilir.
 * `themesOf`: bulmaca kimliklerinin temaları (salt okunur bulmaca veritabanından).
 */
export function createStatsStore(db: DB, themesOf: (ids: string[]) => Map<string, string[]>, clock: () => number = Date.now) {
  const q = {
    ratings: db.prepare('SELECT kind, rating, count FROM ratings'),
    history: db.prepare(
      'SELECT rating, created_at FROM (SELECT id, rating, created_at FROM rating_history WHERE kind = ? ORDER BY created_at DESC, id DESC LIMIT ?) ORDER BY created_at, id'
    ),
    games: db.prepare(`
      SELECT id, created_at, rated, user_color, bot_elo, time_control, result, plies, eco, opening, acc_white, acc_black,
        CASE WHEN review IS NULL THEN NULL
             WHEN user_color = 'w' THEN json_extract(review, '$.white.phases')
             ELSE json_extract(review, '$.black.phases') END AS phases
      FROM games
      WHERE mode = ? AND user_color IN ('w', 'b') AND result != '*'
      ORDER BY created_at, id`),
    gameDays: db.prepare("SELECT created_at FROM games WHERE mode IN ('bot', 'friend') AND result != '*'"),
    attemptDays: db.prepare('SELECT created_at, success FROM puzzle_attempts'),
    attemptsByPuzzle: db.prepare('SELECT puzzle_id, COUNT(*) AS attempts, SUM(success) AS solved FROM puzzle_attempts GROUP BY puzzle_id'),
    activity: db.prepare('SELECT kind, created_at FROM activity'),
    due: db.prepare('SELECT COUNT(*) AS n FROM srs_cards WHERE deck = ? AND due_at <= ?'),
    dueLike: db.prepare("SELECT COUNT(*) AS n FROM srs_cards WHERE deck LIKE 'rep:%' AND due_at <= ?"),
    totals: db.prepare('SELECT COUNT(*) AS attempts, COALESCE(SUM(success), 0) AS solved FROM puzzle_attempts'),
    reviewed: db.prepare("SELECT COUNT(*) AS n FROM games WHERE review IS NOT NULL AND mode = 'bot'"),
    repertoires: db.prepare('SELECT COUNT(*) AS n FROM repertoires'),
    bestRush: db.prepare("SELECT COALESCE(MAX(score), 0) AS n FROM puzzle_runs WHERE mode IN ('rush3', 'rush5')"),
    daily: db.prepare('SELECT status FROM daily_puzzles WHERE date = ?'),
    kv: db.prepare("SELECT key, value FROM kv WHERE key LIKE 'lesson:%' OR key LIKE 'endgame:%'")
  }
  const n = (stmt: { get(...a: unknown[]): unknown }, ...args: unknown[]): number => (stmt.get(...args) as { n: number }).n

  return {
    raw(): StatsRaw {
      const now = clock()
      const today = localDateKey(new Date(now))

      const ratings: StatsRaw['ratings'] = { game: { rating: 800, count: 0 }, puzzle: { rating: 1000, count: 0 } }
      for (const r of q.ratings.all() as { kind: RatingKind; rating: number; count: number }[]) {
        if (r.kind in ratings) ratings[r.kind] = { rating: r.rating, count: r.count }
      }
      const historyOf = (kind: RatingKind): { t: number; rating: number }[] =>
        (q.history.all(kind, HISTORY_LIMIT) as { rating: number; created_at: number }[]).map((r) => ({ t: r.created_at, rating: r.rating }))

      const gamesOf = (mode: 'bot' | 'import'): StatsGame[] => (
        q.games.all(mode) as {
          id: number
          created_at: number
          rated: number
          user_color: 'w' | 'b'
          bot_elo: number | null
          time_control: string
          result: string
          plies: number
          eco: string | null
          opening: string | null
          acc_white: number | null
          acc_black: number | null
          phases: string | null
        }[]
      ).map((g) => {
        const outcome: Outcome = g.result === '1/2-1/2' ? 'draw' : (g.result === '1-0') === (g.user_color === 'w') ? 'win' : 'loss'
        let phases: Record<GamePhase, number | null> | null = null
        if (g.phases) {
          try {
            phases = JSON.parse(g.phases) as Record<GamePhase, number | null>
          } catch {
            phases = null
          }
        }
        return {
          id: g.id,
          createdAt: g.created_at,
          color: g.user_color,
          outcome,
          rated: g.rated === 1,
          botElo: g.bot_elo,
          timeControl: g.time_control,
          plies: g.plies,
          eco: g.eco,
          opening: g.opening,
          accuracy: g.user_color === 'w' ? g.acc_white : g.acc_black,
          phases
        }
      })
      const games = gamesOf('bot')
      const importedGames = gamesOf('import')

      // gün gün sayaçlar (yerel tarih JS'te hesaplanır: arayüzle aynı gün sınırı)
      const days = new Map<string, StatsDay>()
      const dayOf = (ts: number): StatsDay => {
        const key = localDateKey(new Date(ts))
        let d = days.get(key)
        if (!d) days.set(key, (d = emptyDay(key)))
        return d
      }
      for (const r of q.attemptDays.all() as { created_at: number; success: number }[]) {
        const d = dayOf(r.created_at)
        d.puzzles++
        if (r.success) d.solved++
      }
      for (const r of q.gameDays.all() as { created_at: number }[]) dayOf(r.created_at).games++
      for (const r of q.activity.all() as { kind: string; created_at: number }[]) {
        const field = ACTIVITY_FIELD[r.kind]
        if (field) dayOf(r.created_at)[field]++
      }

      // tema başarıları
      const perPuzzle = q.attemptsByPuzzle.all() as { puzzle_id: string; attempts: number; solved: number }[]
      const themeMap = themesOf(perPuzzle.map((p) => p.puzzle_id))
      const themes = new Map<string, ThemeStat>()
      for (const p of perPuzzle) {
        for (const theme of themeMap.get(p.puzzle_id) ?? []) {
          let t = themes.get(theme)
          if (!t) themes.set(theme, (t = { theme, attempts: 0, solved: 0 }))
          t.attempts += p.attempts
          t.solved += p.solved
        }
      }

      const totals = q.totals.get() as { attempts: number; solved: number }
      const lessonsDone: string[] = []
      const endgamesWon: string[] = []
      for (const r of q.kv.all() as { key: string; value: string }[]) {
        try {
          const v = JSON.parse(r.value) as { done?: boolean; wins?: number }
          if (r.key.startsWith('lesson:') && v.done) lessonsDone.push(r.key.slice(7))
          if (r.key.startsWith('endgame:') && (v.wins ?? 0) > 0) endgamesWon.push(r.key.slice(8))
        } catch {
          // bozuk kayıt yok sayılır
        }
      }

      return {
        now,
        today,
        ratings,
        ratingHistory: { game: historyOf('game'), puzzle: historyOf('puzzle') },
        games,
        importedGames,
        themes: [...themes.values()].sort((a, b) => b.attempts - a.attempts),
        days: [...days.values()].sort((a, b) => a.day.localeCompare(b.day)),
        due: { puzzles: n(q.due, 'puzzle', now), mine: n(q.due, 'mine', now), openings: n(q.dueLike, now) },
        totals: {
          puzzleAttempts: totals.attempts,
          puzzlesSolved: totals.solved,
          reviewedGames: n(q.reviewed),
          repertoires: n(q.repertoires),
          bestRush: n(q.bestRush),
          dailySolvedToday: (q.daily.get(today) as { status: string } | undefined)?.status === 'solved'
        },
        lessonsDone,
        endgamesWon
      }
    }
  }
}

export type StatsStore = ReturnType<typeof createStatsStore>
