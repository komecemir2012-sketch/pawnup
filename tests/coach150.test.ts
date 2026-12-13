/** 1.5.0: Koça sor, hata profili, çalışma programı ve arena turnuvası kuralları */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { askCoach, movePrinciples } from '../src/shared/coachAsk'
import type { CoachInput } from '../src/shared/coach'
import { mistakeProfile, type MistakeEvent, type ProfileGame } from '../src/shared/mistakes'
import { autoDone, parseStoredPlan, planProgress, sessionSize, weekStartOf, weeklyPlan } from '../src/shared/studyPlan'
import { emptyDay } from '../src/shared/insights'
import type { EngineScore } from '../src/shared/evaluation'
import type { MoveClass, MoveReview } from '../src/shared/review'
import {
  ARENA,
  ARENA_SCHEDULE,
  arenaScore,
  arenaSlot,
  canPair,
  outcomeFor,
  rankStandings,
  tournamentState,
  upcomingSlots
} from '../supabase/functions/_shared/tournament'

const cp = (v: number): EngineScore => ({ type: 'cp', value: v })

function input(fen: string, uci: string, o: { cls?: MoveClass; best?: string; bestPv?: string[]; reply?: string[]; loss?: number; san?: string; bestSan?: string }): CoachInput {
  const color = fen.split(' ')[1] as 'w' | 'b'
  const move: MoveReview = {
    ply: 1,
    san: o.san ?? uci,
    uci,
    color,
    cls: o.cls ?? 'mistake',
    winBefore: 50,
    winAfter: 30,
    loss: o.loss ?? 20,
    accuracy: 40,
    scoreAfter: cp(0),
    best: o.best ?? null,
    bestSan: o.bestSan ?? o.best ?? null,
    bestLine: [],
    bestPv: o.bestPv ?? (o.best ? [o.best] : []),
    bestScore: cp(0)
  }
  return { fenBefore: fen, uci, move, replyPv: o.reply ?? [] }
}

describe('Koça sor: hamle ilkeleri', () => {
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

  it('açılışta merkez piyonu ve gelişim', () => {
    expect(movePrinciples(START, 'e2e4').map((p) => p.kind)).toContain('center')
    expect(movePrinciples(START, 'g1f3').map((p) => p.kind)).toContain('develop')
    expect(movePrinciples(START, 'a2a3')).toEqual([])
  })

  it('rok ve şahı yürütmek', () => {
    const fen = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4'
    expect(movePrinciples(fen, 'e1g1').map((p) => p.kind)).toContain('castle')
    expect(movePrinciples(fen, 'e1f1').map((p) => p.kind)).toContain('kingWalk')
  })

  it('mat ve karşılıksız alma', () => {
    expect(movePrinciples('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', 'a1a8')).toEqual([{ kind: 'mate', piece: 'r', square: 'a8' }])
    const free = movePrinciples('4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1', 'd1d5')
    expect(free[0]).toMatchObject({ kind: 'capture', piece: 'q', square: 'd5' })
  })

  it('saldırı altındaki taşı kurtarmak / bırakmak', () => {
    // siyah fil c6'daki piyonla saldırı altında: Fil kaçarsa savunma, başka hamle tehdidi bırakır
    const fen = '4k3/8/2p5/1B6/8/8/8/4K3 w - - 0 1'
    expect(movePrinciples(fen, 'b5a4').map((p) => p.kind)).toContain('defend')
    expect(movePrinciples(fen, 'e1d2').map((p) => p.kind)).toContain('ignoresThreat')
  })

  it('yeni tehdit: hamle eden taş korumasız bir taşa saldırıyor', () => {
    const r = movePrinciples('4k3/8/8/1r6/8/8/8/3QK3 w - - 0 1', 'd1d5')
    expect(r.map((p) => p.kind)).toContain('threat')
  })

  it('satırın sonundaki malzeme farkı', () => {
    // vezir korumasız: Vxd5 sonrası kale geri alamıyor → +9
    const fen = '4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1'
    const p = movePrinciples(fen, 'd1d5', ['e8e7'])
    expect(p.find((x) => x.kind === 'material')?.n).toBeGreaterThanOrEqual(8)
  })

  it('askCoach: en iyi hamlenin üstünlükleri, oynanan hamlenin kusurları; ortak olanlar atılır', () => {
    const fen = '4k3/8/2p5/1B6/8/8/8/4K3 w - - 0 1'
    const a = askCoach(input(fen, 'e1d2', { best: 'b5a4', san: 'Kd2', bestSan: 'Ba4' }))
    expect(a.good).toBe(false)
    expect(a.bestPoints.map((p) => p.kind)).toContain('defend')
    expect(a.playedPoints.map((p) => p.kind)).toContain('ignoresThreat')
    expect(a.best).toBe('Ba4')
  })

  it('askCoach: en iyi hamle oynandıysa övgü maddeleri', () => {
    const START2 = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
    const a = askCoach(input(START2, 'e2e4', { cls: 'best', best: 'e2e4', loss: 0 }), 'opening')
    expect(a.good).toBe(true)
    expect(a.playedPoints.map((p) => p.kind)).toContain('center')
    expect(a.bestPoints).toEqual([])
    expect(a.tip).toBe('opening')
  })

  it('askCoach: somut sebep yoksa "konumsal"', () => {
    const fen = '4k3/8/8/8/8/8/P7/4K3 w - - 0 1'
    const a = askCoach(input(fen, 'e1f1', { best: 'e1d1' }))
    expect(a.playedPoints).toEqual([{ kind: 'quiet' }])
  })
})

