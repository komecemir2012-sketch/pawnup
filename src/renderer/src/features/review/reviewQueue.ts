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

/**
 * Oyunu kimin oynadığı: kayıtta renk varsa o (bot oyunu, çevrimiçi oyun, adı eşleşen içe aktarma);
 * yoksa oyuncu adı eşleşirse.
 */
export function userColorOf(game: GameDetail | { mode: string; userColor: 'w' | 'b' | null; white: string; black: string }): 'w' | 'b' | null {
  if (game.mode === 'bot' || game.userColor) return game.userColor
  const name = useSettings.getState().playerName.trim().toLowerCase()
  if (!name) return null
  if (game.white.trim().toLowerCase() === name) return 'w'
  if (game.black.trim().toLowerCase() === name) return 'b'
  return null
}

/** Bulmaca için en iyi hamle 2. satırdan en az bu kadar (kazanma yüzdesi) iyi olmalı; ya da 2. satır neredeyse eşit (kabul edilir) */
export const PUZZLE_MIN_GAP = 8

/**
 * İncelemeden "oyunlarımdan bulmaca" adayları: yalnızca açık bir doğru devamı olan hatalar. Çözüm tek olmalı:
 * motorun 2. satırı en iyiye ya çok yakın (o da doğru sayılır, `alts`) ya da en az `PUZZLE_MIN_GAP` geride.
 * Aradaki belirsiz durumlar (iki üç hamle de iyi) bulmaca yapılmaz. Eski incelemelerde `gap` yoksa eski kural.
 */
export function puzzleCandidates(review: GameReview, moves: string[], color: 'w' | 'b'): MyPuzzleInput[] {
  return selfTestItems(review, moves, color)
    .filter((it) => {
      const m = review.moves[it.ply]
      const mate = mateFor(m.bestScore, m.color) !== null
      if (!mate && povWin(m.bestScore, m.color) < 55) return false
      if (mate || m.gap === undefined || it.alts.length > 0) return true
      return m.gap >= PUZZLE_MIN_GAP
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
  // Kendi oyunlarından otomatik bulmaca (ayar `autoMyPuzzles`; aynı oyun + hamle ikinci kez eklenmez)
  const color = userColorOf(game)
  if (color && useSettings.getState().autoMyPuzzles) {
    const items = puzzleCandidates(review, moves, color)
    if (items.length > 0) {
      const added = await api().myPuzzles.add(job.gameId, items)
      if (added > 0) toast(getT()('c150.autoPuzzles', { n: added }), 'success')
    }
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
