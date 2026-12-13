/**
 * Hata profilim: incelenmiş oyunlardaki hataları (koç kalıpları + inceleme sınıfları) ve bulmaca temalarındaki
 * başarısızlıkları toplayıp "sürekli yaptığın hatalar" listesine çevirir. Saf fonksiyonlar → Vitest.
 *
 * Bir hata = oyuncunun `mistake | miss | blunder` sınıflı hamlesi. Kategorisi ilk koç kalıbının konusundan
 * (`MOTIF_TOPIC`), kalıp yoksa incelemenin hata nedeninden gelir; ikisi de yoksa "konumsal".
 */
import { MOTIF_TOPIC, TOPIC_TRAINING, gameCoachNotes, type CoachMotif, type CoachTopic } from './coach'
import { phaseOf, type GamePhase, type GameReview, type MoveClass } from './review'

/** Koç konularına ek iki kategori: kaçırılan kazanç (hesap) ve somut kalıbı olmayan konumsal hata */
export type MistakeCategory = CoachTopic | 'calc' | 'positional'

export const CATEGORY_TRAINING: Record<MistakeCategory, { theme: string; lesson: string }> = {
  ...TOPIC_TRAINING,
  calc: { theme: 'long', lesson: 'l4-hesaplama' },
  positional: { theme: 'quietMove', lesson: 'l4-plan-yapma' }
}

export const MISTAKE_CATEGORIES: readonly MistakeCategory[] = ['mate', 'backRank', 'f7', 'hanging', 'fork', 'pin', 'opening', 'calc', 'positional']

export interface MistakeEvent {
  ply: number
  cls: MoveClass
  category: MistakeCategory
  phase: GamePhase
  motif: CoachMotif | null
  /** Kazanma yüzdesi kaybı */
  loss: number
}

const SERIOUS: ReadonlySet<MoveClass> = new Set(['mistake', 'miss', 'blunder'])

/** Bir oyundaki oyuncu hataları (renk = oyuncunun rengi). */
export function playerMistakes(review: GameReview, uciMoves: string[], color: 'w' | 'b'): MistakeEvent[] {
  const notes = gameCoachNotes(review, uciMoves)
  const out: MistakeEvent[] = []
  review.moves.forEach((m, i) => {
    if (m.color !== color || !SERIOUS.has(m.cls)) return
    const motif = (notes[i] ?? []).map((n) => n.motif).find((x) => MOTIF_TOPIC[x] !== null) ?? null
    let category: MistakeCategory
    if (motif) category = MOTIF_TOPIC[motif] as CoachTopic
    else if (m.reason === 'allowsMate' || m.reason === 'missedMate') category = 'mate'
    else if (m.reason === 'hangs' || m.reason === 'losesMaterial') category = 'hanging'
    else if (m.reason === 'missedWin' || m.cls === 'miss') category = 'calc'
    else category = 'positional'
    out.push({ ply: m.ply, cls: m.cls, category, phase: phaseOf(m.ply, review.split), motif, loss: Math.round(m.loss) })
  })
  return out
}

export interface ProfileGame {
  id: number
  createdAt: number
  mistakes: MistakeEvent[]
  /** Oyuncunun isabeti (yoksa null) */
  accuracy: number | null
}

export interface ProfileThemeStat {
  theme: string
  attempts: number
  solved: number
}

export interface CategoryStat {
  category: MistakeCategory
  count: number
  /** Kaç oyunda görüldü */
  games: number
  /** Oyun başına (bakılan bütün oyunlara göre) */
  perGame: number
  /** Yeni yarı ile eski yarının oyun başı karşılaştırması */
  trend: 'up' | 'down' | 'flat'
  /** En büyük kayıplı örnekler (incelemeye gitmek için), en çok 3 */
  examples: { gameId: number; ply: number; loss: number }[]
  theme: string
  lesson: string
}

