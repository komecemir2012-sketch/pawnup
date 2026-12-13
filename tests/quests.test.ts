/** Günlük görevler: tarihten kararlı seçim, ilerleme, tam gün / seri ve yeni rozetler */
import { describe, expect, it } from 'vitest'
import { badgeStates, emptyDay, type StatsDay, type StatsGame, type StatsRaw } from '../src/shared/insights'
import { QUESTS, questStates, questsFor, questSummary } from '../src/shared/quests'

const raw = (days: StatsDay[], games: StatsGame[] = [], today = '2026-12-13'): StatsRaw => ({
  now: Date.parse(`${today}T12:00:00`),
  today,
  ratings: { game: { rating: 1200, count: 0 }, puzzle: { rating: 1200, count: 0 } } as StatsRaw['ratings'],
  ratingHistory: { game: [], puzzle: [] } as unknown as StatsRaw['ratingHistory'],
  games,
  themes: [],
  days,
  due: { puzzles: 0, mine: 0, openings: 0 },
  totals: { puzzleAttempts: 0, puzzlesSolved: 0, reviewedGames: 0, repertoires: 0, bestRush: 0, dailySolvedToday: false },
  lessonsDone: [],
  endgamesWon: []
})

/** Her görevi bitiren bol etkinlikli gün */
const busy = (day: string): StatsDay => ({ ...emptyDay(day), puzzles: 20, solved: 12, games: 3, lessons: 2, openings: 1, endgames: 1, tools: 1 })
const winOn = (day: string, id: number): StatsGame => ({
  id,
  createdAt: new Date(`${day}T10:00:00`).getTime(),
  color: 'w',
  outcome: 'win',
  rated: true,
  botElo: 800,
  timeControl: '5+0',
  plies: 40,
  eco: null,
  opening: null,
  accuracy: null,
  phases: null
})

describe('günlük görevler', () => {
  it('her gün bir bulmaca, bir oyun, bir çalışma görevi; aynı gün aynı görevler', () => {
    const a = questsFor('2026-12-13')
    expect(a.map((q) => q.slot)).toEqual(['puzzle', 'game', 'study'])
    expect(questsFor('2026-12-13').map((q) => q.id)).toEqual(a.map((q) => q.id))
    // bir ay içinde görevler değişir
    const ids = new Set(Array.from({ length: 30 }, (_, i) => questsFor(`2026-11-${String(i + 1).padStart(2, '0')}`).map((q) => q.id).join()))
    expect(ids.size).toBeGreaterThan(5)
    expect(new Set(QUESTS.map((q) => q.id)).size).toBe(QUESTS.length)
  })

  it('ilerleme o günün etkinliğinden; galibiyet görevi o günün oyunlarından', () => {
    const today = '2026-12-13'
    const empty = questStates(raw([]), today)
    expect(empty.every((q) => !q.done && q.current === 0)).toBe(true)
    const full = questStates(raw([busy(today)], [winOn(today, 1)]), today)
    expect(full.every((q) => q.done)).toBe(true)
    expect(full.every((q) => q.current === q.target)).toBe(true)
  })

  it('tam gün sayısı ve seri', () => {
    const days = ['2026-12-09', '2026-12-10', '2026-12-11', '2026-12-13']
    const r = raw(days.map(busy), days.map((d, i) => winOn(d, i)))
    const s = questSummary(r)
    expect(s.fullDays).toBe(4)
    expect(s.best).toBe(3)
    expect(s.streak).toBe(1)
    // bugün henüz bitmediyse seri dünden sayılır
    const r2 = raw(days.slice(0, 3).map(busy), days.slice(0, 3).map((d, i) => winOn(d, i)), '2026-12-12')
    expect(questSummary(r2).streak).toBe(3)
  })

  it('görev rozetleri', () => {
    const days = ['2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13']
    const st = badgeStates(raw(days.map(busy), days.map((d, i) => winOn(d, i))), { levelsComplete: [], endgamesTotal: 10 })
    const by = Object.fromEntries(st.map((b) => [b.id, b]))
    expect(by['quests-1'].earned).toBe(true)
    expect(by['quests-streak-5'].earned).toBe(true)
    expect(by['quests-7'].earned).toBe(false)
    expect(by['quests-7'].current).toBe(5)
  })
})
