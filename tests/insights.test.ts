import Database from 'better-sqlite3'
import { describe, expect, it } from 'vitest'
import { migrate } from '../src/main/db'
import { createExtraStore } from '../src/main/extraStore'
import { createStatsStore } from '../src/main/statsStore'
import {
  BADGES,
  badgeStates,
  colorStats,
  dailyPlan,
  DEFAULT_GOAL,
  downsample,
  emptyDay,
  goalProgress,
  lastDays,
  normalizeGoal,
  openingStats,
  phaseStats,
  streaks,
  tally,
  timeControlStats,
  weakThemes,
  weeklySummary,
  type StatsDay,
  type StatsGame,
  type StatsRaw
} from '../src/shared/insights'
import { localDateKey } from '../src/shared/puzzles'

const DAY = 86_400_000
/** 2026-12-08 12:00 yerel saat */
const NOON = new Date(2026, 11, 8, 12, 0, 0).getTime()

let gid = 0
const game = (p: Partial<StatsGame>): StatsGame => ({
  id: ++gid,
  createdAt: NOON,
  color: 'w',
  outcome: 'win',
  rated: true,
  botElo: 800,
  timeControl: '5+0',
  plies: 60,
  eco: null,
  opening: null,
  accuracy: null,
  phases: null,
  ...p
})
const day = (key: string, p: Partial<StatsDay>): StatsDay => ({ ...emptyDay(key), ...p })
const raw = (p: Partial<StatsRaw>): StatsRaw => ({
  now: NOON,
  today: '2026-12-08',
  ratings: { game: { rating: 800, count: 0 }, puzzle: { rating: 1000, count: 0 } },
  ratingHistory: { game: [], puzzle: [] },
  games: [],
  themes: [],
  days: [],
  due: { puzzles: 0, mine: 0, openings: 0 },
  totals: { puzzleAttempts: 0, puzzlesSolved: 0, reviewedGames: 0, repertoires: 0, bestRush: 0, dailySolvedToday: false },
  lessonsDone: [],
  endgamesWon: [],
  ...p
})

describe('oyun istatistikleri', () => {
  const games = [
    game({ color: 'w', outcome: 'win', opening: 'İtalyan Açılışı', eco: 'C50', accuracy: 90, phases: { opening: 95, middlegame: 80, endgame: null } }),
    game({ color: 'w', outcome: 'loss', opening: 'İtalyan Açılışı', eco: 'C50', accuracy: 70, phases: { opening: 85, middlegame: 60, endgame: 50 } }),
    game({ color: 'b', outcome: 'draw', opening: 'Sicilya Savunması', eco: 'B20', timeControl: '10+0', plies: 80 }),
    game({ color: 'b', outcome: 'loss', timeControl: '10+0', plies: 40 })
  ]

  it('toplam, renk ve puan yüzdesi', () => {
    expect(tally(games)).toEqual({ games: 4, win: 1, draw: 1, loss: 2, score: 38 })
    const c = colorStats(games)
    expect(c.w).toMatchObject({ games: 2, win: 1, loss: 1, score: 50, accuracy: 80 })
    expect(c.b).toMatchObject({ games: 2, draw: 1, loss: 1, score: 25, accuracy: null })
    expect(tally([]).score).toBe(0)
  })

  it('açılışlar: adı olan oyunlar, en çok oynanan önce', () => {
    const o = openingStats(games)
    expect(o.map((x) => x.name)).toEqual(['İtalyan Açılışı', 'Sicilya Savunması'])
    expect(o[0]).toMatchObject({ eco: 'C50', games: 2, score: 50, accuracy: 80 })
  })

  it('evreler: ortalama isabet ve en zayıf evre', () => {
    const p = phaseStats(games)
    expect(p.phases.opening).toEqual({ accuracy: 90, games: 2 })
    expect(p.phases.middlegame).toEqual({ accuracy: 70, games: 2 })
    expect(p.phases.endgame).toEqual({ accuracy: 50, games: 1 })
    expect(p.weakest).toBe('endgame')
    expect(phaseStats([game({})]).weakest).toBeNull()
  })

  it('süre kontrolleri', () => {
    const t = timeControlStats(games)
    expect(t.map((x) => x.timeControl)).toEqual(['10+0', '5+0'])
    expect(t[0]).toMatchObject({ games: 2, avgMoves: 30, score: 25 })
  })
})

