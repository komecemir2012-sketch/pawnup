/**
 * İstatistik hesapları (Electron'dan bağımsız, testli).
 * Ana süreç ham özeti (`StatsRaw`) veritabanından toplar; buradaki saf işlevler onu
 * renk/açılış/evre/süre istatistiklerine, zayıf temalara, günlük plana, seriye, rozetlere ve haftalık özete çevirir.
 */
import type { RatingKind } from './api'
import { localDateKey, previousDateKey } from './puzzles'
import type { GamePhase } from './review'
import { questSummary } from './quests'

export type Outcome = 'win' | 'draw' | 'loss'

export interface StatsGame {
  id: number
  createdAt: number
  color: 'w' | 'b'
  outcome: Outcome
  rated: boolean
  botElo: number | null
  timeControl: string
  plies: number
  eco: string | null
  opening: string | null
  /** Kullanıcının isabeti (oyun incelendiyse) */
  accuracy: number | null
  phases: Record<GamePhase, number | null> | null
}

/** Bir günün etkinlik sayıları (yerel tarih). */
export interface StatsDay {
  day: string
  puzzles: number
  solved: number
  games: number
  lessons: number
  openings: number
  endgames: number
  tools: number
}

export interface ThemeStat {
  theme: string
  attempts: number
  solved: number
}

export interface RatingPoint {
  t: number
  rating: number
}

export interface StatsRaw {
  now: number
  today: string
  ratings: Record<RatingKind, { rating: number; count: number }>
  ratingHistory: Record<RatingKind, RatingPoint[]>
  games: StatsGame[]
  /** İçe aktarılmış ve rengin bilindiği oyunlar (yalnızca zayıf yön raporunda kullanılır) */
  importedGames?: StatsGame[]
  themes: ThemeStat[]
  days: StatsDay[]
  due: { puzzles: number; mine: number; openings: number }
  totals: {
    puzzleAttempts: number
    puzzlesSolved: number
    reviewedGames: number
    repertoires: number
    bestRush: number
    dailySolvedToday: boolean
  }
  lessonsDone: string[]
  endgamesWon: string[]
}

export const emptyDay = (day: string): StatsDay => ({ day, puzzles: 0, solved: 0, games: 0, lessons: 0, openings: 0, endgames: 0, tools: 0 })

// ---------------------------------------------------------------------------
// Oyun istatistikleri

export interface GameTally {
  games: number
  win: number
  draw: number
  loss: number
  /** Puan yüzdesi: (galibiyet + beraberlik/2) / oyun */
  score: number
}

export function tally(games: readonly StatsGame[]): GameTally {
  const win = games.filter((g) => g.outcome === 'win').length
  const draw = games.filter((g) => g.outcome === 'draw').length
  const loss = games.length - win - draw
  return { games: games.length, win, draw, loss, score: games.length ? Math.round(((win + draw / 2) / games.length) * 100) : 0 }
}

const avg = (xs: number[]): number | null => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null)

export function colorStats(games: readonly StatsGame[]): Record<'w' | 'b', GameTally & { accuracy: number | null }> {
  const of = (c: 'w' | 'b'): GameTally & { accuracy: number | null } => {
    const list = games.filter((g) => g.color === c)
    return { ...tally(list), accuracy: avg(list.flatMap((g) => (g.accuracy === null ? [] : [g.accuracy]))) }
  }
  return { w: of('w'), b: of('b') }
}

export interface OpeningStat extends GameTally {
  name: string
  eco: string | null
  accuracy: number | null
}

/** En çok oynanan açılışlar (adı bilinen oyunlar). */
export function openingStats(games: readonly StatsGame[], limit = 8): OpeningStat[] {
  const groups = new Map<string, StatsGame[]>()
  for (const g of games) {
    if (!g.opening) continue
    const list = groups.get(g.opening) ?? []
    list.push(g)
    groups.set(g.opening, list)
  }
  return [...groups.entries()]
    .map(([name, list]) => ({
      name,
      eco: list.find((g) => g.eco)?.eco ?? null,
      ...tally(list),
      accuracy: avg(list.flatMap((g) => (g.accuracy === null ? [] : [g.accuracy])))
    }))
    .sort((a, b) => b.games - a.games || a.name.localeCompare(b.name))
    .slice(0, limit)
}

export const PHASES: readonly GamePhase[] = ['opening', 'middlegame', 'endgame']

export interface PhaseStats {
  phases: Record<GamePhase, { accuracy: number | null; games: number }>
  weakest: GamePhase | null
}

