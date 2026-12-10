import { app, dialog, ipcMain, type BrowserWindow } from 'electron'
import { mkdir, readdir, readFile, stat, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { BackupResult } from '../shared/api'
import { BackupFormatError, parseBackup, type BackupStore } from './backupStore'

const MAX_BACKUP_BYTES = 300 * 1024 * 1024
const KEEP_SAFETY_COPIES = 5
const FILTERS = [{ name: 'PawnUp backup', extensions: ['json'] }]

const pad = (n: number): string => String(n).padStart(2, '0')
const stamp = (d: Date, withTime: boolean): string => {
  const day = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  if (!withTime) return day
  // milisaniyeye kadar: adlar sıralanınca zaman sırası çıkar
  return `${day}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}-${String(d.getMilliseconds()).padStart(3, '0')}`
}

/** Geri yükleme / sıfırlamadan önceki otomatik güvenlik kopyası (<profil>/backups, son 5 tanesi tutulur). Bulut yedeği de kullanır. */
export async function writeSafetyCopy(store: BackupStore, dir: string): Promise<string | null> {
  const safetyDir = join(dir, 'backups')
  try {
    await mkdir(safetyDir, { recursive: true })
    // art arda iki kopya (ör. sıfırla + hemen geri yükle) birbirinin üzerine yazmasın: 'wx' + yeni zaman damgası
    const data = JSON.stringify(store.dump(app.getVersion()))
    let file = ''
    for (let i = 0; ; i++) {
      file = join(safetyDir, `otomatik-${stamp(new Date(), true)}.json`)
      try {
        await writeFile(file, data, { encoding: 'utf8', flag: 'wx' })
        break
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== 'EEXIST' || i >= 20) throw e
        await new Promise((r) => setTimeout(r, 3))
      }
    }
    const old = (await readdir(safetyDir)).filter((f) => f.startsWith('otomatik-') && f.endsWith('.json')).sort()
    for (const f of old.slice(0, Math.max(0, old.length - KEEP_SAFETY_COPIES))) await unlink(join(safetyDir, f)).catch(() => {})
    return file
  } catch {
    return null
  }
}

/** Yedekle / geri yükle / sıfırla IPC uçları. Geri yükleme ve sıfırlamadan önce otomatik güvenlik kopyası alınır. */
export function registerBackupIpc(
  store: BackupStore,
  getWindow: () => BrowserWindow | null,
  /** o anki profilin klasörü; güvenlik kopyaları <klasör>/backups altına yazılır */
  getDir: () => string
): void {

  const safetyCopy = (): Promise<string | null> => writeSafetyCopy(store, getDir())

  ipcMain.handle('backup:counts', () => store.counts())

  ipcMain.handle('backup:export', async (): Promise<BackupResult> => {
    const win = getWindow()
    const options = {
      defaultPath: join(app.getPath('documents'), `hamle-yedek-${stamp(new Date(), false)}.json`),
      filters: FILTERS
    }
    const res = win ? await dialog.showSaveDialog(win, options) : await dialog.showSaveDialog(options)
    if (res.canceled || !res.filePath) return { ok: false, reason: 'canceled' }
    try {
      const file = store.dump(app.getVersion())
      await writeFile(res.filePath, JSON.stringify(file), 'utf8')
      return { ok: true, path: res.filePath, counts: store.counts() }
    } catch {
      return { ok: false, reason: 'io' }
    }
  })

  ipcMain.handle('backup:import', async (): Promise<BackupResult> => {
    const win = getWindow()
    const options = { properties: ['openFile' as const], filters: FILTERS }
    const res = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)
    const path = res.filePaths[0]
    if (res.canceled || !path) return { ok: false, reason: 'canceled' }
    let text: string
    try {
      if ((await stat(path)).size > MAX_BACKUP_BYTES) return { ok: false, reason: 'format' }
      text = await readFile(path, 'utf8')
    } catch {
      return { ok: false, reason: 'io' }
    }
    try {
      const file = parseBackup(text) // önce doğrula: bozuk dosya mevcut veriye dokunmaz
      await safetyCopy()
      return { ok: true, path, counts: store.restore(file) }
    } catch (e) {
      return { ok: false, reason: e instanceof BackupFormatError ? e.code : 'corrupt' }
    }
  })

  ipcMain.handle('backup:reset', async (): Promise<{ safetyCopy: string | null }> => {
    const copy = await safetyCopy()
    store.reset()
    return { safetyCopy: copy }
  })
}
