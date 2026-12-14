import { create } from 'zustand'

/**
 * Web'de oturumun misafir (Supabase anonim) olup olmadığı (1.3.3). `WebAuthGate` doldurur.
 * Misafire "dereceli" seçeneği ve puan değişimi gösterilmez: misafirin ilerlemesi tutulmaz.
 */
interface CloudUserStore {
  guest: boolean
  /** Hesaplı oturumun kullanıcı adı (misafirde boş); web ana sayfasındaki karşılama bunu kullanır */
  name: string | null
  setGuest(guest: boolean, name?: string | null): void
}

export const useCloudUser = create<CloudUserStore>((set) => ({
  guest: false,
  name: null,
  setGuest: (guest, name = null) => set({ guest, name: guest ? null : name })
}))
