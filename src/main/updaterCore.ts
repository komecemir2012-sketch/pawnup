import type { UpdateStatus } from '../shared/api'

/**
 * Otomatik güncelleme mantığı (Electron'dan bağımsız, testli). Gerçek `autoUpdater` (electron-updater)
 * `src/main/updater.ts` içinde bağlanır.
 *
 * Kurallar:
 * - İnternet yoksa denetim hiç yapılmaz; denetim hatası (ağ yok, depo yok, GitHub kapalı) sessizce yutulur.
 * - Yeni sürüm bulununca yalnızca haber verilir; indirme ve kurulum kullanıcının onayıyla başlar.
 * - "Sonra" denen sürüm bu oturumda bir daha sorulmaz (bir sonraki açılışta yeniden sorulur).
 * - Hata yalnızca kullanıcının başlattığı indirme sırasında gösterilir.
 */

export interface UpdateInfoLike {
  version: string
}

/** electron-updater `autoUpdater` nesnesinin kullandığımız kısmı */
export interface UpdaterLike {
  checkForUpdates(): Promise<unknown>
  downloadUpdate(): Promise<unknown>
  quitAndInstall(isSilent?: boolean, isForceRunAfter?: boolean): void
  on(event: 'update-available', fn: (info: UpdateInfoLike) => void): unknown
  on(event: 'download-progress', fn: (p: { percent: number }) => void): unknown
  on(event: 'update-downloaded', fn: (info: UpdateInfoLike) => void): unknown
  on(event: 'error', fn: (err: Error) => void): unknown
}

export interface UpdateControllerDeps {
  updater: UpdaterLike
  isOnline: () => boolean
  /** Durum her değiştiğinde (renderer'a iletmek için) */
  notify: (status: UpdateStatus) => void
  log?: (msg: string) => void
}

export interface UpdateController {
  status(): UpdateStatus
  check(): Promise<void>
  download(): Promise<void>
  install(): void
  dismiss(): void
}

export function createUpdateController(deps: UpdateControllerDeps): UpdateController {
  const { updater, isOnline, notify } = deps
  const log = deps.log ?? ((): void => {})
  let state: UpdateStatus = { phase: 'idle' }
  const dismissed = new Set<string>()
  let checking = false

  const set = (next: UpdateStatus): void => {
    state = next
    notify(state)
  }

  updater.on('update-available', (info) => {
    // indirme sürerken ya da hazırken yeni denetim durumu bozmasın
    if (state.phase === 'downloading' || state.phase === 'ready') return
    if (dismissed.has(info.version)) return
    set({ phase: 'available', version: info.version })
  })
  updater.on('download-progress', (p) => {
    if (state.phase !== 'downloading') return
    const percent = Math.max(0, Math.min(100, Math.round(p.percent)))
    if (percent !== state.percent) set({ ...state, percent })
  })
  updater.on('update-downloaded', (info) => {
    set({ phase: 'ready', version: info.version })
  })
  updater.on('error', (err) => {
    log(`güncelleme hatası: ${err?.message ?? err}`)
    if (state.phase === 'downloading') set({ phase: 'error', version: state.version })
  })

  return {
    status: () => state,

    async check() {
      if (checking || state.phase === 'downloading' || state.phase === 'ready') return
      let online = false
      try {
        online = isOnline()
      } catch {
        online = false
      }
      if (!online) return
      checking = true
      try {
        await updater.checkForUpdates()
      } catch (err) {
        // çevrimdışı uygulama: denetim hatası kullanıcıya gösterilmez
        log(`güncelleme denetimi atlandı: ${(err as Error)?.message ?? err}`)
      } finally {
        checking = false
      }
    },

    async download() {
      if (state.phase !== 'available' && state.phase !== 'error') return
      const version = state.version
      set({ phase: 'downloading', version, percent: 0 })
      try {
        await updater.downloadUpdate()
      } catch (err) {
        log(`güncelleme indirilemedi: ${(err as Error)?.message ?? err}`)
        // 'error' olayı durumu zaten değiştirmiş olabilir
        if ((state as UpdateStatus).phase === 'downloading') set({ phase: 'error', version })
      }
    },

    install() {
      if (state.phase !== 'ready') return
      // sessiz kurulum (aynı klasöre), ardından uygulama yeniden açılır
      updater.quitAndInstall(true, true)
    },

    dismiss() {
      if (state.phase === 'available' || state.phase === 'error') {
        dismissed.add(state.version)
        set({ phase: 'idle' })
      }
      // 'ready' iken "Sonra": güncelleme uygulama kapanınca kurulur (autoInstallOnAppQuit)
    }
  }
}
