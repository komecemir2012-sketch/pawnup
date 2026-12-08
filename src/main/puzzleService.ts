import { rateSingle } from '../shared/rating/glicko2'
import {
  PUZZLE_RD_FLOOR,
  dailyTarget,
  isRatedMode,
  localDateKey,
  previousDateKey,
  type DailyPuzzle,
  type PuzzleAttemptInput,
  type PuzzleAttemptResult,
  type PuzzleLadderRequest,
  type PuzzleNextRequest,
  type PuzzleRecord,
  type PuzzleStats,
  type ReviewCounts,
  type RunMode,
  type RunSaveResult
} from '../shared/puzzles'
import { newCard, puzzleQuality, review } from '../shared/srs'
import type { PuzzleSource } from './puzzleDb'
import type { Repo } from './repo'

export const PUZZLE_DECK = 'puzzle'
const RUN_MODES: RunMode[] = ['rush3', 'rush5', 'survival']

/**
 * Bulmaca iş mantığı (Electron'dan bağımsız → birim testlenebilir).
 * Kullanıcı verisi `repo` (hamle.db), bulmacalar `source` (puzzles.db) üzerinden okunur.
 */
export function createPuzzleService(repo: Repo, source: PuzzleSource, clock: () => number = Date.now) {
  return {
    status: () => source.status(),

    get: (id: string): PuzzleRecord | null => source.get(id),

    /** Puana uyarlanmış bir sonraki bulmaca (denenmiş olanlar hariç). */
    next(req: PuzzleNextRequest): PuzzleRecord | null {
      return source.next(req, repo.puzzleSeenIds())
    },

    /** Rush / Survival için kolaydan zora sıralı bulmaca listesi. */
    ladder(req: PuzzleLadderRequest): PuzzleRecord[] {
      return source.ladder(req, repo.puzzleSeenIds())
    },

    /**
     * Bir bulmaca denemesini kaydeder.
     * - Puanlı modda (dereceli, tema) yalnızca bulmacanın İLK puanlı denemesi puanı değiştirir;
     *   ipucu kullanmak veya çözümü görmek kayıp sayılır.
     * - Yanlış çözülen bulmaca otomatik olarak tekrar kutusuna girer (hemen vadesi gelir).
     * - Kutuda olan bir bulmaca hangi modda denenirse denensin SM-2 ile yeniden planlanır.
     */
    attempt(input: PuzzleAttemptInput): PuzzleAttemptResult {
      const puzzle = source.get(input.puzzleId)
      if (!puzzle) throw new Error(`Bulmaca bulunamadı: ${input.puzzleId}`)
      const now = clock()
      const timeMs = Math.max(0, Math.round(input.timeMs))
      const hints = Math.max(0, Math.round(input.hints))
      const success = !!input.success
      let rating: PuzzleAttemptResult['rating'] = null
      let delta = 0
      let ratingBefore: number | null = null
      let ratingAfter: number | null = null

      if (isRatedMode(input.mode) && repo.puzzleRatedAttemptCount(puzzle.id) === 0) {
        const before = repo.ratingGet('puzzle')
        const score = success && hints === 0 ? 1 : 0
        const next = rateSingle(before, { rating: puzzle.rating, rd: Math.max(puzzle.rd, PUZZLE_RD_FLOOR) }, score)
        delta = next.rating - before.rating
        ratingBefore = before.rating
        ratingAfter = next.rating
        rating = repo.ratingSave('puzzle', next, delta, null)
      }

      repo.puzzleAttemptInsert({
        puzzleId: puzzle.id,
        mode: input.mode,
        success,
        timeMs,
        hints,
        puzzleRating: puzzle.rating,
        ratingBefore,
        ratingAfter,
        createdAt: now
      })

      let card = repo.srsGet(PUZZLE_DECK, puzzle.id)
      if (card) {
        const next = review(card, puzzleQuality(success, hints, timeMs), now)
        repo.srsUpsert(PUZZLE_DECK, puzzle.id, next)
        card = { ...next, payload: card.payload }
      } else if (!success) {
        const fresh = newCard(now)
        repo.srsUpsert(PUZZLE_DECK, puzzle.id, fresh, { rating: puzzle.rating })
        card = { ...fresh, payload: {} }
      }

      if (input.mode === 'daily') {
        repo.dailySetStatus(localDateKey(new Date(now)), success ? 'solved' : 'failed')
      }

      return {
        rating,
        delta,
        review: repo.srsCounts(PUZZLE_DECK, now),
        card: card ? { dueAt: card.dueAt, intervalDays: card.intervalDays } : null
      }
    },

    /** Vadesi gelmiş tekrar kartlarından sıradaki bulmaca (exclude: bu oturumda gösterilenler). */
    reviewNext(exclude: string[] = []): PuzzleRecord | null {
      const skip = new Set(exclude)
      for (const ref of repo.srsDueRefs(PUZZLE_DECK, clock(), exclude.length + 20)) {
        if (skip.has(ref)) continue
        const p = source.get(ref)
        if (p) return p
      }
      return null
    },

    reviewCounts(): ReviewCounts & { nextDueAt: number | null } {
      const now = clock()
      return { ...repo.srsCounts(PUZZLE_DECK, now), nextDueAt: repo.srsNextDue(PUZZLE_DECK, now) }
    },

    /** Bugünün bulmacası: ilk istekte seçilir ve kaydedilir; gün boyu aynı kalır. */
    daily(): DailyPuzzle | null {
      const now = new Date(clock())
      const date = localDateKey(now)
      const existing = repo.dailyGet(date)
      if (existing) {
        const p = source.get(existing.puzzleId)
        if (p) return { date, target: existing.target, status: existing.status, puzzle: p }
      }
      const target = dailyTarget(now, repo.ratingGet('puzzle').rating)
      const p = source.next({ target }, repo.puzzleSeenIds())
      if (!p) return null
      if (!existing) repo.dailyInsert(date, p.id, target)
      return { date, target, status: 'pending', puzzle: p }
    },

    saveRun(mode: RunMode, score: number, mistakes: number, durationMs: number): RunSaveResult {
      if (!RUN_MODES.includes(mode)) throw new Error('Geçersiz mod')
      const prevBest = repo.runBest(mode)
      const s = Math.max(0, Math.round(score))
      repo.runInsert(mode, s, Math.max(0, Math.round(mistakes)), Math.max(0, Math.round(durationMs)))
      return { best: Math.max(prevBest, s), isRecord: s > prevBest }
    },

    stats(): PuzzleStats {
      const now = clock()
      const totals = repo.puzzleTotals()
      const bestRuns = Object.fromEntries(RUN_MODES.map((m) => [m, repo.runBest(m)])) as Record<RunMode, number>
      return {
        attempts: totals.attempts,
        solved: totals.solved,
        bestRuns,
        review: repo.srsCounts(PUZZLE_DECK, now),
        dailyStreak: dailyStreak(repo.dailySolvedDates(), localDateKey(new Date(now)))
      }
    }
  }
}

export type PuzzleService = ReturnType<typeof createPuzzleService>

/** Bugünden (veya bugün henüz çözülmediyse dünden) geriye kesintisiz çözülen gün sayısı. */
export function dailyStreak(solvedDatesDesc: string[], today: string): number {
  const set = new Set(solvedDatesDesc)
  let day = set.has(today) ? today : previousDateKey(today)
  let n = 0
  while (set.has(day)) {
    n++
    day = previousDateKey(day)
  }
  return n
}