/** İncelenmiş oyunlardan evre başına ortalama isabet ve en zayıf evre. */
export function phaseStats(games: readonly StatsGame[]): PhaseStats {
  const phases = {} as PhaseStats['phases']
  for (const p of PHASES) {
    const xs = games.flatMap((g) => (g.phases && g.phases[p] !== null ? [g.phases[p] as number] : []))
    phases[p] = { accuracy: avg(xs), games: xs.length }
  }
  const known = PHASES.filter((p) => phases[p].accuracy !== null)
  const weakest = known.length >= 2 ? known.reduce((a, b) => (phases[b].accuracy! < phases[a].accuracy! ? b : a)) : null
  return { phases, weakest }
}

export function timeControlStats(games: readonly StatsGame[]): (GameTally & { timeControl: string; avgMoves: number })[] {
  const groups = new Map<string, StatsGame[]>()
  for (const g of games) {
    const list = groups.get(g.timeControl) ?? []
    list.push(g)
    groups.set(g.timeControl, list)
  }
  return [...groups.entries()]
    .map(([timeControl, list]) => ({
      timeControl,
      ...tally(list),
      avgMoves: Math.round(list.reduce((a, g) => a + g.plies, 0) / list.length / 2)
    }))
    .sort((a, b) => b.games - a.games || a.timeControl.localeCompare(b.timeControl))
}

// ---------------------------------------------------------------------------
// Zayıf temalar

/** Konu olmayan (evre, uzunluk, hedef, kaynak) Lichess etiketleri: zayıf tema hesabına girmez. */
export const NON_TOPIC_THEMES: ReadonlySet<string> = new Set([
  'opening', 'middlegame', 'endgame', 'pawnEndgame', 'rookEndgame', 'bishopEndgame', 'knightEndgame', 'queenEndgame',
  'queenRookEndgame', 'advantage', 'crushing', 'equality', 'oneMove', 'short', 'long', 'veryLong', 'master',
  'masterVsMaster', 'superGM', 'mate'
])

export interface WeakTheme extends ThemeStat {
  /** Başarı yüzdesi */
  rate: number
}

/** Başarı oranı en düşük `n` tema (en az `minAttempts` deneme). */
export function weakThemes(themes: readonly ThemeStat[], n = 3, minAttempts = 5): WeakTheme[] {
  return themes
    .filter((t) => !NON_TOPIC_THEMES.has(t.theme) && t.attempts >= minAttempts)
    .map((t) => ({ ...t, rate: Math.round((t.solved / t.attempts) * 100) }))
    .sort((a, b) => a.rate - b.rate || b.attempts - a.attempts || a.theme.localeCompare(b.theme))
    .slice(0, n)
}

// ---------------------------------------------------------------------------
// Seri ve günlük hedef

export const isActiveDay = (d: StatsDay): boolean => d.puzzles + d.games + d.lessons + d.openings + d.endgames + d.tools > 0

export interface Streaks {
  current: number
  best: number
  activeToday: boolean
}

/** Art arda etkin gün sayısı. Bugün henüz etkinlik yoksa dünkü seri korunur. */
export function streaks(days: readonly StatsDay[], today: string): Streaks {
  const active = new Set(days.filter(isActiveDay).map((d) => d.day))
  const activeToday = active.has(today)
  let current = 0
  let day = activeToday ? today : previousDateKey(today)
  while (active.has(day)) {
    current++
    day = previousDateKey(day)
  }
  let best = 0
  for (const d of active) {
    if (active.has(nextDateKey(d))) continue // yalnızca serinin son gününden geriye say
    let n = 0
    let k = d
    while (active.has(k)) {
      n++
      k = previousDateKey(k)
    }
    best = Math.max(best, n)
  }
  return { current, best: Math.max(best, current), activeToday }
}

export function nextDateKey(key: string): string {
  const [y, m, d] = key.split('-').map(Number)
  return localDateKey(new Date(y, m - 1, d + 1))
}

export interface DailyGoal {
  puzzles: number
  games: number
  /** Ders, açılış, oyun sonu ya da araç çalışması */
  study: number
}

export const DEFAULT_GOAL: DailyGoal = { puzzles: 10, games: 1, study: 1 }
export const GOAL_LIMITS: Record<keyof DailyGoal, [number, number]> = { puzzles: [0, 100], games: [0, 20], study: [0, 10] }

export function normalizeGoal(v: unknown): DailyGoal {
  const o = (v && typeof v === 'object' ? v : {}) as Partial<Record<keyof DailyGoal, unknown>>
  const out = { ...DEFAULT_GOAL }
  for (const k of Object.keys(DEFAULT_GOAL) as (keyof DailyGoal)[]) {
    const n = o[k]
    if (typeof n === 'number' && Number.isFinite(n)) out[k] = Math.max(GOAL_LIMITS[k][0], Math.min(GOAL_LIMITS[k][1], Math.round(n)))
  }
  return out
}