describe('zayıf temalar', () => {
  it('en düşük başarı oranı; konu olmayan etiketler ve az denemeler elenir', () => {
    const w = weakThemes([
      { theme: 'fork', attempts: 20, solved: 15 },
      { theme: 'pin', attempts: 10, solved: 3 },
      { theme: 'skewer', attempts: 8, solved: 4 },
      { theme: 'backRankMate', attempts: 6, solved: 5 },
      { theme: 'short', attempts: 50, solved: 1 },
      { theme: 'endgame', attempts: 50, solved: 1 },
      { theme: 'sacrifice', attempts: 2, solved: 0 }
    ])
    expect(w.map((x) => x.theme)).toEqual(['pin', 'skewer', 'fork'])
    expect(w[0].rate).toBe(30)
    expect(weakThemes([])).toEqual([])
  })
})

describe('seri ve günlük hedef', () => {
  it('seri: bugün etkinlik yoksa dünkü seri sürer; en iyi seri ayrı izlenir', () => {
    const days = [
      day('2026-11-20', { puzzles: 3 }),
      day('2026-11-21', { games: 1 }),
      day('2026-11-22', { lessons: 1 }),
      day('2026-11-23', { tools: 1 }),
      day('2026-12-06', { puzzles: 1 }),
      day('2026-12-07', { openings: 1 }),
      day('2026-12-05', {}) // sayaçları sıfır: etkin değil
    ]
    expect(streaks(days, '2026-12-08')).toEqual({ current: 2, best: 4, activeToday: false })
    expect(streaks([...days, day('2026-12-08', { endgames: 1 })], '2026-12-08')).toEqual({ current: 3, best: 4, activeToday: true })
    expect(streaks(days, '2026-12-10')).toEqual({ current: 0, best: 4, activeToday: false })
    expect(streaks([], '2026-12-08')).toEqual({ current: 0, best: 0, activeToday: false })
  })

  it('hedef: ilerleme yüzdesi ve tamamlanma', () => {
    const g = goalProgress(DEFAULT_GOAL, day('2026-12-08', { puzzles: 5, games: 1 }))
    expect(g.items).toEqual([
      { kind: 'puzzles', done: 5, target: 10 },
      { kind: 'games', done: 1, target: 1 },
      { kind: 'study', done: 0, target: 1 }
    ])
    expect(g.pct).toBe(50)
    expect(g.met).toBe(false)
    expect(goalProgress(DEFAULT_GOAL, day('x', { puzzles: 30, games: 2, lessons: 1 }))).toMatchObject({ pct: 100, met: true })
    expect(goalProgress({ puzzles: 0, games: 0, study: 0 }, emptyDay('x'))).toMatchObject({ pct: 100, met: true, items: [] })
  })

  it('hedef değerleri sınırlanır', () => {
    expect(normalizeGoal(null)).toEqual(DEFAULT_GOAL)
    expect(normalizeGoal({ puzzles: 500, games: -3, study: 2.4 })).toEqual({ puzzles: 100, games: 0, study: 2 })
    expect(normalizeGoal({ puzzles: 'x' })).toEqual(DEFAULT_GOAL)
  })
})

