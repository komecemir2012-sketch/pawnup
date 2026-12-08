import { app, BrowserWindow, clipboard, dialog, ipcMain } from 'electron'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { AppInfo, GameRecordInput, RatingKind, RatingValue, SaveTextOptions } from '../shared/api'
import { getBlockedRequests } from './networkGuard'
import type { Repo } from './repo'

const isKind = (k: unknown): k is RatingKind => k === 'game' || k === 'puzzle'
const isFiniteNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)

export function registerIpc(repo: Repo, getWindow: () => BrowserWindow | null): void {
  ipcMain.handle('settings:getAll', () => repo.settingsGetAll())
  ipcMain.handle('settings:set', (_e, key: unknown, value: unknown) => {
    if (typeof key !== 'string' || key.length === 0 || key.length > 100) throw new Error('Geçersiz ayar anahtarı')
    repo.settingsSet(key, value)
  })

  ipcMain.handle('ratings:get', (_e, kind: unknown) => {
    if (!isKind(kind)) throw new Error('Geçersiz puan türü')
    return repo.ratingGet(kind)
  })
  ipcMain.handle('ratings:save', (_e, kind: unknown, next: RatingValue, delta: unknown, refId: unknown) => {
    if (!isKind(kind)) throw new Error('Geçersiz puan türü')
    if (!next || !isFiniteNum(next.rating) || !isFiniteNum(next.rd) || !isFiniteNum(next.vol) || !isFiniteNum(delta)) {
      throw new Error('Geçersiz puan değeri')
    }
    return repo.ratingSave(kind, next, delta, isFiniteNum(refId) ? refId : null)
  })
  ipcMain.handle('ratings:history', (_e, kind: unknown, limit: unknown) => {
    if (!isKind(kind)) throw new Error('Geçersiz puan türü')
    return repo.ratingHistory(kind, isFiniteNum(limit) ? limit : 500)
  })

  ipcMain.handle('games:save', (_e, input: GameRecordInput) => {
    if (!input || typeof input.pgn !== 'string') throw new Error('Geçersiz oyun kaydı')
    return repo.gameSave(input)
  })
  ipcMain.handle('games:list', (_e, opts: { limit?: number; offset?: number } | undefined) =>
    repo.gameList(opts?.limit ?? 50, opts?.offset ?? 0)
  )
  ipcMain.handle('games:get', (_e, id: unknown) => (isFiniteNum(id) ? repo.gameGet(id) : null))
  ipcMain.handle('games:remove', (_e, id: unknown) => {
    if (isFiniteNum(id)) repo.gameDelete(id)
  })

  ipcMain.handle('files:saveText', async (_e, opts: SaveTextOptions) => {
    const win = getWindow()
    const options = {
      defaultPath: join(app.getPath('documents'), opts.defaultName),
      filters: opts.filters ?? [{ name: 'PGN', extensions: ['pgn'] }]
    }
    const res = win ? await dialog.showSaveDialog(win, options) : await dialog.showSaveDialog(options)
    if (res.canceled || !res.filePath) return null
    await writeFile(res.filePath, opts.content, 'utf8')
    return res.filePath
  })

  ipcMain.handle('files:copyText', (_e, text: unknown) => {
    if (typeof text === 'string' && text.length < 5_000_000) clipboard.writeText(text)
  })

  ipcMain.handle(
    'app:info',
    (): AppInfo => ({
      version: app.getVersion(),
      isPackaged: app.isPackaged,
      userDataPath: app.getPath('userData'),
      platform: process.platform,
      electron: process.versions.electron,
      blockedRequests: getBlockedRequests(),
      forcedOffline: process.env.HAMLE_FORCE_OFFLINE === '1'
    })
  )
}
