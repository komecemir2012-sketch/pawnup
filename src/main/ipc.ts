import { updatesEnabled } from './updater'
import { app, BrowserWindow, clipboard, dialog, ipcMain } from 'electron'
import { readFile, stat, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import type {
  AppInfo,
  GameMode,
  GameQuery,
  GameRecordInput,
  GameResult,
  MyPuzzleInput,
  RatingKind,
  RatingValue,
  SaveTextOptions
} from '../shared/api'
import type { GameReview } from '../shared/review'
import type { MyPuzzleService } from './myPuzzles'
import { getBlockedRequests } from './networkGuard'
import type { Repo } from './repo'
import type { PuzzleService } from './puzzleService'
import type { PuzzleAttemptInput, PuzzleLadderRequest, PuzzleMode, PuzzleNextRequest, RunMode } from '../shared/puzzles'

const isKind = (k: unknown): k is RatingKind => k === 'game' || k === 'puzzle'
const isFiniteNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)

const GAME_MODES: GameMode[] = ['bot', 'friend', 'import', 'analysis']
const RESULTS: GameResult[] = ['1-0', '0-1', '1/2-1/2', '*']
const MAX_PGN = 2_000_000

function cleanGame(input: GameRecordInput): GameRecordInput {
  if (!input || typeof input.pgn !== 'string' || input.pgn.length > MAX_PGN) throw new Error('Geçersiz oyun kaydı')
  if (!GAME_MODES.includes(input.mode) || !RESULTS.includes(input.result)) throw new Error('Geçersiz oyun kaydı')
  const str = (v: unknown, max = 200): string | null => (typeof v === 'string' && v.length > 0 ? v.slice(0, max) : null)
  return {
    ...input,
    white: str(input.white) ?? '?',
    black: str(input.black) ?? '?',
    timeControl: str(input.timeControl, 40) ?? '-',
    termination: str(input.termination, 40) ?? '',
    plies: Number.isFinite(input.plies) ? input.plies : 0,
    tags: Array.isArray(input.tags) ? input.tags.filter((t) => typeof t === 'string').map((t) => t.slice(0, 40)).slice(0, 20) : [],
    event: str(input.event),
    site: str(input.site),
    date: str(input.date, 20)
  }
}