export interface MistakeProfile {
  games: number
  mistakes: number
  perGame: number
  categories: CategoryStat[]
  phases: Record<GamePhase, number>
  classes: { mistake: number; miss: number; blunder: number }
  /** Oyun başı hata, eskiden yeniye (grafik için) */
  series: { gameId: number; count: number; accuracy: number | null }[]
  /** Bulmacada zayıf temalar (en az 5 deneme, başarı < %60) */
  weakThemes: { theme: string; rate: number; attempts: number }[]
  /** Genel eğilim: yeni oyunlarda oyun başı hata azalıyor mu */
  trend: 'up' | 'down' | 'flat'
}

const round1 = (x: number): number => Math.round(x * 10) / 10

function trendOf(recent: number, older: number, haveBoth: boolean): 'up' | 'down' | 'flat' {
  if (!haveBoth) return 'flat'
  if (recent >= older * 1.25 && recent - older >= 0.2) return 'up'
  if (recent <= older * 0.75 && older - recent >= 0.2) return 'down'
  return 'flat'
}

/**
 * Hata profili. `games` en yeni önce verilir; en çok `limit` oyuna bakılır.
 * Eğilim: oyunlar ikiye bölünür (yeni yarı / eski yarı), oyun başı sayı karşılaştırılır (en az 4 oyun).
 */
export function mistakeProfile(games: readonly ProfileGame[], themes: readonly ProfileThemeStat[] = [], limit = 20): MistakeProfile {
  const list = games.slice(0, limit)
  const half = Math.floor(list.length / 2)
  const recent = list.slice(0, half)
  const older = list.slice(half)
  const haveBoth = list.length >= 4
  const phases: Record<GamePhase, number> = { opening: 0, middlegame: 0, endgame: 0 }
  const classes = { mistake: 0, miss: 0, blunder: 0 }
  const by = new Map<MistakeCategory, { count: number; games: Set<number>; recent: number; older: number; ex: { gameId: number; ply: number; loss: number }[] }>()
  let total = 0
  list.forEach((g, gi) => {
    for (const e of g.mistakes) {
      total++
      phases[e.phase]++
      if (e.cls === 'mistake' || e.cls === 'miss' || e.cls === 'blunder') classes[e.cls]++
      const cur = by.get(e.category) ?? { count: 0, games: new Set<number>(), recent: 0, older: 0, ex: [] }
      cur.count++
      cur.games.add(g.id)
      if (gi < half) cur.recent++
      else cur.older++
      cur.ex.push({ gameId: g.id, ply: e.ply, loss: e.loss })
      by.set(e.category, cur)
    }
  })
  const n = Math.max(1, list.length)
  const categories: CategoryStat[] = [...by.entries()]
    .map(([category, v]) => ({
      category,
      count: v.count,
      games: v.games.size,
      perGame: round1(v.count / n),
      trend: trendOf(v.recent / Math.max(1, recent.length), v.older / Math.max(1, older.length), haveBoth),
      examples: [...v.ex].sort((a, b) => b.loss - a.loss).slice(0, 3),
      ...CATEGORY_TRAINING[category]
    }))
    .sort((a, b) => b.games - a.games || b.count - a.count || MISTAKE_CATEGORIES.indexOf(a.category) - MISTAKE_CATEGORIES.indexOf(b.category))
  const countOf = (gs: readonly ProfileGame[]): number => gs.reduce((a, g) => a + g.mistakes.length, 0)
  const weak = themes
    .filter((t) => t.attempts >= 5)
    .map((t) => ({ theme: t.theme, rate: Math.round((t.solved / t.attempts) * 100), attempts: t.attempts }))
    .filter((t) => t.rate < 60)
    .sort((a, b) => a.rate - b.rate || b.attempts - a.attempts)
    .slice(0, 3)
  return {
    games: list.length,
    mistakes: total,
    perGame: round1(total / n),
    categories,
    phases,
    classes,
    series: [...list].reverse().map((g) => ({ gameId: g.id, count: g.mistakes.length, accuracy: g.accuracy })),
    weakThemes: weak,
    trend: trendOf(countOf(recent) / Math.max(1, recent.length), countOf(older) / Math.max(1, older.length), haveBoth)
  }
}