const ev = (category: MistakeEvent['category'], ply = 10, loss = 20, phase: MistakeEvent['phase'] = 'middlegame'): MistakeEvent => ({
  ply,
  cls: 'mistake',
  category,
  phase,
  motif: null,
  loss
})

describe('hata profili', () => {
  it('kategorileri oyun sayısına göre sıralar, örnekleri kayba göre seçer', () => {
    const games: ProfileGame[] = [
      { id: 5, createdAt: 5, accuracy: 70, mistakes: [ev('fork', 12, 30), ev('hanging', 20, 40)] },
      { id: 4, createdAt: 4, accuracy: 60, mistakes: [ev('fork', 8, 10)] },
      { id: 3, createdAt: 3, accuracy: null, mistakes: [ev('hanging', 30, 50, 'endgame')] },
      { id: 2, createdAt: 2, accuracy: 50, mistakes: [ev('fork', 5, 25)] }
    ]
    const p = mistakeProfile(games)
    expect(p.games).toBe(4)
    expect(p.mistakes).toBe(5)
    expect(p.categories[0]).toMatchObject({ category: 'fork', count: 3, games: 3, theme: 'fork' })
    expect(p.categories[0].examples[0]).toEqual({ gameId: 5, ply: 12, loss: 30 })
    expect(p.categories[1].category).toBe('hanging')
    expect(p.phases.endgame).toBe(1)
    expect(p.series.map((s) => s.gameId)).toEqual([2, 3, 4, 5])
  })

  it('eğilim: yeni oyunlarda daha az hata → down', () => {
    const many = (n: number): MistakeEvent[] => Array.from({ length: n }, () => ev('pin'))
    const games: ProfileGame[] = [0, 0, 0, 3, 3, 3].map((n, i) => ({ id: 10 - i, createdAt: 10 - i, accuracy: null, mistakes: many(n) }))
    const p = mistakeProfile(games)
    expect(p.trend).toBe('down')
    expect(p.categories[0].trend).toBe('down')
  })

  it('bulmacada zayıf temalar (≥ 5 deneme, < %60)', () => {
    const p = mistakeProfile([], [
      { theme: 'fork', attempts: 10, solved: 3 },
      { theme: 'pin', attempts: 4, solved: 0 },
      { theme: 'mateIn1', attempts: 10, solved: 9 }
    ])
    expect(p.weakThemes).toEqual([{ theme: 'fork', rate: 30, attempts: 10 }])
    expect(p.trend).toBe('flat')
  })
})

