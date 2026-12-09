import { app, ipcMain, net, type BrowserWindow } from 'electron'
import type { UpdateStatus } from '../shared/api'
import { createUpdateController, type UpdateController, type UpdaterLike } from './updaterCore'

/**
 * Otomatik güncelleme (electron-updater + GitHub Releases; kaynak `electron-builder.yml` → `publish`).
 * electron-updater kendi oturumunu (`electron-updater` bölümü) kullanır; ağ bekçisi yalnızca varsayılan
 * oturumu (renderer) kapsadığı için güncelleme denetimi engellenmez ve "engellenen istek" sayılmaz.
 *
 * Kapalı olduğu durumlar: Microsoft Store sürümü (Store kendisi günceller), paketlenmemiş (geliştirme/test) uygulama, HAMLE_FORCE_OFFLINE=1, HAMLE_NO_UPDATE=1.
 */
const FIRST_CHECK_MS = Number(process.env.HAMLE_UPDATE_DELAY_MS) || 15_000
const RECHECK_MS = 4 * 60 * 60 * 1000

export function updatesEnabled(): boolean {
  return app.isPackaged && !process.windowsStore && process.env.HAMLE_FORCE_OFFLINE !== '1' && process.env.HAMLE_NO_UPDATE !== '1'
}

export function registerUpdater(getWindow: () => BrowserWindow | null): void {
  let controller: UpdateController | null = null

  if (updatesEnabled()) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { autoUpdater } = require('electron-updater') as typeof import('electron-updater')
    autoUpdater.autoDownload = false // indirme yalnızca kullanıcı onayıyla
    autoUpdater.autoInstallOnAppQuit = true // indirilmiş güncelleme kapanışta kurulur
    autoUpdater.logger = null // hatalar aşağıda kısa bir uyarı olarak yazılır
    controller = createUpdateController({
      updater: autoUpdater as unknown as UpdaterLike,
      isOnline: () => net.isOnline(),
      notify: (status) => getWindow()?.webContents.send('update:status', status),
      log: (msg) => console.warn(`[hamle] ${msg}`)
    })
    const c = controller
    setTimeout(() => void c.check(), FIRST_CHECK_MS)
    setInterval(() => void c.check(), RECHECK_MS).unref?.()
  }

  const idle: UpdateStatus = { phase: 'idle' }
  ipcMain.handle('update:status', () => controller?.status() ?? idle)
  ipcMain.handle('update:download', () => controller?.download())
  ipcMain.handle('update:install', () => controller?.install())
  ipcMain.handle('update:dismiss', () => controller?.dismiss())
}
