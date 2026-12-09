import type { Session } from 'electron'

/**
 * Ağ bekçisi: arayüz (renderer) hiçbir dış sunucuya bağlanmamalı. Çevrimiçi hesap istekleri arayüzden değil
 * ana süreçten (src/main/cloud) gider ve orada yalnızca PawnUp'ın Supabase adresine izin verilir. Tüm http(s)/ws(s) istekleri iptal edilir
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
      recordBlocked(details.url)
      callback({ cancel: true })
    }
  )
}

/** Ana süreçten (ör. çevrimiçi hesap istemcisi) engellenen istekler de aynı listeye yazılır. */
export function recordBlocked(url: string): void {
  blocked.push(url)
  console.warn(`[hamle] Dış ağ isteği engellendi: ${url}`)
}

export const getBlockedRequests = (): string[] => [...blocked]
