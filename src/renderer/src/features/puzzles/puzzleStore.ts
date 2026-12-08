import { create } from 'zustand'
import type { PuzzleDbStatus, PuzzleStats } from '@shared/puzzles'
import { api } from '@/lib/api'

interface PuzzleMetaStore {
  status: PuzzleDbStatus | null
  stats: PuzzleStats | null
  refresh(): Promise<void>
}

/** Bulmaca veritabanı durumu (bir kez) ve kullanıcı istatistikleri (her açılışta). */
export const usePuzzleMeta = create<PuzzleMetaStore>((set, get) => ({
  status: null,
  stats: null,
  async refresh() {
    const [status, stats] = await Promise.all([
      get().status ? Promise.resolve(get().status!) : api().puzzles.status(),
      api().puzzles.stats()
    ])
    set({ status, stats })
  }
}))