export const studyCount = (d: StatsDay): number => d.lessons + d.openings + d.endgames + d.tools

export interface GoalProgress {
  items: { kind: keyof DailyGoal; done: number; target: number }[]
  /** 0-100 */
  pct: number
  met: boolean
}

export function goalProgress(goal: DailyGoal, day: StatsDay): GoalProgress {
  const done: Record<keyof DailyGoal, number> = { puzzles: day.puzzles, games: day.games, study: studyCount(day) }
  const items = (Object.keys(goal) as (keyof DailyGoal)[]).filter((k) => goal[k] > 0).map((kind) => ({ kind, done: done[kind], target: goal[kind] }))
  if (items.length === 0) return { items, pct: 100, met: true }
  const pct = Math.round((items.reduce((a, i) => a + Math.min(1, i.done / i.target), 0) / items.length) * 100)
  return { items, pct, met: items.every((i) => i.done >= i.target) }
}

export const dayOf = (raw: Pick<StatsRaw, 'days'>, key: string): StatsDay => raw.days.find((d) => d.day === key) ?? emptyDay(key)

// ---------------------------------------------------------------------------
// Otomatik günlük plan

export type PlanKind = 'daily' | 'review' | 'theme' | 'puzzles' | 'mine' | 'opening' | 'lesson' | 'endgame' | 'game'

export interface PlanTask {
  kind: PlanKind
  route: string
  done: boolean
  /** Hedef adet (bulmaca sayısı vb.) */
  count?: number
  /** kind = 'theme' için tema kimliği */
  theme?: string
  /** kind = 'lesson' için ders kimliği */
  lessonId?: string
}

/**
 * Bugünün antrenman planı: günün bulmacası, vadesi gelen tekrarlar, en zayıf tema,
 * açılış tekrarı, sıradaki ders ve bir oyun.
 */
export function dailyPlan(raw: StatsRaw, nextLessonId: string | null, goal: DailyGoal = DEFAULT_GOAL): PlanTask[] {
  const today = dayOf(raw, raw.today)
  const tasks: PlanTask[] = [{ kind: 'daily', route: '/puzzles/daily', done: raw.totals.dailySolvedToday }]
  if (raw.due.puzzles > 0) tasks.push({ kind: 'review', route: '/puzzles/review', done: false, count: Math.min(raw.due.puzzles, 10) })
  const puzzleTarget = Math.max(5, goal.puzzles)
  const weak = weakThemes(raw.themes, 1)[0]
  if (weak) tasks.push({ kind: 'theme', route: `/puzzles/train?theme=${weak.theme}`, done: today.puzzles >= puzzleTarget, count: puzzleTarget, theme: weak.theme })
  else tasks.push({ kind: 'puzzles', route: '/puzzles/rated', done: today.puzzles >= puzzleTarget, count: puzzleTarget })
  if (raw.due.mine > 0) tasks.push({ kind: 'mine', route: '/puzzles/mine', done: false, count: raw.due.mine })
  if (raw.due.openings > 0) tasks.push({ kind: 'opening', route: '/openings', done: false, count: raw.due.openings })
  if (nextLessonId) tasks.push({ kind: 'lesson', route: `/lessons/${nextLessonId}`, done: today.lessons > 0, lessonId: nextLessonId })
  // incelenen oyunlarda en zayıf evre oyun sonuysa bir oyun sonu alıştırması
  if (phaseStats(raw.games).weakest === 'endgame') tasks.push({ kind: 'endgame', route: '/endgames', done: today.endgames > 0 })
  tasks.push({ kind: 'game', route: '/play', done: today.games >= Math.max(1, goal.games) })
  return tasks
}

/** Görevin yaklaşık süresi (dakika); planın toplam süresini göstermek için. */
export function planMinutes(task: PlanTask): number {
  switch (task.kind) {
    case 'daily':
      return 2
    case 'review':
    case 'mine':
      return Math.max(2, Math.ceil((task.count ?? 5) * 0.6))
    case 'theme':
    case 'puzzles':
      return Math.max(3, Math.ceil((task.count ?? 5) * 0.8))
    case 'opening':
      return 3
    case 'lesson':
      return 5
    case 'endgame':
      return 4
    case 'game':
      return 10
  }
}

// ---------------------------------------------------------------------------
// Haftalık özet

