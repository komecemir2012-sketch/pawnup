import initSqlJs from 'sql.js'
import wasmUrl from 'sql.js/dist/sql-wasm-browser.wasm?url'
import { setSqlJs } from './sqlite'
import { createLazyPuzzleSource, createRuntime } from './runtime'
import { createWebApi } from './api'
import { requestPersistence } from './idb'
import { preventZoom } from './noZoom'

/**
 * PawnUp web sürümünün girişi. Masaüstündeki ana süreç + preload yerine burada tarayıcı içi bir
 * "çalışma zamanı" kurulur ve `window.hamle` olarak verilir; ardından masaüstüyle aynı arayüz
 * (`src/renderer/src/main.tsx`) yüklenir.
 */
declare const __APP_VERSION__: string
declare const __PAWNUP_WEB_MODE__: 'site' | 'full' | 'locked'
const FULL = __PAWNUP_WEB_MODE__ === 'full'
declare global {
  interface Window {
    __pawnupWeb?: { flush(): Promise<void> }
    /** Android Chrome'un "yükle" olayı; arayüz hazır olmadan gelebilir, burada saklanır (features/web/InstallPrompt) */
    __pawnupInstall?: Event | null
  }
}

// Ana ekrana ekleme (PWA): tarayıcının yükleme isteği erken gelir, arayüz sonra kullanır
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  window.__pawnupInstall = e
  window.dispatchEvent(new Event('pawnup:installable'))
})

/** Service worker yalnızca yayın derlemesinde (testlerin 'full' derlemesinde ve geliştirmede değil) */
function registerServiceWorker(): void {
  if (!import.meta.env.PROD || FULL || !('serviceWorker' in navigator)) return
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register(new URL('sw.js', document.baseURI).href, { scope: './' }).catch(() => undefined)
  })
}
registerServiceWorker()
preventZoom()

const LOCK = 'pawnup-app'

function message(html: string): void {
  const el = document.getElementById('root')!
  el.innerHTML = `<div class="web-notice">${html}</div>`
}

/** Aynı tarayıcıda iki sekme aynı veriyi yazmasın: uygulama tek sekmede açık kalır. */
function acquireTabLock(steal: boolean): Promise<boolean> {
  if (!('locks' in navigator)) return Promise.resolve(true)
  return new Promise((resolve) => {
    navigator.locks
      .request(LOCK, steal ? { steal: true } : { ifAvailable: true }, (lock) => {
        if (!lock) {
          resolve(false)
          return undefined
        }
        resolve(true)
        return new Promise<void>(() => undefined) // sekme kapanana kadar tut
      })
      .catch(() => {
        // kilit başka sekmeye geçti
        void window.__pawnupWeb?.flush()
        message(
          `<p>PawnUp başka bir sekmede açıldı.</p><p class="sub">PawnUp was opened in another tab.</p><button onclick="location.reload()">Burada aç / Open here</button>`
        )
      })
  })
}

async function boot(): Promise<void> {
  if (!(await acquireTabLock(false))) {
    message(
      `<p>PawnUp başka bir sekmede zaten açık.</p><p class="sub">PawnUp is already open in another tab.</p><button id="steal">Burada aç / Open here</button>`
    )
    document.getElementById('steal')!.onclick = async () => {
      await acquireTabLock(true)
      location.reload()
    }
    return
  }

  setSqlJs(await initSqlJs({ locateFile: () => wasmUrl }))
  const puzzles = createLazyPuzzleSource(new URL('data/puzzles.db.gz', document.baseURI).href)
  const runtime = createRuntime(puzzles.source)
  const params = new URLSearchParams(location.search)
  // Yayındaki web sürümünde yerel profil seçimi yok: tarayıcı başına tek gizli profil, giriş ekranı atlanır
  const lang = (navigator.language || 'en').slice(0, 2)
  const defaultName = lang === 'tr' ? 'Oyuncu' : lang === 'de' ? 'Spieler' : 'Player'
  const single = !FULL
  await runtime.restore(params.get('autoProfile') ?? (single ? defaultName : null), single)
  window.hamle = createWebApi({ runtime, ensurePuzzles: puzzles.ensure, version: __APP_VERSION__ })
  window.__pawnupWeb = { flush: () => runtime.flush() }
  // Yayında her bölüm açık (Emir, 2026-12-14); testler yerel profilli 'full' derlemeyle çalışır (PAWNUP_WEB_FULL=1)
  ;(globalThis as { __PAWNUP_WEB__?: string }).__PAWNUP_WEB__ = __PAWNUP_WEB_MODE__

  // Sekme gizlenince / kapanırken bekleyen yazmaları hemen kaydet
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void runtime.flush()
  })
  window.addEventListener('pagehide', () => void runtime.flush())
  requestPersistence()

  await import('../renderer/src/main')
}

boot().catch((e) => {
  console.error(e)
  message(`<p>PawnUp açılamadı.</p><p class="sub">${String((e as Error)?.message ?? e)}</p>`)
})
