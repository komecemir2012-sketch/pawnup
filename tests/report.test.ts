import { describe, expect, it } from 'vitest'
import { dailyPlan, emptyDay, planMinutes, type StatsGame, type StatsRaw } from '../src/shared/insights'
import { baseMinutes, weaknessReport } from '../src/shared/report'
import { nameMatches, prepareImport } from '../src/renderer/src/features/library/importPgn'

let gid = 0
const game = (p: Partial<StatsGame>): StatsGame => ({
  id: ++gid,
  createdAt: 0,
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
const raw = (p: Partial<StatsRaw>): StatsRaw => ({
  now: 0,
  today: '2026-12-09',
  ratings: { game: { rating: 800, count: 0 }, puzzle: { rating: 1000, count: 0 } },
  ratingHistory: { game: [], puzzle: [] },
  games: [],
  themes: [],
  days: [emptyDay('2026-12-09')],
  due: { puzzles: 0, mine: 0, openings: 0 },
  totals: { puzzleAttempts: 0, puzzlesSolved: 0, reviewedGames: 0, repertoires: 0, bestRush: 0, dailySolvedToday: false },
  lessonsDone: [],
  endgamesWon: [],
  ...p
})

describe('zayıf yön raporu', () => {
  it('veri yokken bulgu yok, yetersiz veri işaretli', () => {
    const r = weaknessReport(raw({}))
    expect(r.findings).toEqual([])
    expect(r.enough).toBe(false)
  })

  it('zayıf tema, evre, renk ve açılış bulguları öncelik sırasıyla', () => {
    const phases = (o: number, m: number, e: number): StatsGame['phases'] => ({ opening: o, middlegame: m, endgame: e })
    const games = [
      ...Array.from({ length: 4 }, () => game({ color: 'w', outcome: 'win', accuracy: 80, phases: phases(90, 80, 60), opening: 'İtalyan' })),
      ...Array.from({ length: 4 }, () => game({ color: 'b', outcome: 'loss', accuracy: 60, phases: phases(88, 75, 55), opening: 'Sicilya' }))
    ]
    const r = weaknessReport(
      raw({
        games,
        themes: [
          { theme: 'fork', attempts: 10, solved: 9 },
          { theme: 'pin', attempts: 10, solved: 3 },
          { theme: 'mate', attempts: 10, solved: 1 } // konu olmayan etiket sayılmaz
        ],
        totals: { puzzleAttempts: 30, puzzlesSolved: 13, reviewedGames: 8, repertoires: 0, bestRush: 0, dailySolvedToday: false }
      })
    )
    const kinds = r.findings.map((f) => f.kind)
    expect(kinds).toContain('theme')
    expect(kinds).toContain('phase')
    expect(kinds).toContain('color')
    expect(kinds).toContain('opening')
    expect(r.findings.find((f) => f.kind === 'theme')).toMatchObject({ theme: 'pin', value: 30, severity: 3, route: '/puzzles/train?theme=pin' })
    expect(r.findings.find((f) => f.kind === 'phase')).toMatchObject({ phase: 'endgame', route: '/endgames', severity: 3 })
    expect(r.findings.find((f) => f.kind === 'color')).toMatchObject({ color: 'b', value: 0, other: 100 })
    expect(r.findings.find((f) => f.kind === 'opening')).toMatchObject({ opening: 'Sicilya', value: 0 })
    // önem sırası azalan
    const sev = r.findings.map((f) => f.severity)
    expect([...sev].sort((a, b) => b - a)).toEqual(sev)
    expect(r.strengths.map((s) => s.kind)).toEqual(expect.arrayContaining(['theme', 'phase', 'opening', 'color']))
    expect(r.enough).toBe(true)
  })

  it('içe aktarılan oyunlar da hesaba katılır', () => {
    const imported = Array.from({ length: 5 }, () => game({ outcome: 'loss', opening: 'Fransız', timeControl: '5400+30' }))
    const r = weaknessReport(raw({ importedGames: imported }))
    expect(r.basis).toMatchObject({ games: 5, imported: 5 })
    expect(r.findings.find((f) => f.kind === 'opening')).toMatchObject({ opening: 'Fransız', severity: 3 })
  })

  it('hızlı oyunlarda düşüş ve incelenmemiş oyunlar', () => {
    const games = [
      ...Array.from({ length: 4 }, () => game({ timeControl: '3+0', outcome: 'loss' })),
      ...Array.from({ length: 4 }, () => game({ timeControl: '15+10', outcome: 'win' }))
    ]
    const kinds = weaknessReport(raw({ games })).findings.map((f) => f.kind)
    expect(kinds).toContain('speed')
    expect(kinds).toContain('unreviewed')
  })

  it('süre kontrolü dakikaya çevrilir', () => {
    expect(baseMinutes('3+2')).toBe(3)
    expect(baseMinutes('600+0')).toBe(10)
    expect(baseMinutes('-')).toBeNull()
  })
})

describe('günlük plan eklentileri', () => {
  it('en zayıf evre oyun sonuysa plana oyun sonu girer; süre tahmini', () => {
    const g = (e: number): StatsGame => game({ phases: { opening: 90, middlegame: 85, endgame: e }, accuracy: 80 })
    const plan = dailyPlan(raw({ games: [g(50), g(55)] }), null)
    expect(plan.map((t) => t.kind)).toEqual(['daily', 'puzzles', 'endgame', 'game'])
    expect(plan.reduce((a, t) => a + planMinutes(t), 0)).toBeGreaterThanOrEqual(15)
  })
})

describe('PGN içe aktarma: kullanıcı adı', () => {
  it('adlar sadeleştirilip eşleştirilir', () => {
    expect(nameMatches('Kömeç, Emir', 'emir kömeç')).toBe(true)
    expect(nameMatches('KOMEC Emir', 'Emir Kömeç')).toBe(true)
    expect(nameMatches('Ahmet Yılmaz', 'Emir')).toBe(false)
    expect(nameMatches('', 'Emir')).toBe(false)
  })

  it('eşleşen taraf kullanıcının rengi olur', () => {
    const pgn = '[White "Ali Veli"]\n[Black "Kömeç, Emir"]\n[Result "0-1"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 0-1\n'
    expect(prepareImport(pgn, 'Emir Kömeç').inputs[0].userColor).toBe('b')
    expect(prepareImport(pgn).inputs[0].userColor).toBeNull()
  })
})
