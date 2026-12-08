import { create } from 'zustand'
import { DEFAULT_RATINGS, type RatingKind, type RatingState } from '@shared/api'
import { api } from '@/lib/api'

interface ProfileStore {
  ratings: Record<RatingKind, RatingState>
  loaded: boolean
  load(): Promise<void>
  setRating(kind: RatingKind, r: RatingState): void
}

const initial = (kind: RatingKind): RatingState => ({ ...DEFAULT_RATINGS[kind], count: 0, updatedAt: 0 })

export const useProfile = create<ProfileStore>((set) => ({
  ratings: { game: initial('game'), puzzle: initial('puzzle') },
  loaded: false,
  async load() {
    const [game, puzzle] = await Promise.all([api().ratings.get('game'), api().ratings.get('puzzle')])
    set({ ratings: { game, puzzle }, loaded: true })
  },
  setRating(kind, r) {
    set((s) => ({ ratings: { ...s.ratings, [kind]: r } }))
  }
}))
