import { create } from 'zustand'
import type { GameDetail, MyPuzzleInput } from '@shared/api'
import { mainlineUci, parsePgn } from '@shared/pgn'
import { buildReview, mateFor, povWin, selfTestItems, type GameReview } from '@shared/review'
import { AnalysisCancelled, analyzeGame, REVIEW_PRESETS, type ReviewPreset } from '@/engine/analyzeGame'
import { getReviewEngine } from '@/engine/engines'
import { getT } from '@/i18n'
import { api } from '@/lib/api'
import { useSettings } from '@/store/settings'
import { toast } from '@/store/toast'

export interface ReviewJob {
  gameId: number
  preset: ReviewPreset
  done: number
  total: number
  status: 'queued' | 'running' | 'error'
  error?: string
}

interface QueueState {
  jobs: Record<number, ReviewJob>
  /** Bitmiş incelemelerin sayacı (ekranlar yeniden yüklemek için dinler) */
  finished: Record<number, number>
  request(gameId: number, preset?: ReviewPreset): void
  cancel(gameId: number): void
}

let running = false
const cancelled = new Set<number>()

/** Oyunu kimin oynadığı: bot oyununda kullanıcının rengi; diğerlerinde oyuncu adı eşleşirse. */
export function userColorOf(game: GameDetail | { mode: string; userColor: 'w' | 'b' | null; white: string; black: string }): 'w' | 'b' | null {
  if (game.mode === 'bot') return game.userColor
  const name = useSettings.getState().playerName.trim().toLowerCase()
  if (!name) return null
  if (game.white.trim().toLowerCase() === name) return 'w'
  if (game.black.trim().toLowerCase() === name) return 'b'
  return null
}

/** İncelemeden "oyunlarımdan bulmaca" adayları: yalnızca açık bir doğru devamı olan hatalar. */
export function puzzleCandidates(review: GameReview, moves: string[], color: 'w' | 'b'): MyPuzzleInput[] {
  return selfTestItems(review, moves, color)
    .filter((it) => {
      const m = review.moves[it.ply]
      return mateFor(m.bestScore, m.color) !== null || povWin(m.bestScore, m.color) >= 55
    })
    .map((it) => ({ ply: it.ply, color, fen: it.fen, moves: it.moves, alts: it.alts, cls: it.cls }))
}

async function runJob(job: ReviewJob, update: (p: Partial<ReviewJob>) => void): Promise<void> {
  const game = await api().games.get(job.gameId)
  if (!game) throw new Error('oyun bulunamadı')
  const { startFen, moves } = mainlineUci(parsePgn(game.pgn))
  const preset = REVIEW_PRESETS[job.preset]
  update({ status: 'running', done: 0, total: moves.length + 1 })
  const positions = await analyzeGame(getReviewEngine(), startFen, moves, {
    ...preset,
    multipv: 2,
    onProgress: (done, total) => update({ done, total }),
    isCancelled: () => cancelled.has(job.gameId)
  })
  const review = buildReview({ startFen, moves, positions, depth: preset.depth })
  await api().games.setReview(job.gameId, review)
  const color = userColorOf(game)
  if (color) {
    const items = puzzleCandidates(review, moves, color)
    if (items.length > 0) await api().myPuzzles.add(job.gameId, items)
  }
}

export const useReviewQueue = create<QueueState>((set, get) => {
  const pump = async (): Promise<void> => {
    if (running) return
    const next = Object.values(get().jobs).find((j) => j.status === 'queued')
    if (!next) return
    running = true
    const update = (p: Partial<ReviewJob>): void =>
      set((s) => (s.jobs[next.gameId] ? { jobs: { ...s.jobs, [next.gameId]: { ...s.jobs[next.gameId], ...p } } } : s))
    try {
      await runJob(next, update)
      set((s) => {
        const jobs = { ...s.jobs }
        delete jobs[next.gameId]
        return { jobs, finished: { ...s.finished, [next.gameId]: (s.finished[next.gameId] ?? 0) + 1 } }
      })
    } catch (e) {
      if (e instanceof AnalysisCancelled) {
        set((s) => {
          const jobs = { ...s.jobs }
          delete jobs[next.gameId]
          return { jobs }
        })
      } else {
        console.error('[inceleme]', e)
        update({ status: 'error', error: e instanceof Error ? e.message : String(e) })
        toast(getT()('rev.failed'), 'error')
      }
    } finally {
      cancelled.delete(next.gameId)
      running = false
      void pump()
    }
  }

  return {
    jobs: {},
    finished: {},
    request(gameId, preset) {
      const cur = get().jobs[gameId]
      if (cur && cur.status !== 'error') return
      const p = preset ?? useSettings.getState().reviewDepth
      set((s) => ({ jobs: { ...s.jobs, [gameId]: { gameId, preset: p, done: 0, total: 0, status: 'queued' } } }))
      void pump()
    },
    cancel(gameId) {
      const cur = get().jobs[gameId]
      if (!cur) return
      if (cur.status === 'running') {
        cancelled.add(gameId)
        getReviewEngine().stop()
      } else {
        set((s) => {
          const jobs = { ...s.jobs }
          delete jobs[gameId]
          return { jobs }
        })
      }
    }
  }
})
