/**
 * Kişisel çalışma programı: hata profilinden (mistakes.ts), puandan, bulmaca zayıflıklarından ve günlük hedeften
 * haftalık (Pazartesi–Pazar) somut bir plan çıkarır. Her gün 2–3 görev: tema bulmaca oturumu, ders, oyun sonu
 * alıştırması, oyun + inceleme, kendi bulmacaların … İşaretler `kv: plan.week.<pazartesi>` (yapılan görev kimlikleri).
 * Aynı girdiyle aynı plan çıkar (deterministik): hafta boyunca değişmesin diye plan haftanın başında kaydedilir.
 * Saf fonksiyonlar → Vitest.
 */
import { CATEGORY_TRAINING, type MistakeCategory, type MistakeProfile } from './mistakes'
import { localDateKey } from './puzzles'
import type { StatsDay } from './insights'

export type StudyKind = 'theme' | 'lesson' | 'endgame' | 'game' | 'mine' | 'openings' | 'rush' | 'reviewGame'

export interface StudyTask {
  /** `<gün>:<sıra>` — işaretlerin anahtarı */
  id: string
  kind: StudyKind
  route: string
  /** kind = theme */
  theme?: string
  /** Bulmaca sayısı */
  count?: number
  /** kind = lesson */
  lessonId?: string
  /** kind = endgame */
  endgameId?: string
  /** Hangi hata kategorisi için (açıklama metni) */
  category?: MistakeCategory
}

export interface StudyDay {
  day: string
  /** 0 = Pazartesi … 6 = Pazar */
  weekday: number
  tasks: StudyTask[]
}

export interface StudyInput {
  /** Haftanın pazartesisi (YYYY-MM-DD, yerel) */
  weekStart: string
  profile: Pick<MistakeProfile, 'categories' | 'weakThemes' | 'phases' | 'games'> | null
  /** Oyun puanı (bulmaca sayısını ayarlamak için) */
  rating: number
  /** Günlük bulmaca hedefi */
  dailyPuzzles: number
  /** Rehberli yolda sıradaki dersler (en yakın önce) */
  nextLessons: string[]
  /** Henüz kazanılmamış oyun sonu alıştırmaları */
  endgames: string[]
  /** Vadesi gelen açılış tekrarı var mı */
  openingsDue: boolean
}

/** Tarihin bulunduğu haftanın pazartesisi */
export function weekStartOf(date: Date): string {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const wd = (d.getDay() + 6) % 7
  d.setDate(d.getDate() - wd)
  return localDateKey(d)
}

export function addDays(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number)
  return localDateKey(new Date(y, m - 1, d + n))
}

/** Puana göre bir oturumdaki bulmaca sayısı (hedefle sınırlı) */
export function sessionSize(rating: number, dailyPuzzles: number): number {
  const base = rating < 1000 ? 6 : rating < 1500 ? 8 : 10
  return Math.max(4, Math.min(base, dailyPuzzles > 0 ? dailyPuzzles : base))
}

const themeRoute = (theme: string, n: number, lesson?: string): string =>
  `/puzzles/train?theme=${theme}&session=${n}${lesson ? `&lesson=${lesson}` : ''}`

/**
 * Haftalık plan. Odak konuları: hata profilindeki ilk üç kategori; profil boşsa bulmacada zayıf temalar;
 * o da yoksa temel konular (korumasız taş, çatal, mat). Oyun sonu evresi zayıfsa (en çok hata) iki gün oyun sonu.
 */