describe('günlük plan', () => {
  it('veri yokken: günün bulmacası, dereceli bulmaca, ders ve oyun', () => {
    const plan = dailyPlan(raw({}), 'l1-tahta-ve-degerler')
    expect(plan.map((t) => t.kind)).toEqual(['daily', 'puzzles', 'lesson', 'game'])
    expect(plan.every((t) => !t.done)).toBe(true)
    expect(plan[2].route).toBe('/lessons/l1-tahta-ve-degerler')
  })

  it('vadesi gelenler ve en zayıf tema plana girer; yapılanlar işaretlenir', () => {
    const plan = dailyPlan(
      raw({
        themes: [
          { theme: 'fork', attempts: 10, solved: 9 },
          { theme: 'pin', attempts: 10, solved: 2 }
        ],
        due: { puzzles: 25, mine: 2, openings: 4 },
        days: [day('2026-12-08', { puzzles: 12, solved: 8, games: 1, lessons: 1 })],
        totals: { puzzleAttempts: 20, puzzlesSolved: 11, reviewedGames: 0, repertoires: 1, bestRush: 0, dailySolvedToday: true }
      }),
      null
    )
    expect(plan.map((t) => t.kind)).toEqual(['daily', 'review', 'theme', 'mine', 'opening', 'game'])
    expect(plan.find((t) => t.kind === 'review')!.count).toBe(10)
    const theme = plan.find((t) => t.kind === 'theme')!
    expect(theme).toMatchObject({ theme: 'pin', route: '/puzzles/train?theme=pin', done: true })
    expect(plan.find((t) => t.kind === 'daily')!.done).toBe(true)
    expect(plan.find((t) => t.kind === 'game')!.done).toBe(true)
  })
})

describe('haftalık özet', () => {
  it('son 7 gün ile önceki 7 gün ayrılır; puan farkı pencere başındaki değere göre', () => {
    expect(lastDays('2026-12-08', 3)).toEqual(['2026-12-06', '2026-12-07', '2026-12-08'])
    const r = raw({
      games: [
        game({ createdAt: NOON, outcome: 'win', accuracy: 80 }),
        game({ createdAt: NOON - 2 * DAY, outcome: 'loss', accuracy: 60 }),
        game({ createdAt: NOON - 9 * DAY, outcome: 'draw' })
      ],
      days: [
        day('2026-12-08', { puzzles: 10, solved: 7, games: 1 }),
        day('2026-12-06', { games: 1, lessons: 2 }),
        day('2026-11-29', { puzzles: 4, solved: 4, games: 1 })
      ],
      ratingHistory: {
        game: [
          { t: NOON - 9 * DAY, rating: 800 },
          { t: NOON - 2 * DAY, rating: 780 },
          { t: NOON, rating: 815 }
        ],
        puzzle: [{ t: NOON, rating: 1040 }]
      }
    })
    const { week, prev, days } = weeklySummary(r)
    expect(week).toMatchObject({ games: 2, win: 1, loss: 1, puzzles: 10, solved: 7, study: 2, activeDays: 2, accuracy: 70 })
    expect(week.ratingDelta).toEqual({ game: 15, puzzle: 0 })
    expect(prev).toMatchObject({ games: 1, draw: 1, puzzles: 4, activeDays: 1 })
    expect(days).toHaveLength(7)
    expect(days[6].day).toBe('2026-12-08')
    expect(days[6].puzzles).toBe(10)
  })
})

describe('rozetler', () => {
  it('kimlikler benzersiz; ilerleme ve kazanma durumu', () => {
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length)
    const none = badgeStates(raw({}), { levelsComplete: [], endgamesTotal: 10 })
    expect(none.every((b) => !b.earned)).toBe(true)
    const some = badgeStates(
      raw({
        games: [game({ outcome: 'win', botElo: 1300, accuracy: 93.4 }), ...Array.from({ length: 9 }, () => game({ outcome: 'loss' }))],
        totals: { puzzleAttempts: 80, puzzlesSolved: 60, reviewedGames: 5, repertoires: 1, bestRush: 12, dailySolvedToday: false },
        days: [day('2026-12-06', { puzzles: 1 }), day('2026-12-07', { puzzles: 1 }), day('2026-12-08', { puzzles: 1 })],
        endgamesWon: ['eg-vezir']
      }),
      { levelsComplete: [1], endgamesTotal: 10 }
    )
    const earned = some.filter((b) => b.earned).map((b) => b.id)
    expect(earned).toEqual([
      'first-game',
      'games-10',
      'first-win',
      'bot-1200',
      'accuracy-90',
      'reviewer',
      'puzzles-50',
      'rush-10',
      'streak-3',
      'repertoire',
      'level-1',
      'endgame-first'
    ])
    expect(some.find((b) => b.id === 'puzzles-250')).toMatchObject({ current: 60, target: 250, earned: false })
    expect(some.find((b) => b.id === 'endgame-all')).toMatchObject({ current: 1, target: 10 })
  })
})

