import { create } from 'zustand'
import { usePlay } from '@/features/play/playStore'
import { useSetup } from '@/features/play/setupStore'

export interface PendingOpening {
  /** Başlangıçtan itibaren UCI hamleler */
  moves: string[]
  name: string
}

interface OpeningStartStore {
  pending: PendingOpening | null
  set(p: PendingOpening | null): void
}

/** "Bu açılıştan botla oyna": Oyna ekranı bu hamleleri oynanmış olarak başlatır (antrenman, puansız). */
export const useOpeningStart = create<OpeningStartStore>((set) => ({
  pending: null,
  set: (pending) => set({ pending })
}))

/** Oyna ekranını verilen açılış hamleleriyle hazırlar; çağıran `/play`'e yönlendirir. */
export function prepareOpeningGame(moves: string[], name: string, color: 'w' | 'b'): void {
  const play = usePlay.getState()
  if (play.status !== 'idle') play.reset()
  useSetup.getState().update({ mode: 'bot', colorChoice: color, fenEnabled: false })
  useOpeningStart.getState().set({ moves, name })
}
