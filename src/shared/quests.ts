/**
 * Günlük görevler (1.4.0, saf + `tests/quests.test.ts`). Her gün üç görev: biri bulmaca, biri oyun, biri çalışma.
 * Seçim tarihten belirlenir (aynı gün her açılışta aynı görevler, profil verisi gerekmez); ilerleme yerel
 * istatistik özetinden (`StatsRaw.days` + bitmiş bot oyunları) hesaplanır. Böylece geçmiş günlerin görevleri de
 * sonradan hesaplanabilir (rozetler: "tüm görevleri bitirdiğin gün" sayısı, seri).
 * Metinler `quest.<id>` anahtarları ({n} = hedef).
 */
import { emptyDay, nextDateKey, type StatsDay, type StatsGame, type StatsRaw } from './insights'
import { localDateKey, previousDateKey } from './puzzles'

export type QuestSlot = 'puzzle' | 'game' | 'study'

export interface QuestDef {
  id: string
  slot: QuestSlot
  target: number
  /** uygulamada gidilecek yer */
  route: string
  progress(day: StatsDay, gamesToday: readonly StatsGame[]): number
}

const study = (d: StatsDay): number => d.lessons + d.openings + d.endgames + d.tools

export const QUESTS: readonly QuestDef[] = [
  { id: 'solve-5', slot: 'puzzle', target: 5, route: '/puzzles/rated', progress: (d) => d.solved },
  { id: 'solve-10', slot: 'puzzle', target: 10, route: '/puzzles/rated', progress: (d) => d.solved },
  { id: 'attempt-15', slot: 'puzzle', target: 15, route: '/puzzles/rated', progress: (d) => d.puzzles },
  { id: 'play-1', slot: 'game', target: 1, route: '/play', progress: (d) => d.games },
  { id: 'play-2', slot: 'game', target: 2, route: '/play', progress: (d) => d.games },
  { id: 'win-1', slot: 'game', target: 1, route: '/play', progress: (_d, g) => g.filter((x) => x.outcome === 'win').length },
  { id: 'lesson-1', slot: 'study', target: 1, route: '/lessons', progress: (d) => d.lessons },
  { id: 'opening-1', slot: 'study', target: 1, route: '/openings', progress: (d) => d.openings },
  { id: 'endgame-1', slot: 'study', target: 1, route: '/endgames', progress: (d) => d.endgames },
  { id: 'tool-1', slot: 'study', target: 1, route: '/tools', progress: (d) => d.tools },
  { id: 'study-2', slot: 'study', target: 2, route: '/lessons', progress: (d) => study(d) }
]

const SLOTS: readonly QuestSlot[] = ['puzzle', 'game', 'study']

/** FNV-1a (32 bit): tarihten kararlı seçim */
function hash(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h
}

/** O günün üç görevi (bulmaca, oyun, çalışma) */
export function questsFor(dayKey: string): QuestDef[] {
  return SLOTS.map((slot) => {
    const pool = QUESTS.filter((q) => q.slot === slot)
    return pool[hash(`${dayKey}:${slot}`) % pool.length]
  })
}

export interface QuestState {
  id: string
  slot: QuestSlot
  target: number
  current: number
  done: boolean
  route: string
}

const gamesOn = (raw: Pick<StatsRaw, 'games'>, dayKey: string): StatsGame[] =>
  raw.games.filter((g) => localDateKey(new Date(g.createdAt)) === dayKey)

export function questStates(raw: Pick<StatsRaw, 'days' | 'games'>, dayKey: string): QuestState[] {
  const day = raw.days.find((d) => d.day === dayKey) ?? emptyDay(dayKey)
  const games = gamesOn(raw, dayKey)
  return questsFor(dayKey).map((q) => {
    const cur = q.progress(day, games)
    return { id: q.id, slot: q.slot, target: q.target, current: Math.min(cur, q.target), done: cur >= q.target, route: q.route }
  })
}

export const allQuestsDone = (raw: Pick<StatsRaw, 'days' | 'games'>, dayKey: string): boolean =>
  questStates(raw, dayKey).every((q) => q.done)

export interface QuestSummary {
  /** üç görevin hepsinin bittiği gün sayısı */
  fullDays: number
  /** bugün dahil (bugün bitmediyse dünden geriye) art arda tam gün */
  streak: number
  best: number
}

/** Görev geçmişi: etkinlik olan günlere bakar (etkinlik olmayan gün zaten tamamlanmamıştır) */
export function questSummary(raw: Pick<StatsRaw, 'days' | 'games' | 'today'>): QuestSummary {
  const full = new Set(raw.days.filter((d) => allQuestsDone(raw, d.day)).map((d) => d.day))
  let best = 0
  for (const d of full) {
    if (full.has(previousDateKey(d))) continue
    let n = 0
    let k = d
    while (full.has(k)) {
      n++
      k = nextDateKey(k)
    }
    best = Math.max(best, n)
  }
  let streak = 0
  let k = full.has(raw.today) ? raw.today : previousDateKey(raw.today)
  while (full.has(k)) {
    streak++
    k = previousDateKey(k)
  }
  return { fullDays: full.size, streak, best }
}
