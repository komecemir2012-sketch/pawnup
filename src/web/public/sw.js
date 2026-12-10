/*
 * PawnUp web (pawnup.net/play) service worker — "Ana ekrana ekle" (PWA) için.
 * Strateji:
 *  - Sayfa (index.html): önce ağ, ağ yoksa son kopya → her yüklemede güncel sürüm gelir.
 *  - Aynı adresteki dosyalar (adları özetli JS/CSS, motor, bulmaca verisi, simgeler): önce önbellek.
 *  - Başka adresler (Supabase: hesap, oyun, puan) hiç önbelleğe alınmaz.
 * Yeni derleme yayınlanınca `VERSION` değişir (scripts: vite derlemesi sırasında yazılır), eski önbellek silinir.
 */
const VERSION = '__PAWNUP_VERSION__'
const CACHE = `pawnup-${VERSION}`

self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (key.startsWith('pawnup-') && key !== CACHE) await caches.delete(key)
      await self.clients.claim()
    })()
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return
  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const res = await fetch(req)
          const cache = await caches.open(CACHE)
          await cache.put('./', res.clone())
          return res
        } catch {
          return (await caches.match('./')) ?? Response.error()
        }
      })()
    )
    return
  }
  event.respondWith(
    (async () => {
      const hit = await caches.match(req)
      if (hit) return hit
      const res = await fetch(req)
      if (res.ok && res.type === 'basic') {
        const cache = await caches.open(CACHE)
        await cache.put(req, res.clone())
      }
      return res
    })()
  )
})