describe('grafik seyreltme', () => {
  it('ilk ve son nokta korunur', () => {
    const pts = Array.from({ length: 1000 }, (_, i) => i)
    const d = downsample(pts, 50)
    expect(d).toHaveLength(50)
    expect(d[0]).toBe(0)
    expect(d[49]).toBe(999)
    expect(downsample([1, 2, 3], 50)).toEqual([1, 2, 3])
  })
})

describe('istatistik deposu (SQLite)', () => {
  function fresh() {
    const db = new Database(':memory:')
    db.pragma('foreign_keys = ON')
    migrate(db)
    const now = { t: NOON }
    const themes = new Map<string, string[]>([
      ['p1', ['fork', 'short']],
      ['p2', ['pin', 'middlegame']]
    ])
    const stats = createStatsStore(db, (ids) => new Map(ids.filter((i) => themes.has(i)).map((i) => [i, themes.get(i)!])), () => now.t)
    return { db, now, stats, extra: createExtraStore(db, () => now.t) }
  }
  const insGame = (db: Database.Database, p: Record<string, unknown>): void => {
    db.prepare(
      `INSERT INTO games(created_at, mode, rated, white, black, user_color, bot_id, bot_elo, time_control, start_fen, result, termination, plies, pgn, eco, opening, tags, review, acc_white, acc_black)
       VALUES(@created_at, @mode, 1, 'A', 'B', @user_color, 'bot', @bot_elo, '5+0', NULL, @result, 'checkmate', 40, @pgn, @eco, @opening, '[]', @review, @acc_white, @acc_black)`
    ).run({ mode: 'bot', user_color: 'w', bot_elo: 900, eco: null, opening: null, review: null, acc_white: null, acc_black: null, ...p })
  }

  it('boş veritabanında güvenli varsayılanlar', () => {
    const { stats } = fresh()
    const r = stats.raw()
    expect(r.today).toBe(localDateKey(new Date(NOON)))
    expect(r.games).toEqual([])
    expect(r.days).toEqual([])
    expect(r.themes).toEqual([])
    expect(r.ratings.game).toEqual({ rating: 800, count: 0 })
    expect(r.due).toEqual({ puzzles: 0, mine: 0, openings: 0 })
    expect(r.totals.dailySolvedToday).toBe(false)
  })

  it('oyunlar, günler, temalar, vadesi gelenler ve ilerleme toplanır', () => {
    const { db, now, stats, extra } = fresh()
    const review = JSON.stringify({
      white: { accuracy: 88, phases: { opening: 95, middlegame: 82, endgame: null } },
      black: { accuracy: 60, phases: { opening: 70, middlegame: 55, endgame: null } }
    })
    insGame(db, { created_at: NOON - DAY, result: '1-0', pgn: 'a', eco: 'C50', opening: 'İtalyan Açılışı', review, acc_white: 88, acc_black: 60 })
    insGame(db, { created_at: NOON, result: '1-0', pgn: 'b', user_color: 'b' })
    insGame(db, { created_at: NOON, result: '*', pgn: 'c' }) // bitmemiş: sayılmaz
    insGame(db, { created_at: NOON, result: '1/2-1/2', pgn: 'd', mode: 'friend', user_color: null }) // gün sayacına girer, istatistiğe girmez
    insGame(db, { created_at: NOON, result: '0-1', pgn: 'e', mode: 'import', user_color: null })

    const att = db.prepare(
      "INSERT INTO puzzle_attempts(puzzle_id, mode, success, time_ms, hints, puzzle_rating, created_at) VALUES(?, 'rated', ?, 1000, 0, 1000, ?)"
    )
    att.run('p1', 1, NOON)
    att.run('p1', 0, NOON)
    att.run('p2', 0, NOON - DAY)
    att.run('p9', 1, NOON - DAY) // teması bilinmeyen bulmaca
    db.prepare("INSERT INTO rating_history(kind, rating, rd, delta, ref_id, created_at) VALUES('game', 812, 200, 12, 1, ?)").run(NOON - DAY)
    db.prepare("INSERT INTO rating_history(kind, rating, rd, delta, ref_id, created_at) VALUES('game', 825, 190, 13, 2, ?)").run(NOON)
    db.prepare("INSERT INTO ratings(kind, rating, rd, vol, count, updated_at) VALUES('game', 825, 190, 0.06, 2, ?)").run(NOON)
    db.prepare("INSERT INTO puzzle_runs(mode, score, mistakes, duration_ms, created_at) VALUES('rush3', 14, 3, 1000, ?)").run(NOON)
    db.prepare("INSERT INTO puzzle_runs(mode, score, mistakes, duration_ms, created_at) VALUES('survival', 40, 3, 1000, ?)").run(NOON)
    db.prepare("INSERT INTO daily_puzzles(date, puzzle_id, target, status, created_at) VALUES(?, 'p1', 1000, 'solved', ?)").run(localDateKey(new Date(NOON)), NOON)
    db.prepare("INSERT INTO srs_cards(deck, ref, ease, interval_days, reps, lapses, due_at, created_at) VALUES('puzzle', 'p2', 2.5, 1, 0, 1, ?, ?)").run(NOON - 1, NOON)
    db.prepare("INSERT INTO srs_cards(deck, ref, ease, interval_days, reps, lapses, due_at, created_at) VALUES('puzzle', 'p3', 2.5, 6, 1, 0, ?, ?)").run(NOON + DAY, NOON)

    const rep = extra.repCreate({ name: 'İtalyan', color: 'w', pgn: '1. e4 *', packId: null })
    extra.srsReview(`rep:${rep}`, 'e2e4', 0) // hemen tekrar vadesi
    extra.kvSet('lesson:l1-tahta-ve-degerler', { done: true, best: 100, attempts: 1, at: NOON })
    extra.kvSet('lesson:l1-sah-mat-pat', { done: false, best: 33, attempts: 1, at: NOON })
    extra.kvSet('endgame:eg-vezir', { wins: 2, attempts: 3, best: 9, at: NOON })
    extra.kvSet('endgame:eg-kale', { wins: 0, attempts: 1, best: null, at: NOON })
    extra.activityAdd('lesson', 'l1-tahta-ve-degerler', 100)
    extra.activityAdd('opening', '1', 1)
    extra.activityAdd('endgame', 'eg-vezir', 1)
    extra.activityAdd('tool', 'coords', 12)
    extra.activityAdd('bilinmeyen', '', 1)
    now.t = NOON + DAY // vadeler bir gün sonra sorgulanır

    const r = stats.raw()
    expect(r.games).toHaveLength(2)
    expect(r.games[0]).toMatchObject({
      color: 'w',
      outcome: 'win',
      opening: 'İtalyan Açılışı',
      accuracy: 88,
      phases: { opening: 95, middlegame: 82, endgame: null },
      botElo: 900
    })
    expect(r.games[1]).toMatchObject({ color: 'b', outcome: 'loss', accuracy: null, phases: null })

    const todayKey = localDateKey(new Date(NOON))
    const yesterdayKey = localDateKey(new Date(NOON - DAY))
    expect(r.days.map((d) => d.day)).toEqual([yesterdayKey, todayKey])
    expect(r.days[0]).toMatchObject({ puzzles: 2, solved: 1, games: 1 })
    expect(r.days[1]).toMatchObject({ puzzles: 2, solved: 1, games: 2, lessons: 1, openings: 1, endgames: 1, tools: 1 })

    expect(r.themes).toEqual([
      { theme: 'fork', attempts: 2, solved: 1 },
      { theme: 'short', attempts: 2, solved: 1 },
      { theme: 'pin', attempts: 1, solved: 0 },
      { theme: 'middlegame', attempts: 1, solved: 0 }
    ])
    expect(r.ratingHistory.game.map((p) => p.rating)).toEqual([812, 825])
    expect(r.ratings.game).toEqual({ rating: 825, count: 2 })
    expect(r.due).toEqual({ puzzles: 2, mine: 0, openings: 1 })
    expect(r.totals).toEqual({ puzzleAttempts: 4, puzzlesSolved: 2, reviewedGames: 1, repertoires: 1, bestRush: 14, dailySolvedToday: false })
    expect(r.lessonsDone).toEqual(['l1-tahta-ve-degerler'])
    expect(r.endgamesWon).toEqual(['eg-vezir'])
  })
})
