import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { customTimeControl, TIME_CONTROLS, type TimeControl } from '@/chess/timeControls'
import { CUSTOM_BOT_ID } from '@/engine/personalities'
import type { GameConfig } from './playStore'

/** Oyun kurulum formunun taslağı (son seçimler hatırlanır). */
export interface SetupDraft {
  mode: 'bot' | 'friend'
  botId: string
  customElo: number
  colorChoice: 'w' | 'b' | 'random'
  tcId: string
  customMinutes: number
  customIncrement: number
  rated: boolean
  fenEnabled: boolean
  fen: string
  whiteName: string
  blackName: string
  autoFlip: boolean
  blind: boolean
}

interface SetupStore extends SetupDraft {
  update(patch: Partial<SetupDraft>): void
}

const DEFAULT: SetupDraft = {
  mode: 'bot',
  botId: 'cem',
  customElo: 1000,
  colorChoice: 'w',
  tcId: '10+0',
  customMinutes: 7,
  customIncrement: 3,
  rated: true,
  fenEnabled: false,
  fen: '',
  whiteName: '',
  blackName: '',
  autoFlip: false,
  blind: false
}

const safeStorage = createJSONStorage(() => {
  try {
    return window.localStorage
  } catch {
    const mem = new Map<string, string>()
    return {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
      removeItem: (k: string) => void mem.delete(k)
    }
  }
})

export const useSetup = create<SetupStore>()(
  persist(
    (set) => ({
      ...DEFAULT,
      update: (patch) => set(patch)
    }),
    { name: 'hamle.playSetup', storage: safeStorage, version: 1 }
  )
)

export function selectedTimeControl(d: SetupDraft): TimeControl {
  if (d.tcId === 'custom') return customTimeControl(d.customMinutes, d.customIncrement)
  return TIME_CONTROLS.find((tc) => tc.id === d.tcId) ?? TIME_CONTROLS[0]
}

export function draftToConfig(d: SetupDraft, names: { white: string; black: string }): GameConfig {
  return {
    mode: d.mode,
    botId: d.botId,
    botElo: d.customElo,
    colorChoice: d.colorChoice,
    timeControl: selectedTimeControl(d),
    rated: d.mode === 'bot' && d.rated,
    startFen: d.fenEnabled && d.fen.trim() ? d.fen.trim() : null,
    whiteName: d.whiteName.trim() || names.white,
    blackName: d.blackName.trim() || names.black,
    autoFlip: d.autoFlip,
    blind: d.mode === 'bot' && !d.rated && d.blind
  }
}

export const isCustomBot = (id: string): boolean => id === CUSTOM_BOT_ID
