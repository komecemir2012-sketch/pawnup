import { app, BrowserWindow, session } from 'electron'
import { join } from 'node:path'
import { openDatabase } from './db'
import { registerIpc } from './ipc'
import { installNetworkGuard } from './networkGuard'
import { APP_ORIGIN, registerAppProtocol, registerAppScheme } from './protocol'
import { createRepo } from './repo'
import { openPuzzleSource } from './puzzleDb'
import { createPuzzleService } from './puzzleService'
import { createMyPuzzleService } from './myPuzzles'
import { createExtraStore, registerExtraIpc } from './extra'
import { createStatsStore } from './statsStore'
import { registerBackupIpc } from './backup'
import { createBackupStore } from './backupStore'
import { registerUpdater } from './updater'

registerAppScheme()

// Testler için ayrı veri klasörü (gerçek ilerlemeye dokunmaz).
if (process.env.HAMLE_USER_DATA) app.setPath('userData', process.env.HAMLE_USER_DATA)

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
    backgroundColor: '#302e2b',
    autoHideMenuBar: true,
    title: 'Hamle',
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

    const db = openDatabase(join(app.getPath('userData'), 'hamle.db'))
    const repo = createRepo(db)
    const puzzleSource = openPuzzleSource(puzzleDbPath())
    registerIpc(repo, createPuzzleService(repo, puzzleSource), createMyPuzzleService(repo), () => mainWindow)
    registerExtraIpc(createExtraStore(db), createStatsStore(db, (ids) => puzzleSource.themesOf(ids)))
    registerBackupIpc(createBackupStore(db), () => mainWindow)
    registerUpdater(() => mainWindow)
    app.on('will-quit', () => {
      puzzleSource.close()
      db.close()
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