describe('kişisel çalışma programı', () => {
  const profile = mistakeProfile([
    { id: 2, createdAt: 2, accuracy: null, mistakes: [ev('fork'), ev('hanging', 40, 30, 'endgame'), ev('pin', 50, 30, 'endgame')] },
    { id: 1, createdAt: 1, accuracy: null, mistakes: [ev('fork'), ev('mate', 44, 30, 'endgame')] }
  ])
  const plan = weeklyPlan({
    weekStart: '2026-12-14',
    profile,
    rating: 900,
    dailyPuzzles: 10,
    nextLessons: ['l2-catal', 'l2-acmaz-ve-sis'],
    endgames: ['eg-vezir'],
    openingsDue: false
  })

  it('7 gün, pazartesiden başlar, her gün 2–3 görev, kimlikler eşsiz', () => {
    expect(plan).toHaveLength(7)
    expect(plan[0].day).toBe('2026-12-14')
    expect(plan[6].day).toBe('2026-12-20')
    for (const d of plan) expect(d.tasks.length).toBeGreaterThanOrEqual(2)
    const ids = plan.flatMap((d) => d.tasks.map((t) => t.id))
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('ilk gün en sık hatanın bulmaca oturumu + sıradaki ders; oyun sonu zayıfsa oyun sonu', () => {
    expect(plan[0].tasks[0]).toMatchObject({ kind: 'theme', theme: 'fork', count: 6 })
    expect(plan[0].tasks[0].route).toContain('/puzzles/train?theme=fork&session=6')
    expect(plan[0].tasks[1]).toMatchObject({ kind: 'lesson', lessonId: 'l2-catal' })
    expect(plan[2].tasks[0]).toMatchObject({ kind: 'endgame', endgameId: 'eg-vezir', route: '/endgames/eg-vezir' })
  })

  it('profil yoksa temel konular', () => {
    const p = weeklyPlan({ weekStart: '2026-12-14', profile: null, rating: 1600, dailyPuzzles: 20, nextLessons: [], endgames: [], openingsDue: true })
    expect(p[0].tasks[0]).toMatchObject({ theme: 'hangingPiece', count: 10 })
    expect(p[3].tasks[1].kind).toBe('openings')
  })

  it('kendiliğinden tamamlanan görevler ve ilerleme', () => {
    const day = { ...emptyDay('2026-12-15'), games: 1, puzzles: 3 }
    const tue = plan[1]
    expect(autoDone(tue.tasks[1], day)).toBe(true) // oyun
    expect(autoDone(tue.tasks[0], day)).toBe(false) // 6 bulmaca gerekir
    const pr = planProgress(plan, new Set([plan[0].tasks[0].id]), [day])
    expect(pr.done).toBe(2)
    expect(pr.total).toBe(plan.flatMap((d) => d.tasks).length)
  })

  it('haftanın pazartesisi, oturum boyu, kayıt doğrulama', () => {
    expect(weekStartOf(new Date(2026, 11, 13))).toBe('2026-12-07') // Pazar → önceki Pazartesi
    expect(weekStartOf(new Date(2026, 11, 14))).toBe('2026-12-14')
    expect(sessionSize(800, 3)).toBe(4)
    expect(sessionSize(1800, 50)).toBe(10)
    expect(parseStoredPlan({ version: 1, plan, checked: ['x', 3] }, '2026-12-14')?.checked).toEqual(['x'])
    expect(parseStoredPlan({ version: 1, plan, checked: [] }, '2026-12-21')).toBeNull()
  })
})

describe('arena turnuvası', () => {
  it('puan: 2/1/0, iki galibiyetten sonra × 2, beraberlik seriyi bitirir', () => {
    expect(arenaScore(0, 'win')).toEqual({ points: 2, streak: 1, fire: false })
    expect(arenaScore(1, 'win')).toEqual({ points: 2, streak: 2, fire: false })
    expect(arenaScore(2, 'win')).toEqual({ points: 4, streak: 3, fire: true })
    expect(arenaScore(3, 'draw')).toEqual({ points: 2, streak: 0, fire: true })
    expect(arenaScore(0, 'draw')).toEqual({ points: 1, streak: 0, fire: false })
    expect(arenaScore(5, 'loss')).toEqual({ points: 0, streak: 0, fire: true })
  })

  it('sonuç → kazanma/kaybetme', () => {
    expect(outcomeFor('1-0', 'w')).toBe('win')
    expect(outcomeFor('1-0', 'b')).toBe('loss')
    expect(outcomeFor('0-1', 'b')).toBe('win')
    expect(outcomeFor('1/2-1/2', 'w')).toBe('draw')
    expect(outcomeFor(null, 'w')).toBeNull()
  })

  it('durum ve eşleşme kesintisi', () => {
    const t = { starts_at: '2026-12-13T20:00:00.000Z', ends_at: '2026-12-13T20:45:00.000Z' }
    const at = (s: string): number => Date.parse(`2026-12-13T${s}Z`)
    expect(tournamentState(t, at('19:59:59'))).toBe('upcoming')
    expect(tournamentState(t, at('20:10:00'))).toBe('running')
    expect(tournamentState(t, at('20:45:00'))).toBe('finished')
    expect(canPair(t, at('20:44:00'))).toBe(true)
    expect(canPair(t, at('20:44:40'))).toBe(false)
  })

  it('sıralama: puan, galibiyet, daha az oyun, katılış', () => {
    const base = { draws: 0, losses: 0, streak: 0 }
    const r = rankStandings([
      { ...base, user_id: 'a', score: 6, wins: 3, games: 5, joined_at: '2026-12-13T20:00:00Z' },
      { ...base, user_id: 'b', score: 6, wins: 3, games: 3, joined_at: '2026-12-13T20:05:00Z' },
      { ...base, user_id: 'c', score: 8, wins: 3, games: 3, joined_at: '2026-12-13T20:06:00Z' },
      { ...base, user_id: 'd', score: 6, wins: 2, games: 4, joined_at: '2026-12-13T19:00:00Z' }
    ])
    expect(r.map((x) => `${x.rank}${x.user_id}`)).toEqual(['1c', '2b', '3a', '4d'])
  })

  it('saat başı yuvalar: 45 dk, süre kontrolü UTC saate göre sırayla', () => {
    const s = arenaSlot(Date.parse('2026-12-13T21:17:00Z'))
    expect(s).toEqual({ slot_key: 'arena-2026-12-13T21', tc: '3+2', starts_at: '2026-12-13T21:00:00.000Z', ends_at: '2026-12-13T21:45:00.000Z' })
    const up = upcomingSlots(Date.parse('2026-12-13T21:50:00Z'), 3)
    expect(up.map((x) => x.slot_key)).toEqual(['arena-2026-12-13T22', 'arena-2026-12-13T23', 'arena-2026-12-14T00'])
    expect(up.map((x) => x.tc)).toEqual(['5+0', '10+0', '3+0'])
  })

  it('SQL göçü aynı sabitleri kullanır', () => {
    const sql = readFileSync('supabase/migrations/20261213000104_tournaments.sql', 'utf8')
    expect(sql).toContain(`array[${ARENA_SCHEDULE.rotation.map((x) => `'${x}'`).join(', ')}]`)
    expect(sql).toContain(`interval '${ARENA_SCHEDULE.durationMin} minutes'`)
    expect(sql).toContain(`interval '${ARENA.pairingCutoffMs / 1000} seconds'`)
    expect(sql).toContain(`interval '${ARENA.queueFreshMs / 1000} seconds'`)
    expect(sql).toContain(`interval '${ARENA.rematchAvoidMs / 1000} seconds'`)
    expect(sql).toContain(`when 'win' then ${ARENA.win} when 'draw' then ${ARENA.draw} else ${ARENA.loss}`)
    expect(sql).toContain(`streak >= ${ARENA.fireAfter} then pts * 2`)
    // her yeni tabloda RLS
    for (const tbl of ['tournaments', 'tournament_players', 'tournament_queue']) expect(sql).toContain(`alter table public.${tbl} enable row level security`)
  })
})

describe('Koça sor: mat tehdidi', () => {
  // Çoban matı: 3...Af6?? Vxf7# ; doğrusu 3...Ve7 (f7'yi korur)
  const fen = 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3'
  it('mat bırakan hamle ve matı önleyen en iyi hamle', () => {
    expect(movePrinciples(fen, 'g8f6')).toContainEqual({ kind: 'allowsMate', move: 'Qxf7#' })
    expect(movePrinciples(fen, 'd8e7').map((p) => p.kind)).toContain('stopsMate')
    const a = askCoach(input(fen, 'g8f6', { best: 'd8e7', reply: ['h5f7'], loss: 52 }))
    expect(a.playedPoints[0]).toEqual({ kind: 'allowsMate', move: 'Qxf7#' })
    expect(a.bestPoints[0].kind).toBe('stopsMate')
  })
})

describe('program yenileme', () => {
  it('az veriyle kurulan plan yeni incelemeyle yenilenir', async () => {
    const { planNeedsRebuild } = await import('../src/shared/studyPlan')
    expect(planNeedsRebuild({ version: 1, plan: [], checked: [], basis: 0 }, 1)).toBe(true)
    expect(planNeedsRebuild({ version: 1, plan: [], checked: [], basis: 2 }, 2)).toBe(false)
    expect(planNeedsRebuild({ version: 1, plan: [], checked: [], basis: 6 }, 9)).toBe(false)
  })
})
