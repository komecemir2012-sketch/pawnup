import type { Session } from 'electron'

/**
 * Ağ bekçisi: uygulama hiçbir dış sunucuya bağlanmamalı. Tüm http(s)/ws(s) istekleri iptal edilir
 * ve kaydedilir (geliştirme sırasında yalnızca Vite sunucusuna izin verilir). Çevrimdışı uçtan uca test
 * bu listenin boş kaldığını doğrular; Ayarlar > Hakkında ekranı da sayıyı gösterir.
 */
const blocked: string[] = []

export function installNetworkGuard(ses: Session, allowPrefixes: string[]): void {
  ses.webRequest.onBeforeRequest(
    { urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] },
    (details, callback) => {
      if (allowPrefixes.some((p) => details.url.startsWith(p))) {
        callback({})
        return
      }
      blocked.push(details.url)
      console.warn(`[hamle] Dış ağ isteği engellendi: ${details.url}`)
      callback({ cancel: true })
    }
  )
}

export const getBlockedRequests = (): string[] => [...blocked]
