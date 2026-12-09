import { app, BrowserWindow, session } from 'electron'
import { join } from 'node:path'
import { createSessionHolder, registerAccountIpc } from './account'
import { registerIpc } from './ipc'
import { installNetworkGuard } from './networkGuard'
import { APP_ORIGIN, registerAppProtocol, registerAppScheme } from './protocol'
import { openPuzzleSource } from './puzzleDb'
import { registerExtraIpc } from './extra'
import { registerBackupIpc } from './backup'
import { createProfileManager } from './profiles'
import { live } from './session'
import { registerUpdater } from './updater'
import { migrateLegacyData } from './legacyData'
import { APP_META } from '../shared/appMeta'
import { registerCloudIpc } from './cloud'

registerAppScheme()

// Testler için ayrı veri klasörü (gerçek ilerlemeye dokunmaz).
if (process.env.HAMLE_USER_DATA) app.setPath('userData', process.env.HAMLE_USER_DATA)
else {
  // Eski adla (Hamle) kaydedilmiş profilleri yeni klasöre kopyala (yalnızca ilk açılışta, yeni klasör boşsa).
  try {
    migrateLegacyData(app.getPath('appData'), app.getPath('userData'))
  } catch (e) {
    console.error('eski veri taşınamadı', e)
  }
}

const devUrl = process.env['ELECTRON_RENDERER_URL']
const isDev = !app.isPackaged && !!devUrl

let mainWindow: BrowserWindow | null = null

/** Bulmaca veritabanı: paketlenmişte resources/data, geliştirmede proje kökü/resources/data. */
function puzzleDbPath(): string {
  if (process.env.HAMLE_PUZZLE_DB) return process.env.HAMLE_PUZZLE_DB
  return app.isPackaged
    ? join(process.resourcesPath, 'data', 'puzzles.db')
    : join(app.getAppPath(), 'resources', 'data', 'puzzles.db')
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1024,
    minHeight: 680,
    show: false,
    backgroundColor: '#100e16',
    autoHideMenuBar: true,
    title: APP_META.name,
    ...(app.isPackaged ? {} : { icon: join(__dirname, '../../build/icon.png') }),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false
    }
  })

  mainWindow.once('ready-to-show', () => mainWindow?.show())
  mainWindow.on('closed', () => {
    mainWindow = null
  })

  // Dış bağlantı açma ve sayfa dışına gezinme kapalı.
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const allowed = url.startsWith(APP_ORIGIN) || (isDev && devUrl && url.startsWith(devUrl))
    if (!allowed) event.preventDefault()
  })

  if (isDev && devUrl) void mainWindow.loadURL(devUrl)
  else void mainWindow.loadURL(`${APP_ORIGIN}/index.html`)
}

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.focus()
  })

  void app.whenReady().then(() => {
    const ses = session.defaultSession
    const allow = isDev && devUrl ? [devUrl, devUrl.replace(/^http/, 'ws')] : []
    installNetworkGuard(ses, allow)
    if (process.env.HAMLE_FORCE_OFFLINE === '1') ses.enableNetworkEmulation({ offline: true })
    ses.setPermissionRequestHandler((_wc, _permission, callback) => callback(false))

    registerAppProtocol(join(__dirname, '../renderer'))

    // Profil sistemi: her profilin ayrı veritabanı var; IPC uçları o anki profile vekil (live) üzerinden gider.
    const profiles = createProfileManager(app.getPath('userData'))
    const puzzleSource = openPuzzleSource(puzzleDbPath())
    const sessions = createSessionHolder(profiles, puzzleSource)
    const cur = <K extends 'repo' | 'puzzles' | 'myPuzzles' | 'extra' | 'stats' | 'backup'>(k: K) =>
      live(() => sessions.get()?.[k] ?? null)
    registerAccountIpc(profiles, sessions)
    // Otomatik testler: giriş ekranını atlayıp adı verilen profille açılır (yoksa oluşturulur).
    const autoProfile = process.env.HAMLE_AUTO_PROFILE
    if (autoProfile) {
      const found = profiles.list().find((p) => p.name === autoProfile)
      const id = found?.id ?? (profiles.create({ name: autoProfile, avatar: 'k-violet' }) as { value: { id: string } }).value.id
      profiles.authorize(id)
      sessions.open(id)
    }
    const dataDir = (): string => sessions.get()?.dir ?? app.getPath('userData')
    registerIpc(cur('repo'), cur('puzzles'), cur('myPuzzles'), () => mainWindow, dataDir)
    registerExtraIpc(cur('extra'), cur('stats'))
    registerBackupIpc(cur('backup'), () => mainWindow, dataDir)
    registerUpdater(() => mainWindow)
    registerCloudIpc(() => sessions.get(), process.env.HAMLE_FORCE_OFFLINE === '1', () => mainWindow)
    app.on('will-quit', () => {
      puzzleSource.close()
      sessions.close()
    })

    createWindow()
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  app.on('window-all-closed', () => {
    app.quit()
  })
}
