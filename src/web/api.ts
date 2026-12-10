import type { AppInfo, BackupResult, GameMode, GameQuery, GameRecordInput, GameResult, HamleApi, UpdateStatus } from '../shared/api'
import { isOpenDeck } from '../main/extraStore'
import { BackupFormatError, parseBackup } from '../main/backupStore'
import type { Quality } from '../shared/srs'
import type { WebRuntime, WebSession } from './runtime'
import { createWebCloud } from './cloud'
import { idb } from './idb'

/**
 * Web sürümünün `window.hamle` uygulaması. Masaüstünde preload + IPC + ana süreç ne yapıyorsa burada aynı
 * servisler (repo, extraStore …) doğrudan çağrılır. Dönüşler kopyalanır (IPC'deki gibi), böylece arayüz
 * servisin nesnelerini yanlışlıkla değiştiremez. Dosya pencereleri yerine tarayıcı indirme / dosya seçici kullanılır.
 */
export interface WebApiDeps {
  runtime: WebRuntime
  ensurePuzzles(): Promise<void>
  version: string
}

const GAME_MODES: GameMode[] = ['bot', 'friend', 'import', 'analysis']
const RESULTS: GameResult[] = ['1-0', '0-1', '1/2-1/2', '*']
const isNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)

function cleanGame(input: GameRecordInput): GameRecordInput {
  if (!input || typeof input.pgn !== 'string') throw new Error('Geçersiz oyun kaydı')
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

const clone = <T>(v: T): T => (v === undefined || v === null || typeof v !== 'object' ? v : structuredClone(v))

/** Tarayıcıda dosya indir */
export function download(name: string, content: string, type = 'text/plain'): void {
  const url = URL.createObjectURL(new Blob([content], { type: `${type};charset=utf-8` }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** Tarayıcı dosya seçicisi; iptalde null */
export function pickFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = accept
    input.style.display = 'none'
    let done = false
    const finish = (f: File | null): void => {
      if (done) return
      done = true
      input.remove()
      resolve(f)
    }
    input.addEventListener('change', () => finish(input.files?.[0] ?? null))
    input.addEventListener('cancel', () => finish(null))
    document.body.appendChild(input)
    input.click()
  })
}

const pad = (n: number): string => String(n).padStart(2, '0')
const day = (d = new Date()): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export function createWebApi({ runtime, ensurePuzzles, version }: WebApiDeps): HamleApi {
  const s = (): WebSession => {
    const cur = runtime.get()
    if (!cur) throw new Error('Profil seçilmedi')
    return cur
  }
  /** Servis çağrısı: hata → reddedilen söz, dönüş → kopya */
  const run = <T>(fn: (x: WebSession) => T): Promise<Awaited<T>> =>
    Promise.resolve()
      .then(() => fn(s()))
      .then((v) => clone(v) as Awaited<T>)
  const withPuzzles = <T>(fn: (x: WebSession) => T): Promise<Awaited<T>> => ensurePuzzles().then(() => run(fn))

  const extFilters = (filters?: { name: string; extensions: string[] }[]): string =>
    (filters ?? [{ name: 'PGN', extensions: ['pgn', 'txt'] }]).flatMap((f) => f.extensions.map((e) => `.${e}`)).join(',')

  return {
    repertoires: {
      list: () => run((x) => x.extra.repList()),
      get: (id) => run((x) => (isNum(id) ? x.extra.repGet(id) : null)),
      create: (input) =>
        run((x) => {
          if (!input || typeof input.name !== 'string' || (input.color !== 'w' && input.color !== 'b')) throw new Error('Geçersiz repertuvar')
          return x.extra.repCreate({ name: input.name.slice(0, 120), color: input.color, pgn: String(input.pgn ?? ''), packId: input.packId ?? null })
        }),
      update: (id, patch) => run((x) => x.extra.repUpdate(id, patch ?? {})),
      remove: (id) => run((x) => x.extra.repDelete(id))
    },
    srs: {
      cards: (deck) => run((x) => (isOpenDeck(deck) ? x.extra.srsCards(deck) : [])),
      review: (deck, ref, quality) =>
        run((x) => {
          if (!isOpenDeck(deck) || typeof ref !== 'string' || !isNum(quality)) throw new Error('Geçersiz kart')
          return x.extra.srsReview(deck, ref, Math.max(0, Math.min(5, Math.round(quality))) as Quality)
        }),
      counts: (deck) => run((x) => (isOpenDeck(deck) ? x.extra.srsCounts(deck) : { due: 0, total: 0, learned: 0 })),
      remove: (deck, ref) => run((x) => (isOpenDeck(deck) ? x.extra.srsRemove(deck, ref) : undefined))
    },
    store: {
      get: <T>(key: string) => run((x) => x.extra.kvGet(key) as T | null),
      set: (key, value) => run((x) => x.extra.kvSet(key, value)),
      all: (prefix) => run((x) => x.extra.kvAll(prefix))
    },
    activity: {
      add: (kind, ref, value) => run((x) => x.extra.activityAdd(kind, typeof ref === 'string' ? ref.slice(0, 120) : '', isNum(value) ? value : 1)),
      since: (ts) => run((x) => x.extra.activitySince(isNum(ts) ? ts : 0))
    },
    stats: {
      raw: () => withPuzzles((x) => x.stats.raw())
    },
    settings: {
      getAll: () => run((x) => x.repo.settingsGetAll()),
      set: (key, value) => run((x) => x.repo.settingsSet(key, value))
    },
    ratings: {
      get: (kind) => run((x) => x.repo.ratingGet(kind)),
      save: (kind, next, delta, refId) => run((x) => x.repo.ratingSave(kind, next, delta, isNum(refId) ? refId : null)),
      history: (kind, limit) => run((x) => x.repo.ratingHistory(kind, isNum(limit) ? limit : 500))
    },
    games: {
      save: (input) => run((x) => x.repo.gameSave(cleanGame(input))),
      list: (opts) => run((x) => x.repo.gameList(opts?.limit ?? 50, opts?.offset ?? 0)),
      query: (q: GameQuery) =>
        run((x) =>
          x.repo.gameQuery({
            search: typeof q?.search === 'string' ? q.search.slice(0, 100) : undefined,
            mode: GAME_MODES.includes(q?.mode as GameMode) ? q.mode : null,
            result: RESULTS.includes(q?.result as GameResult) ? q.result : null,
            tag: typeof q?.tag === 'string' ? q.tag.slice(0, 40) : null,
            reviewed: typeof q?.reviewed === 'boolean' ? q.reviewed : null,
            limit: isNum(q?.limit) ? q.limit : 50,
            offset: isNum(q?.offset) ? q.offset : 0
          })
        ),
      get: (id) => run((x) => (isNum(id) ? x.repo.gameGet(id) : null)),
      remove: (id) => run((x) => (isNum(id) ? x.repo.gameDelete(id) : undefined)),
      setReview: (id, review) => run((x) => x.repo.gameSetReview(id, review)),
      setTags: (id, tags) =>
        run((x) => {
          const clean = [...new Set((tags ?? []).filter((t) => typeof t === 'string').map((t) => t.trim().slice(0, 40)).filter(Boolean))]
          return x.repo.gameSetTags(id, clean.slice(0, 20))
        }),
      importMany: (inputs) => run((x) => x.repo.gameImportMany(inputs.map(cleanGame)))
    },
    myPuzzles: {
      add: (gameId, items) => run((x) => x.myPuzzles.add(gameId, items.slice(0, 200))),
      next: (exclude) => run((x) => x.myPuzzles.next(exclude ?? [])),
      attempt: (id, success, timeMs, hints) => run((x) => x.myPuzzles.attempt(id, success === true, timeMs, hints)),
      counts: () => run((x) => x.myPuzzles.counts())
    },
    files: {
      saveText: async (opts) => {
        download(opts.defaultName, opts.content)
        return opts.defaultName
      },
      copyText: async (text) => {
        try {
          await navigator.clipboard.writeText(text)
        } catch {
          // izin yoksa eski yol
          const ta = document.createElement('textarea')
          ta.value = text
          document.body.appendChild(ta)
          ta.select()
          document.execCommand('copy')
          ta.remove()
        }
      },
      openText: async (filters) => {
        const f = await pickFile(extFilters(filters))
        if (!f) return null
        if (f.size > 50 * 1024 * 1024) throw new Error('Dosya çok büyük (en fazla 50 MB)')
        return { name: f.name, content: await f.text() }
      }
    },
    puzzles: {
      status: () => withPuzzles((x) => x.puzzles.status()),
      get: (id) => withPuzzles((x) => x.puzzles.get(id)),
      next: (req) => withPuzzles((x) => x.puzzles.next({ ...req, exclude: req.exclude ?? [] })),
      ladder: (req) => withPuzzles((x) => x.puzzles.ladder(req)),
      attempt: (input) => withPuzzles((x) => x.puzzles.attempt({ ...input, success: input.success === true })),
      reviewNext: (exclude) => withPuzzles((x) => x.puzzles.reviewNext(exclude ?? [])),
      reviewCounts: () => withPuzzles((x) => x.puzzles.reviewCounts()),
      daily: () => withPuzzles((x) => x.puzzles.daily()),
      saveRun: (mode, score, mistakes, durationMs) => withPuzzles((x) => x.puzzles.saveRun(mode, score, mistakes, durationMs)),
      stats: () => withPuzzles((x) => x.puzzles.stats())
    },
    backup: {
      counts: () => run((x) => x.backup.counts()),
      export: async (): Promise<BackupResult> => {
        const x = s()
        const name = `pawnup-yedek-${day()}.json`
        download(name, JSON.stringify(x.backup.dump(version)), 'application/json')
        return { ok: true, path: name, counts: x.backup.counts() }
      },
      import: async (): Promise<BackupResult> => {
        const f = await pickFile('.json,application/json')
        if (!f) return { ok: false, reason: 'canceled' }
        if (f.size > 300 * 1024 * 1024) return { ok: false, reason: 'format' }
        let text: string
        try {
          text = await f.text()
        } catch {
          return { ok: false, reason: 'io' }
        }
        try {
          const file = parseBackup(text) // önce doğrula: bozuk dosya mevcut veriye dokunmaz
          const x = s()
          await safetyCopy(x)
          const counts = x.backup.restore(file)
          await x.flush()
          return { ok: true, path: f.name, counts }
        } catch (e) {
          return { ok: false, reason: e instanceof BackupFormatError ? e.code : 'corrupt' }
        }
      },
      reset: async () => {
        const x = s()
        const copy = await safetyCopy(x)
        x.backup.reset()
        await x.flush()
        return { safetyCopy: copy }
      }
    },
    update: {
      status: async (): Promise<UpdateStatus> => ({ phase: 'idle' }),
      download: async () => undefined,
      install: async () => undefined,
      dismiss: async () => undefined,
      onStatus: () => () => undefined
    },
    app: {
      info: async (): Promise<AppInfo> => ({
        version,
        isPackaged: true,
        userDataPath: '',
        platform: 'web',
        electron: '',
        blockedRequests: [],
        forcedOffline: false,
        store: false,
        updates: false
      })
    },
    account: {
      list: async () => runtime.list(),
      current: async () => runtime.current(),
      create: (input) => runtime.create(input),
      signIn: async (id, password) => {
        const r = await runtime.signIn(id, password)
        if (!r.ok && r.error === 'wrongPassword') await new Promise((res) => setTimeout(res, 600))
        return r
      },
      continueAsGuest: () => runtime.continueAsGuest(),
      saveGuest: (input) => runtime.saveGuest(input),
      signOut: () => runtime.signOut(),
      update: async (id, patch) => runtime.update(id, patch),
      setPassword: (id, cur, next) => runtime.setPassword(id, cur, next),
      verify: (id, password) => runtime.verify(id, password),
      remove: (id, password) => runtime.remove(id, password),
      prefs: async () => runtime.prefs(),
      setPrefs: async (patch) => runtime.setPrefs(patch),
      systemHints: async () => ({ userName: '', locale: navigator.language || 'en' })
    },
    cloud: createWebCloud(() => runtime.get(), {
      appVersion: version,
      dump: () => s().backup.dump(version),
      counts: () => s().backup.counts(),
      restore: async (file) => {
        const x = s()
        await safetyCopy(x)
        const counts = x.backup.restore(file)
        await x.flush()
        return counts
      }
    })
  }

  /** Geri yükleme / sıfırlamadan önceki otomatik güvenlik kopyası (profil başına son kopya, IndexedDB'de). */
  async function safetyCopy(x: WebSession): Promise<string | null> {
    try {
      const name = `otomatik-${day()}`
      await idb.set(`backup:${x.id}`, JSON.stringify(x.backup.dump(version)))
      return name
    } catch {
      return null
    }
  }
}
