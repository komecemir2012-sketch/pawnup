import { contextBridge, ipcRenderer } from 'electron'
import type { HamleApi, UpdateStatus } from '../shared/api'

// Renderer'a yalnızca bu dar API açılır; Node/Electron nesneleri sızmaz.
const api: HamleApi = {
  repertoires: {
    list: () => ipcRenderer.invoke('repertoires:list'),
    get: (id) => ipcRenderer.invoke('repertoires:get', id),
    create: (input) => ipcRenderer.invoke('repertoires:create', input),
    update: (id, patch) => ipcRenderer.invoke('repertoires:update', id, patch),
    remove: (id) => ipcRenderer.invoke('repertoires:remove', id)
  },
  srs: {
    cards: (deck) => ipcRenderer.invoke('srs:cards', deck),
    review: (deck, ref, quality) => ipcRenderer.invoke('srs:review', deck, ref, quality),
    counts: (deck) => ipcRenderer.invoke('srs:counts', deck),
    remove: (deck, ref) => ipcRenderer.invoke('srs:remove', deck, ref)
  },
  store: {
    get: (key) => ipcRenderer.invoke('store:get', key),
    set: (key, value) => ipcRenderer.invoke('store:set', key, value),
    all: (prefix) => ipcRenderer.invoke('store:all', prefix)
  },
  activity: {
    add: (kind, ref, value) => ipcRenderer.invoke('activity:add', kind, ref, value),
    since: (ts) => ipcRenderer.invoke('activity:since', ts)
  },
  stats: {
    raw: () => ipcRenderer.invoke('stats:raw')
  },
  settings: {
    getAll: () => ipcRenderer.invoke('settings:getAll'),
    set: (key, value) => ipcRenderer.invoke('settings:set', key, value)
  },
  ratings: {
    get: (kind) => ipcRenderer.invoke('ratings:get', kind),
    save: (kind, next, delta, refId) => ipcRenderer.invoke('ratings:save', kind, next, delta, refId),
    history: (kind, limit) => ipcRenderer.invoke('ratings:history', kind, limit)
  },
  games: {
    save: (input) => ipcRenderer.invoke('games:save', input),
    list: (opts) => ipcRenderer.invoke('games:list', opts),
    query: (q) => ipcRenderer.invoke('games:query', q),
    get: (id) => ipcRenderer.invoke('games:get', id),
    remove: (id) => ipcRenderer.invoke('games:remove', id),
    setReview: (id, review) => ipcRenderer.invoke('games:setReview', id, review),
    setTags: (id, tags) => ipcRenderer.invoke('games:setTags', id, tags),
    importMany: (inputs) => ipcRenderer.invoke('games:importMany', inputs)
  },
  myPuzzles: {
    add: (gameId, items) => ipcRenderer.invoke('myPuzzles:add', gameId, items),
    next: (exclude) => ipcRenderer.invoke('myPuzzles:next', exclude),
    attempt: (id, success, timeMs, hints) => ipcRenderer.invoke('myPuzzles:attempt', id, success, timeMs, hints),
    counts: () => ipcRenderer.invoke('myPuzzles:counts')
  },
  files: {
    saveText: (opts) => ipcRenderer.invoke('files:saveText', opts),
    copyText: (text) => ipcRenderer.invoke('files:copyText', text),
    openText: (filters) => ipcRenderer.invoke('files:openText', filters)
  },
  puzzles: {
    status: () => ipcRenderer.invoke('puzzles:status'),
    get: (id) => ipcRenderer.invoke('puzzles:get', id),
    next: (req) => ipcRenderer.invoke('puzzles:next', req),
    ladder: (req) => ipcRenderer.invoke('puzzles:ladder', req),
    attempt: (input) => ipcRenderer.invoke('puzzles:attempt', input),
    reviewNext: (exclude) => ipcRenderer.invoke('puzzles:reviewNext', exclude),
    reviewCounts: () => ipcRenderer.invoke('puzzles:reviewCounts'),
    daily: () => ipcRenderer.invoke('puzzles:daily'),
    saveRun: (mode, score, mistakes, durationMs) =>
      ipcRenderer.invoke('puzzles:saveRun', mode, score, mistakes, durationMs),
    stats: () => ipcRenderer.invoke('puzzles:stats')
  },
  backup: {
    counts: () => ipcRenderer.invoke('backup:counts'),
    export: () => ipcRenderer.invoke('backup:export'),
    import: () => ipcRenderer.invoke('backup:import'),
    reset: () => ipcRenderer.invoke('backup:reset')
  },
  update: {
    status: () => ipcRenderer.invoke('update:status'),
    download: () => ipcRenderer.invoke('update:download'),
    install: () => ipcRenderer.invoke('update:install'),
    dismiss: () => ipcRenderer.invoke('update:dismiss'),
    onStatus: (fn) => {
      const listener = (_e: unknown, status: UpdateStatus): void => fn(status)
      ipcRenderer.on('update:status', listener)
      return () => {
        ipcRenderer.removeListener('update:status', listener)
      }
    }
  },
  app: {
    info: () => ipcRenderer.invoke('app:info')
  }
}

contextBridge.exposeInMainWorld('hamle', api)