export function weeklyPlan(input: StudyInput): StudyDay[] {
  const n = sessionSize(input.rating, input.dailyPuzzles)
  type Focus = { theme: string; lesson?: string; category?: MistakeCategory }
  const focus: Focus[] = []
  for (const c of input.profile?.categories ?? []) {
    if (focus.length >= 3) break
    focus.push({ theme: c.theme, lesson: c.lesson, category: c.category })
  }
  for (const w of input.profile?.weakThemes ?? []) {
    if (focus.length >= 3) break
    if (!focus.some((f) => f.theme === w.theme)) focus.push({ theme: w.theme })
  }
  for (const c of ['hanging', 'fork', 'mate'] as MistakeCategory[]) {
    if (focus.length >= 3) break
    const tt = CATEGORY_TRAINING[c]
    if (!focus.some((f) => f.theme === tt.theme)) focus.push({ theme: tt.theme, lesson: tt.lesson, category: c })
  }
  const ph = input.profile?.phases
  const endgameWeak = !!ph && ph.endgame > 0 && ph.endgame >= ph.middlegame && ph.endgame >= ph.opening
  const lessons = [...input.nextLessons]
  const endgames = [...input.endgames]

  const theme = (f: Focus, extra = 0): Omit<StudyTask, 'id'> => ({
    kind: 'theme',
    theme: f.theme,
    count: n + extra,
    category: f.category,
    route: themeRoute(f.theme, n + extra, f.lesson)
  })
  const lesson = (fallback?: Focus): Omit<StudyTask, 'id'> | null => {
    const id = lessons.shift()
    if (id) return { kind: 'lesson', lessonId: id, route: `/lessons/${id}` }
    // bütün dersler bittiyse odak konusunun dersi tekrar
    if (fallback?.lesson) return { kind: 'lesson', lessonId: fallback.lesson, route: `/lessons/${fallback.lesson}`, category: fallback.category }
    return null
  }
  const endgame = (): Omit<StudyTask, 'id'> => {
    const id = endgames.shift()
    return id ? { kind: 'endgame', endgameId: id, route: `/endgames/${id}` } : { kind: 'endgame', route: '/endgames' }
  }
  const game: Omit<StudyTask, 'id'> = { kind: 'game', route: '/play' }
  const review: Omit<StudyTask, 'id'> = { kind: 'reviewGame', route: '/library' }
  const mine: Omit<StudyTask, 'id'> = { kind: 'mine', route: '/puzzles/mine' }
  const [f1, f2, f3] = focus

  const days: (Omit<StudyTask, 'id'> | null)[][] = [
    // Pzt: en sık hata + ders
    [theme(f1), lesson(f1)],
    // Sal: ikinci konu + oyun
    [theme(f2), game],
    // Çar: oyun sonu (zayıfsa) ya da üçüncü konu + kendi bulmacaların
    [endgameWeak ? endgame() : theme(f3), mine],
    // Per: en sık hata tekrar (daha uzun) + açılış tekrarı ya da ders
    [theme(f1, 2), input.openingsDue ? { kind: 'openings', route: '/openings' } : lesson(f2)],
    // Cum: oyun + incele
    [game, review],
    // Cmt: hızlı bulmaca + oyun sonu + üçüncü konu
    [{ kind: 'rush', route: '/puzzles/rush/3' }, endgame(), endgameWeak ? theme(f3) : null],
    // Paz: haftanın oyunu + kendi bulmacaların
    [game, mine]
  ]
  return days.map((tasks, weekday) => {
    const day = addDays(input.weekStart, weekday)
    return {
      day,
      weekday,
      tasks: tasks.filter((t): t is Omit<StudyTask, 'id'> => t !== null).map((t, i) => ({ ...t, id: `${day}:${i}` }))
    }
  })
}

/** Etkinlik günlüğünden kendiliğinden tamamlanan görevler (oyun, ders, oyun sonu; o günün sayılarıyla). */
export function autoDone(task: StudyTask, day: StatsDay | undefined): boolean {
  if (!day) return false
  switch (task.kind) {
    case 'game':
      return day.games > 0
    case 'lesson':
      return day.lessons > 0
    case 'endgame':
      return day.endgames > 0
    case 'openings':
      return day.openings > 0
    case 'theme':
      return day.puzzles >= (task.count ?? 1)
    default:
      return false
  }
}

export interface PlanProgress {
  done: number
  total: number
}

/** Haftanın ilerlemesi: elle işaretlenen ya da kendiliğinden tamamlanan görevler */
export function planProgress(plan: readonly StudyDay[], checked: ReadonlySet<string>, days: readonly StatsDay[]): PlanProgress {
  let done = 0
  let total = 0
  for (const d of plan) {
    const stat = days.find((x) => x.day === d.day)
    for (const t of d.tasks) {
      total++
      if (checked.has(t.id) || autoDone(t, stat)) done++
    }
  }
  return { done, total }
}

/** kv anahtarı */
export const planKey = (weekStart: string): string => `plan.week.${weekStart}`

export interface StoredPlan {
  version: 1
  plan: StudyDay[]
  checked: string[]
  /** Plan kurulurken bakılan incelenmiş oyun sayısı */
  basis?: number
}

/** Az veriyle (ilk oyunlar) kurulmuş plan, yeni incelenen oyun gelince hafta içinde de yenilenir */
export const PLAN_REBUILD_BELOW = 5

export function planNeedsRebuild(s: StoredPlan, reviewedGames: number): boolean {
  const basis = s.basis ?? 0
  return basis < PLAN_REBUILD_BELOW && reviewedGames > basis
}

export function parseStoredPlan(v: unknown, weekStart: string): StoredPlan | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Partial<StoredPlan>
  if (o.version !== 1 || !Array.isArray(o.plan) || !Array.isArray(o.checked)) return null
  if (o.plan[0]?.day !== weekStart) return null
  return {
    version: 1,
    plan: o.plan,
    checked: o.checked.filter((x): x is string => typeof x === 'string'),
    basis: typeof o.basis === 'number' ? o.basis : 0
  }
}