export function registerIpc(
  repo: Repo,
  puzzles: PuzzleService,
  myPuzzles: MyPuzzleService,
  getWindow: () => BrowserWindow | null,
  /** o anki profilin veri klasörü */
  getDataDir: () => string = () => app.getPath('userData')
): void {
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

  ipcMain.handle('games:save', (_e, input: GameRecordInput) => repo.gameSave(cleanGame(input)))
  ipcMain.handle('games:importMany', (_e, inputs: unknown) => {
    if (!Array.isArray(inputs) || inputs.length > 20_000) throw new Error('Geçersiz içe aktarma')
    return repo.gameImportMany(inputs.map((i) => cleanGame(i as GameRecordInput)))
  })
  ipcMain.handle('games:query', (_e, q: GameQuery) => {
    const query: GameQuery = {
      search: typeof q?.search === 'string' ? q.search.slice(0, 100) : undefined,
      mode: GAME_MODES.includes(q?.mode as GameMode) ? q.mode : null,
      result: RESULTS.includes(q?.result as GameResult) ? q.result : null,
      tag: typeof q?.tag === 'string' ? q.tag.slice(0, 40) : null,
      reviewed: typeof q?.reviewed === 'boolean' ? q.reviewed : null,
      limit: isFiniteNum(q?.limit) ? q.limit : 50,
      offset: isFiniteNum(q?.offset) ? q.offset : 0
    }
    return repo.gameQuery(query)
  })
  ipcMain.handle('games:setReview', (_e, id: unknown, review: GameReview) => {
    if (!isFiniteNum(id) || !review || review.version !== 1 || !Array.isArray(review.moves)) throw new Error('Geçersiz inceleme')
    repo.gameSetReview(id, review)
  })
  ipcMain.handle('games:setTags', (_e, id: unknown, tags: unknown) => {
    if (!isFiniteNum(id) || !Array.isArray(tags)) throw new Error('Geçersiz etiket')
    const clean = [...new Set(tags.filter((t): t is string => typeof t === 'string').map((t) => t.trim().slice(0, 40)).filter(Boolean))]
    repo.gameSetTags(id, clean.slice(0, 20))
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

  ipcMain.handle('files:openText', async (_e, filters?: { name: string; extensions: string[] }[]) => {
    // Testlerde pencere açmadan dosya seçimi (yalnızca HAMLE_E2E_OPEN_FILE ayarlıysa)
    let file = process.env.HAMLE_E2E_OPEN_FILE || null
    if (!file) {
      const win = getWindow()
      const options = {
        properties: ['openFile' as const],
        filters: filters ?? [{ name: 'PGN', extensions: ['pgn', 'txt'] }]
      }
      const res = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)
      if (res.canceled || res.filePaths.length === 0) return null
      file = res.filePaths[0]
    }
    const info = await stat(file)
    if (info.size > 50 * 1024 * 1024) throw new Error('Dosya çok büyük (en fazla 50 MB)')
    return { name: basename(file), content: await readFile(file, 'utf8') }
  })

  // ---- oyunlardan bulmacalar ----
  const cleanItems = (items: unknown): MyPuzzleInput[] =>
    (Array.isArray(items) ? items : [])
      .filter(
        (it): it is MyPuzzleInput =>
          !!it &&
          isFiniteNum(it.ply) &&
          (it.color === 'w' || it.color === 'b') &&
          typeof it.fen === 'string' &&
          Array.isArray(it.moves) &&
          it.moves.length >= 2 &&
          it.moves.every((m: unknown) => typeof m === 'string' && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m))
      )
      .map((it) => ({ ...it, alts: Array.isArray(it.alts) ? it.alts.filter((a) => typeof a === 'string').slice(0, 4) : [] }))
      .slice(0, 200)
  ipcMain.handle('myPuzzles:add', (_e, gameId: unknown, items: unknown) => {
    if (!isFiniteNum(gameId)) throw new Error('Geçersiz oyun')
    return myPuzzles.add(gameId, cleanItems(items))
  })
  ipcMain.handle('myPuzzles:next', (_e, exclude: unknown) =>
    myPuzzles.next(Array.isArray(exclude) ? exclude.filter(isFiniteNum).slice(0, 5000) : [])
  )
  ipcMain.handle('myPuzzles:attempt', (_e, id: unknown, success: unknown, timeMs: unknown, hints: unknown) => {
    if (!isFiniteNum(id) || !isFiniteNum(timeMs) || !isFiniteNum(hints)) throw new Error('Geçersiz deneme')
    return myPuzzles.attempt(id, success === true, timeMs, hints)
  })
  ipcMain.handle('myPuzzles:counts', () => myPuzzles.counts())

  // ---- bulmacalar ----
  const isStr = (v: unknown, max = 200): v is string => typeof v === 'string' && v.length > 0 && v.length <= max
  const strList = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x) => isStr(x, 20)).slice(0, 5000) : [])
  const MODES: PuzzleMode[] = ['rated', 'theme', 'rush3', 'rush5', 'survival', 'daily', 'review']
  const RUNS: RunMode[] = ['rush3', 'rush5', 'survival']

  ipcMain.handle('puzzles:status', () => puzzles.status())
  ipcMain.handle('puzzles:get', (_e, id: unknown) => (isStr(id, 20) ? puzzles.get(id) : null))
  ipcMain.handle('puzzles:next', (_e, req: PuzzleNextRequest) => {
    if (!req || !isFiniteNum(req.target)) throw new Error('Geçersiz istek')
    return puzzles.next({
      target: req.target,
      theme: isStr(req.theme, 60) ? req.theme : null,
      opening: isStr(req.opening, 120) ? req.opening : null,
      exclude: strList(req.exclude)
    })
  })
  ipcMain.handle('puzzles:ladder', (_e, req: PuzzleLadderRequest) => {
    if (!req || !isFiniteNum(req.start) || !isFiniteNum(req.step) || !isFiniteNum(req.count)) throw new Error('Geçersiz istek')
    return puzzles.ladder({ start: req.start, step: req.step, count: req.count, exclude: strList(req.exclude) })
  })
  ipcMain.handle('puzzles:attempt', (_e, input: PuzzleAttemptInput) => {
    if (!input || !isStr(input.puzzleId, 20) || !MODES.includes(input.mode)) throw new Error('Geçersiz deneme')
    if (!isFiniteNum(input.timeMs) || !isFiniteNum(input.hints)) throw new Error('Geçersiz deneme')
    return puzzles.attempt({ ...input, success: input.success === true })
  })
  ipcMain.handle('puzzles:reviewNext', (_e, exclude: unknown) => puzzles.reviewNext(strList(exclude)))
  ipcMain.handle('puzzles:reviewCounts', () => puzzles.reviewCounts())
  ipcMain.handle('puzzles:daily', () => puzzles.daily())
  ipcMain.handle('puzzles:saveRun', (_e, mode: unknown, score: unknown, mistakes: unknown, durationMs: unknown) => {
    if (!RUNS.includes(mode as RunMode) || !isFiniteNum(score) || !isFiniteNum(mistakes) || !isFiniteNum(durationMs)) {
      throw new Error('Geçersiz skor')
    }
    return puzzles.saveRun(mode as RunMode, score, mistakes, durationMs)
  })
  ipcMain.handle('puzzles:stats', () => puzzles.stats())

  ipcMain.handle(
    'app:info',
    (): AppInfo => ({
      version: app.getVersion(),
      isPackaged: app.isPackaged,
      userDataPath: getDataDir(),
      platform: process.platform,
      electron: process.versions.electron,
      blockedRequests: getBlockedRequests(),
      forcedOffline: process.env.HAMLE_FORCE_OFFLINE === '1',
      store: !!process.windowsStore,
      updates: updatesEnabled()
    })
  )
}