export interface WeekStats extends GameTally {
  puzzles: number
  solved: number
  study: number
  activeDays: number
  accuracy: number | null
  ratingDelta: Record<RatingKind, number>
}

/** `today` dahil son `n` günün anahtarları (eskiden yeniye). */
export function lastDays(today: string, n: number): string[] {
  const out = [today]
  while (out.length < n) out.unshift(previousDateKey(out[0]))
  return out
}

function ratingDelta(points: readonly RatingPoint[], from: number, to: number): number {
  const inside = points.filter((p) => p.t >= from && p.t < to)
  if (inside.length === 0) return 0
  const before = [...points].reverse().find((p) => p.t < from)
  const start = before ? before.rating : inside[0].rating
  return Math.round(inside[inside.length - 1].rating - start)
}

function weekOf(raw: StatsRaw, keys: string[]): WeekStats {
  const set = new Set(keys)
  const days = raw.days.filter((d) => set.has(d.day))
  const games = raw.games.filter((g) => set.has(localDateKey(new Date(g.createdAt))))
  const [y, m, d] = keys[0].split('-').map(Number)
  const from = new Date(y, m - 1, d).getTime()
  const [y2, m2, d2] = keys[keys.length - 1].split('-').map(Number)
  const to = new Date(y2, m2 - 1, d2 + 1).getTime()
  return {
    ...tally(games),
    puzzles: days.reduce((a, x) => a + x.puzzles, 0),
    solved: days.reduce((a, x) => a + x.solved, 0),
    study: days.reduce((a, x) => a + studyCount(x), 0),
    activeDays: days.filter(isActiveDay).length,
    accuracy: avg(games.flatMap((g) => (g.accuracy === null ? [] : [g.accuracy]))),
    ratingDelta: { game: ratingDelta(raw.ratingHistory.game, from, to), puzzle: ratingDelta(raw.ratingHistory.puzzle, from, to) }
  }
}

/** Son 7 gün ve ondan önceki 7 gün (karşılaştırma için), ayrıca gün gün etkinlik. */
export function weeklySummary(raw: StatsRaw): { week: WeekStats; prev: WeekStats; days: StatsDay[] } {
  const keys = lastDays(raw.today, 14)
  const cur = keys.slice(7)
  return { week: weekOf(raw, cur), prev: weekOf(raw, keys.slice(0, 7)), days: cur.map((k) => dayOf(raw, k)) }
}

// ---------------------------------------------------------------------------
// Rozetler

export interface BadgeContext {
  /** Tüm dersleri biten seviyeler */
  levelsComplete: number[]
  endgamesTotal: number
}

export interface BadgeDef {
  id: string
  name: string
  desc: string
  /** [şimdiki, hedef] */
  progress(raw: StatsRaw, ctx: BadgeContext): [number, number]
}

const wins = (raw: StatsRaw): StatsGame[] => raw.games.filter((g) => g.outcome === 'win')
const bestBotWin = (raw: StatsRaw): number => Math.max(0, ...wins(raw).map((g) => g.botElo ?? 0))
const bestAccuracy = (raw: StatsRaw): number => Math.max(0, ...raw.games.map((g) => g.accuracy ?? 0))
const LEVEL_BADGES = ['Çırak', 'Taktikçi', 'Stratejist', 'Usta adayı']

