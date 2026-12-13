import { create } from 'zustand'
import { pickLanguage } from '@/i18n'
import { api } from '@/lib/api'
import { accounts, useAccount } from '@/store/account'

export type { Lang } from '@shared/lang'
import type { Lang } from '@shared/lang'
export type BoardTheme = 'pawnup' | 'green' | 'brown' | 'blue' | 'gray' | 'purple' | 'rose' | 'walnut' | 'slate' | 'ice' | 'sand' | 'mint' | 'midnight' | 'coral'
export type PieceSetId = 'pawnup' | 'merida' | 'celtic' | 'cburnett' | 'wood' | 'simple' | 'glyph' | 'letter'
export type ReviewDepth = 'fast' | 'normal' | 'deep'

export interface Settings {
  playerName: string
  language: Lang
  theme: 'dark' | 'light'
  boardTheme: BoardTheme
  pieceSet: PieceSetId
  /** Hamle gösterimi: dile göre harfler (Af3 / Nf3 / Sf3) ya da taş simgeleri (♘f3) */
  notation: 'letters' | 'figurine'
  showCoordinates: boolean
  showLegalMoves: boolean
  /** 0 = kapalı */
  animationMs: number
  autoQueen: boolean
  premoves: boolean
  /** Oyunlarda hamle, "Onayla"ya basılınca oynanır (yanlış tıklamaya karşı) */
  confirmMove: boolean
  sound: boolean
  volume: number
  /** Game Review analiz derinliği */
  reviewDepth: ReviewDepth
  /** Çevrimiçi oyunlarda hazır sohbet (kapatılırsa mesajlar gösterilmez ve gönderilemez) */
  quickChat: boolean
  /** Hesaplı kullanıcı: uygulama açılınca, son bulut yedeği bir günden eskiyse otomatik yedekle */
  cloudAutoBackup: boolean
  /** İnceleme bitince hatalarından otomatik bulmaca oluştur ("Kendi bulmacaların") */
  autoMyPuzzles: boolean
}

export const DEFAULT_SETTINGS: Settings = {
  playerName: 'Oyuncu',
  language: 'tr',
  theme: 'dark',
  boardTheme: 'pawnup',
  pieceSet: 'pawnup',
  notation: 'letters',
  showCoordinates: true,
  showLegalMoves: true,
  animationMs: 200,
  autoQueen: false,
  premoves: true,
  confirmMove: false,
  sound: true,
  volume: 0.7,
  reviewDepth: 'normal',
  quickChat: true,
  cloudAutoBackup: false,
  autoMyPuzzles: true
}

export const BOARD_THEMES: readonly BoardTheme[] = ['pawnup', 'green', 'brown', 'blue', 'gray', 'purple', 'rose', 'walnut', 'slate', 'ice', 'sand', 'mint', 'midnight', 'coral']
export const PIECE_SETS: readonly PieceSetId[] = ['pawnup', 'merida', 'celtic', 'cburnett', 'wood', 'simple', 'glyph', 'letter']

interface SettingsStore extends Settings {
  loaded: boolean
  load(): Promise<void>
  set<K extends keyof Settings>(key: K, value: Settings[K]): void
}

export const useSettings = create<SettingsStore>((set) => ({
  ...DEFAULT_SETTINGS,
  loaded: false,
  async load() {
    const stored = await api().settings.getAll()
    const acc = useAccount.getState()
    // yeni profil: dil sistemden (ya da son kullanılan dilden), tema son kullanılandan
    const merged: Settings = {
      ...DEFAULT_SETTINGS,
      language: pickLanguage(acc.prefs.language, acc.systemLocale),
      theme: acc.prefs.theme ?? DEFAULT_SETTINGS.theme
    }
    for (const key of Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]) {
      const v = stored[key]
      if (v !== undefined && typeof v === typeof DEFAULT_SETTINGS[key]) {
        ;(merged as unknown as Record<string, unknown>)[key] = v
      }
    }
    // bilinmeyen seçenek (ör. daha yeni bir sürümün yedeği) varsayılana döner
    if (!BOARD_THEMES.includes(merged.boardTheme)) merged.boardTheme = DEFAULT_SETTINGS.boardTheme
    if (!PIECE_SETS.includes(merged.pieceSet)) merged.pieceSet = DEFAULT_SETTINGS.pieceSet
    if (merged.notation !== 'letters' && merged.notation !== 'figurine') merged.notation = DEFAULT_SETTINGS.notation
    if (merged.theme !== 'dark' && merged.theme !== 'light') merged.theme = DEFAULT_SETTINGS.theme
    set({ ...merged, loaded: true })
  },
  set(key, value) {
    set({ [key]: value } as Partial<SettingsStore>)
    void api().settings.set(key, value)
    // giriş ekranı da son kullanılan dil ve temayla açılsın
    if (key === 'language' || key === 'theme') void accounts().setPrefs({ [key]: value })
  }
}))
