import { create } from 'zustand'
import type { AccountApi, AppPrefs, CurrentProfile } from '@shared/account'

/**
 * Hesap sağlayıcısı. Arayüz profillere yalnızca bu fonksiyon üzerinden erişir; bugün yerel (IPC),
 * ileride çevrimiçi bir sağlayıcı aynı `AccountApi`'yi uygulayıp burada seçilebilir.
 */
export const accounts = (): AccountApi => window.hamle.account

interface AccountStore {
  /** null = henüz bilinmiyor / giriş yapılmadı */
  current: CurrentProfile | null
  checked: boolean
  /** profilden çıkılıyor: uygulama ekranı kapatıldı, bekleyen istekler bitsin */
  leaving: boolean
  prefs: AppPrefs
  systemLocale: string
  init(): Promise<void>
  refresh(): Promise<void>
}

export const useAccount = create<AccountStore>((set) => ({
  current: null,
  checked: false,
  leaving: false,
  prefs: { language: null, theme: null },
  systemLocale: 'en',
  async init() {
    const a = accounts()
    const [current, prefs, hints] = await Promise.all([a.current(), a.prefs(), a.systemHints()])
    set({ current, prefs, systemLocale: hints.locale, checked: true })
  },
  async refresh() {
    set({ current: await accounts().current() })
  }
}))

/** Profil değişince tüm durum (zustand depoları, motorlar) temiz başlasın diye sayfa yeniden yüklenir. */
export function reloadApp(): void {
  location.hash = '#/'
  location.reload()
}

/**
 * Açık profili kapatan bir işlem (çıkış, silme) öncesi uygulama ekranını kaldırır ve bekleyen
 * isteklerin bitmesini bekler; işlem başarılıysa sayfa yeniden yüklenir.
 */
export async function leaveProfile(action: () => Promise<boolean>): Promise<boolean> {
  useAccount.setState({ leaving: true })
  await new Promise((r) => setTimeout(r, 150))
  const ok = await action()
  if (ok) reloadApp()
  else useAccount.setState({ leaving: false })
  return ok
}