export const BADGES: readonly BadgeDef[] = [
  { id: 'first-game', name: 'İlk hamle', desc: 'Bota karşı ilk oyununu bitir.', progress: (r) => [r.games.length, 1] },
  { id: 'games-10', name: 'Isınma turu', desc: '10 oyun oyna.', progress: (r) => [r.games.length, 10] },
  { id: 'games-50', name: 'Tahta kurdu', desc: '50 oyun oyna.', progress: (r) => [r.games.length, 50] },
  { id: 'first-win', name: 'İlk zafer', desc: 'Bir oyun kazan.', progress: (r) => [wins(r).length, 1] },
  { id: 'wins-10', name: 'Galibiyet serisi', desc: '10 oyun kazan.', progress: (r) => [wins(r).length, 10] },
  { id: 'bot-1200', name: 'Kulüp oyuncusu', desc: '1200 ve üzeri bir botu yen.', progress: (r) => [Math.min(bestBotWin(r), 1200), 1200] },
  { id: 'bot-1600', name: 'Dev avcısı', desc: '1600 ve üzeri bir botu yen.', progress: (r) => [Math.min(bestBotWin(r), 1600), 1600] },
  { id: 'accuracy-90', name: 'Keskin nişancı', desc: 'Bir oyunu %90 ve üzeri isabetle bitir.', progress: (r) => [Math.min(Math.floor(bestAccuracy(r)), 90), 90] },
  { id: 'reviewer', name: 'Öz eleştiri', desc: '5 oyununu incele.', progress: (r) => [r.totals.reviewedGames, 5] },
  { id: 'puzzles-50', name: 'Bulmaca meraklısı', desc: '50 bulmaca çöz.', progress: (r) => [r.totals.puzzlesSolved, 50] },
  { id: 'puzzles-250', name: 'Taktik ustası', desc: '250 bulmaca çöz.', progress: (r) => [r.totals.puzzlesSolved, 250] },
  { id: 'puzzles-1000', name: 'Bin bulmaca', desc: '1000 bulmaca çöz.', progress: (r) => [r.totals.puzzlesSolved, 1000] },
  { id: 'rush-10', name: 'Hızlı eller', desc: 'Bulmaca Sprinti’nde 10 puan yap.', progress: (r) => [r.totals.bestRush, 10] },
  { id: 'rush-20', name: 'Şimşek', desc: 'Bulmaca Sprinti’nde 20 puan yap.', progress: (r) => [r.totals.bestRush, 20] },
  { id: 'streak-3', name: 'Üç gün üst üste', desc: '3 gün art arda çalış.', progress: (r) => [streaks(r.days, r.today).best, 3] },
  { id: 'streak-7', name: 'Bir hafta', desc: '7 gün art arda çalış.', progress: (r) => [streaks(r.days, r.today).best, 7] },
  { id: 'streak-30', name: 'Demir irade', desc: '30 gün art arda çalış.', progress: (r) => [streaks(r.days, r.today).best, 30] },
  { id: 'repertoire', name: 'Hazırlıklı', desc: 'Bir açılış repertuvarı oluştur.', progress: (r) => [r.totals.repertoires, 1] },
  ...LEVEL_BADGES.map(
    (name, i): BadgeDef => ({
      id: `level-${i + 1}`,
      name,
      desc: `Seviye ${i + 1} derslerinin tümünü bitir.`,
      progress: (_r, ctx) => [ctx.levelsComplete.includes(i + 1) ? 1 : 0, 1]
    })
  ),
  { id: 'endgame-first', name: 'Son söz', desc: 'Bir oyun sonu alıştırmasını başar.', progress: (r) => [r.endgamesWon.length, 1] },
  { id: 'endgame-all', name: 'Oyun sonu uzmanı', desc: 'Tüm oyun sonu alıştırmalarını başar.', progress: (r, ctx) => [r.endgamesWon.length, ctx.endgamesTotal] },
  // 1.4.0: günlük görevler ve daha uzun hedefler
  { id: 'quests-1', name: 'Görev tamam', desc: 'Bir günün üç görevini de bitir.', progress: (r) => [questSummary(r).fullDays, 1] },
  { id: 'quests-7', name: 'Görev avcısı', desc: 'Yedi gün tüm günlük görevleri bitir.', progress: (r) => [questSummary(r).fullDays, 7] },
  { id: 'quests-streak-5', name: 'Kesintisiz', desc: 'Beş gün art arda tüm günlük görevleri bitir.', progress: (r) => [questSummary(r).best, 5] },
  { id: 'games-100', name: 'Yüzüncü oyun', desc: '100 oyun oyna.', progress: (r) => [r.games.length, 100] },
  { id: 'bot-2000', name: 'Usta avcısı', desc: '2000 ve üzeri bir botu yen.', progress: (r) => [Math.min(bestBotWin(r), 2000), 2000] },
  { id: 'reviewer-25', name: 'Analizci', desc: '25 oyununu incele.', progress: (r) => [r.totals.reviewedGames, 25] }
]

export interface BadgeState {
  id: string
  name: string
  desc: string
  earned: boolean
  current: number
  target: number
}

export function badgeStates(raw: StatsRaw, ctx: BadgeContext): BadgeState[] {
  return BADGES.map((b) => {
    const [cur, target] = b.progress(raw, ctx)
    return { id: b.id, name: b.name, desc: b.desc, earned: target > 0 && cur >= target, current: Math.min(cur, target), target }
  })
}

// ---------------------------------------------------------------------------
// Grafik

/** Çok uzun puan geçmişini çizim için seyreltir (ilk ve son nokta korunur). */
export function downsample<T>(points: readonly T[], max: number): T[] {
  if (points.length <= max) return [...points]
  const out: T[] = []
  const step = (points.length - 1) / (max - 1)
  for (let i = 0; i < max; i++) out.push(points[Math.round(i * step)])
  return out
}
