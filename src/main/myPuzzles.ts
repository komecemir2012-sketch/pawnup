import type { MyPuzzle, MyPuzzleCounts, MyPuzzleInput } from '../shared/api'
import { newCard, puzzleQuality, review } from '../shared/srs'
import { MY_DECK, type Repo } from './repo'

/**
 * Kendi oyunlarındaki hatalardan üretilen bulmacalar.
 * Her bulmaca eklenir eklenmez aralıklı tekrar kartı alır (hemen çalışılabilir); çözüldükçe aralık uzar (SM-2).
 */
export function createMyPuzzleService(repo: Repo, clock: () => number = Date.now) {
  return {
    add(gameId: number, items: MyPuzzleInput[]): number {
      const ids = repo.myPuzzleAdd(gameId, items)
      const now = clock()
      for (const id of ids) repo.srsUpsert(MY_DECK, String(id), newCard(now), { gameId })
      return ids.length
    },

    next(exclude: number[]): MyPuzzle | null {
      const skip = new Set(exclude.map(String))
      const refs = repo.srsDueRefs(MY_DECK, clock(), skip.size + 50)
      for (const ref of refs) {
        if (skip.has(ref)) continue
        const p = repo.myPuzzleGet(Number(ref))
        if (p) return p
      }
      return null
    },

    attempt(id: number, success: boolean, timeMs: number, hints: number): { dueAt: number; intervalDays: number } {
      const now = clock()
      const card = repo.srsGet(MY_DECK, String(id)) ?? { ...newCard(now), payload: {} }
      const next = review(card, puzzleQuality(success, hints, timeMs), now)
      repo.srsUpsert(MY_DECK, String(id), next, card.payload)
      return { dueAt: next.dueAt, intervalDays: next.intervalDays }
    },

    counts(): MyPuzzleCounts {
      return repo.srsCounts(MY_DECK, clock())
    }
  }
}

export type MyPuzzleService = ReturnType<typeof createMyPuzzleService>
