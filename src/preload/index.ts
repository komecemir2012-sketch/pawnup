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
  app: {
    info: () => ipcRenderer.invoke('app:info')
  }
}

contextBridge.exposeInMainWorld('hamle', api)
