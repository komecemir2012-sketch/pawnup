import { contextBridge, ipcRenderer } from 'electron'
import type { HamleApi } from '../shared/api'

// Renderer'a yalnızca bu dar API açılır; Node/Electron nesneleri sızmaz.
const api: HamleApi = {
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
    get: (id) => ipcRenderer.invoke('games:get', id),
    remove: (id) => ipcRenderer.invoke('games:remove', id)
  },
  files: {
    saveText: (opts) => ipcRenderer.invoke('files:saveText', opts),
    copyText: (text) => ipcRenderer.invoke('files:copyText', text)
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
  app: {
    info: () => ipcRenderer.invoke('app:info')
  }
}

contextBridge.exposeInMainWorld('hamle', api)
