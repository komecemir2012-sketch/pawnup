import { create } from 'zustand'

/**
 * Web'de oturumun misafir (Supabase anonim) olup olmadığı (1.3.3). `WebAuthGate` doldurur.
 * Misafire "dereceli" seçeneği ve puan değişimi gösterilmez: misafirin ilerlemesi tutulmaz.
 */
interface CloudUserStore {
  guest: boolean
  setGuest(guest: boolean): void
}

export const useCloudUser = create<CloudUserStore>((set) => ({
  guest: false,
  setGuest: (guest) => set({ guest })
}))
