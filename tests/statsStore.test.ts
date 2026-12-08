import Database from 'better-sqlite3'
import { describe, expect, it } from 'vitest'
import { migrate } from '../src/main/db'
import { createStatsStore } from '../src/main/statsStore'
import { colorStats, streaks, weakThemes } from '../src/shared/insights'

const DAY = 86_400_000
const NOW = new Date(2026, 11, 8, 12, 0, 0).getTime()

function fresh() {
  const db = new Database(':memory:')
  migrate(db)
  const themesOf = (ids: string[]): Map<string, string[]> => new Map(ids.map((id) => [id, [Number(id.slice(1)) % 2 ? 'fork' : 'pin']]))
  return { db, stats: createStatsStore(db, themesOf, () => NOW) }
}

const insertGame = (db: InstanceType<typeof Database>) =>
  db.prepare(
    `INSERT INTO games(created_at, mode, rated, white, black, user_color, bot_elo, time_control, result, termination, plies, pgn, eco, opening, review, acc_white, acc_black)
     VALUES(@t, @mode, 1, 'A', 'B', @color, 900, '5+0', @result, 'checkmate', 40, '*', 'C50', 'İtalyan Açılışı', @review, 71.5, 64)`
  )

describe('istatistik deposu (ham veri)', () => {
  it('yalnızca bitmiş bot oyunlarını sayar; sonucu kullanıcının rengine göre çevirir', () => {
    const { db, stats } = fresh()
    const ins = insertGame(db)
    const review = JSON.stringify({ white: { phases: { opening: 90, middlegame: 70, endgame: null } }, black: { phases: { opening: 50, middlegame: 40, endgame: 30 } } })
    ins.run({ t: NOW - DAY, mode: 'bot', color: 'w', result: '1-0', review })
    ins.run({ t: NOW - DAY, mode: 'bot', color: 'b', result: '1-0', review })
    ins.run({ t: NOW, mode: 'bot', color: 'b', result: '1/2-1/2', review: null })
    ins.run({ t: NOW, mode: 'bot', color: 'w', result: '*', review: null }) // bitmemiş
    ins.run({ t: NOW, mode: 'friend', color: null, result: '0-1', review: null }) // arkadaşla
    ins.run({ t: NOW, mode: 'import', color: null, result: '1-0', review: null }) // içe aktarılan

    const raw = stats.raw()
    expect(raw.games.map((g) => g.outcome)).toEqual(['win', 'loss', 'draw'])
    expect(raw.games[0]).toMatchObject({ color: 'w', accuracy: 71.5, phases: { opening: 90, middlegame: 70, endgame: null } })
    expect(raw.games[1]).toMatchObject({ color: 'b', accuracy: 64, phases: { opening: 50, middlegame: 40, endgame: 30 } })
    expect(raw.games[2].phases).toBeNull()
    expect(colorStats(raw.games).w).toMatchObject({ games: 1, win: 1 })
    // etkin günler: arkadaşla oyun da gün sayılır, içe aktarma sayılmaz
    expect(raw.days.map((d) => d.games)).toEqual([2, 2])
    expect(streaks(raw.days, raw.today).current).toBe(2)
    expect(raw.totals.reviewedGames).toBe(2)
  })

  it('bulmaca denemelerini temaya ve güne dağıtır', () => {
    const { db, stats } = fresh()
    const ins = db.prepare(
      "INSERT INTO puzzle_attempts(puzzle_id, mode, success, time_ms, hints, puzzle_rating, created_at) VALUES(?, 'rated', ?, 1000, 0, 1000, ?)"
    )
    for (let i = 0; i < 12; i++) ins.run(`p${i}`, i % 2 === 0 ? 1 : 0, NOW - (i % 3) * DAY) // çiftler (pin) doğru, tekler (fork) yanlış
    const raw = stats.raw()
    expect(raw.totals).toMatchObject({ puzzleAttempts: 12, puzzlesSolved: 6 })
    expect(raw.themes.find((t) => t.theme === 'fork')).toMatchObject({ attempts: 6, solved: 0 })
    expect(raw.themes.find((t) => t.theme === 'pin')).toMatchObject({ attempts: 6, solved: 6 })
    expect(weakThemes(raw.themes)[0].theme).toBe('fork')
    expect(raw.days).toHaveLength(3)
    expect(raw.days.reduce((s, d) => s + d.puzzles, 0)).toBe(12)
  })

  it('büyük veriyle hızlıdır (3.000 oyun, 30.000 deneme, 5.000 etkinlik)', () => {
    const { db, stats } = fresh()
    const game = insertGame(db)
    const attempt = db.prepare(
      "INSERT INTO puzzle_attempts(puzzle_id, mode, success, time_ms, hints, puzzle_rating, created_at) VALUES(?, 'rated', ?, 1000, 0, 1000, ?)"
    )
    const activity = db.prepare("INSERT INTO activity(kind, ref, value, created_at) VALUES('lesson', 'x', 1, ?)")
    const history = db.prepare("INSERT INTO rating_history(kind, rating, rd, delta, ref_id, created_at) VALUES('game', ?, 80, 1, NULL, ?)")
    const review = JSON.stringify({
      white: { phases: { opening: 80, middlegame: 60, endgame: 50 } },
      black: { phases: { opening: 80, middlegame: 60, endgame: 50 } },
      moves: Array.from({ length: 80 }, (_, i) => ({ ply: i, cls: 'good', best: 'e2e4', eval: 12, loss: 1.5 }))
    })
    db.transaction(() => {
      for (let i = 0; i < 3000; i++) {
        game.run({ t: NOW - (i % 400) * DAY, mode: 'bot', color: i % 2 ? 'w' : 'b', result: i % 3 ? '1-0' : '0-1', review })
        history.run(800 + (i % 300), NOW - (i % 400) * DAY)
      }
      for (let i = 0; i < 30_000; i++) attempt.run(`p${i % 9000}`, i % 3 ? 1 : 0, NOW - (i % 400) * DAY)
      for (let i = 0; i < 5000; i++) activity.run(NOW - (i % 400) * DAY)
    })()

    stats.raw() // ısınma (ifadelerin derlenmesi)
    const t0 = performance.now()
    const raw = stats.raw()
    const ms = performance.now() - t0
    expect(raw.games).toHaveLength(3000)
    expect(raw.ratingHistory.game).toHaveLength(2000) // sınırlandırılmış
    expect(raw.days).toHaveLength(400)
    expect(ms).toBeLessThan(1500)
    console.log(`[perf] stats.raw() büyük veri: ${ms.toFixed(0)} ms`)
  })
})
