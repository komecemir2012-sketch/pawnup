import { create } from 'zustand'
import type { Friend } from '@shared/cloud'

/**
 * Bekleyen gelen arkadaşlık istekleri (Emir, 2026-12-12: "istek atılıyor ama nereden kabul ediliyor").
 * `FriendRequestWatcher` düzenli doldurur; Arkadaşlar ekranı da her yüklemede günceller.
 * Menüdeki rozet, telefon "Menü" sekmesindeki nokta ve Oyna ekranındaki şerit buradan okur.
 */
interface FriendRequestStore {
  incoming: Friend[]
  set(incoming: Friend[]): void
}

export const useFriendRequests = create<FriendRequestStore>((set) => ({
  incoming: [],
  set: (incoming) => set({ incoming })
}))
