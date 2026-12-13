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
  },
  account: {
    list: () => ipcRenderer.invoke('account:list'),
    current: () => ipcRenderer.invoke('account:current'),
    create: (input) => ipcRenderer.invoke('account:create', input),
    signIn: (id, password) => ipcRenderer.invoke('account:signIn', id, password),
    continueAsGuest: () => ipcRenderer.invoke('account:guest'),
    saveGuest: (input) => ipcRenderer.invoke('account:saveGuest', input),
    signOut: () => ipcRenderer.invoke('account:signOut'),
    update: (id, patch) => ipcRenderer.invoke('account:update', id, patch),
    setPassword: (id, cur, next) => ipcRenderer.invoke('account:setPassword', id, cur, next),
    verify: (id, password) => ipcRenderer.invoke('account:verify', id, password),
    remove: (id, password) => ipcRenderer.invoke('account:remove', id, password),
    prefs: () => ipcRenderer.invoke('account:prefs'),
    setPrefs: (patch) => ipcRenderer.invoke('account:setPrefs', patch),
    systemHints: () => ipcRenderer.invoke('account:systemHints')
  },
  cloud: {
    status: () => ipcRenderer.invoke('cloud:status'),
    usernameAvailable: (name) => ipcRenderer.invoke('cloud:usernameAvailable', name),
    signUp: (email, password, username, lang, level) => ipcRenderer.invoke('cloud:signUp', email, password, username, lang, level),
    verifySignup: (email, code) => ipcRenderer.invoke('cloud:verifySignup', email, code),
    resendSignup: (email) => ipcRenderer.invoke('cloud:resendSignup', email),
    signIn: (email, password, lang) => ipcRenderer.invoke('cloud:signIn', email, password, lang),
    signOut: () => ipcRenderer.invoke('cloud:signOut'),
    requestPasswordReset: (email) => ipcRenderer.invoke('cloud:requestPasswordReset', email),
    resetPassword: (email, code, password) => ipcRenderer.invoke('cloud:resetPassword', email, code, password),
    deleteAccount: () => ipcRenderer.invoke('cloud:deleteAccount'),
    feedback: (input, lang) => ipcRenderer.invoke('cloud:feedback', input, lang),
    tournaments: {
      list: () => ipcRenderer.invoke('cloud:tour:list'),
      get: (id) => ipcRenderer.invoke('cloud:tour:get', id),
      join: (id) => ipcRenderer.invoke('cloud:tour:join', id),
      leave: (id) => ipcRenderer.invoke('cloud:tour:leave', id),
      seek: (id) => ipcRenderer.invoke('cloud:tour:seek', id),
      unseek: () => ipcRenderer.invoke('cloud:tour:unseek')
    },
    backup: {
      info: () => ipcRenderer.invoke('cloud:backup:info'),
      upload: () => ipcRenderer.invoke('cloud:backup:upload'),
      restore: () => ipcRenderer.invoke('cloud:backup:restore'),
      remove: () => ipcRenderer.invoke('cloud:backup:remove')
    },
    live: {
      create: (tc, color) => ipcRenderer.invoke('cloud:live:create', tc, color),
      join: (code) => ipcRenderer.invoke('cloud:live:join', code),
      cancel: (gameId) => ipcRenderer.invoke('cloud:live:cancel', gameId),
      act: (gameId, action) => ipcRenderer.invoke('cloud:live:act', gameId, action),
      get: (gameId) => ipcRenderer.invoke('cloud:live:get', gameId),
      mine: () => ipcRenderer.invoke('cloud:live:mine'),
      watch: (gameId) => ipcRenderer.invoke('cloud:live:watch', gameId),
      unwatch: (gameId) => ipcRenderer.invoke('cloud:live:unwatch', gameId),
      seek: (tc) => ipcRenderer.invoke('cloud:live:seek', tc),
      unseek: () => ipcRenderer.invoke('cloud:live:unseek'),
      profile: (userId) => ipcRenderer.invoke('cloud:live:profile', userId),
      liveGames: () => ipcRenderer.invoke('cloud:live:liveGames'),
      chat: (gameId, msg) => ipcRenderer.invoke('cloud:live:chat', gameId, msg),
      report: (gameId, reportedId, reason, note) => ipcRenderer.invoke('cloud:live:report', gameId, reportedId, reason, note),
      rematch: (gameId) => ipcRenderer.invoke('cloud:live:rematch', gameId),
      declineRematch: (gameId) => ipcRenderer.invoke('cloud:live:declineRematch', gameId),
      challenge: (friendId, tc, color) => ipcRenderer.invoke('cloud:live:challenge', friendId, tc, color),
      acceptChallenge: (gameId) => ipcRenderer.invoke('cloud:live:acceptChallenge', gameId),
      declineChallenge: (gameId) => ipcRenderer.invoke('cloud:live:declineChallenge', gameId),
      ping: (gameId) => ipcRenderer.invoke('cloud:live:ping', gameId),
      incoming: () => ipcRenderer.invoke('cloud:live:incoming'),
      friends: () => ipcRenderer.invoke('cloud:live:friends'),
      friendRequest: (name) => ipcRenderer.invoke('cloud:live:friendRequest', name),
      friendRespond: (userId, accept) => ipcRenderer.invoke('cloud:live:friendRespond', userId, accept),
      friendRemove: (userId) => ipcRenderer.invoke('cloud:live:friendRemove', userId),
      leaderboard: (category, period) => ipcRenderer.invoke('cloud:live:leaderboard', category, period),
      league: () => ipcRenderer.invoke('cloud:live:league'),
      setProfileStyle: (color, flair) => ipcRenderer.invoke('cloud:live:setProfileStyle', color, flair),
      onViewers: (cb) => {
        const h = (_e: unknown, v: { gameId: string; count: number }): void => cb(v)
        ipcRenderer.on('cloud:viewers', h)
        return () => ipcRenderer.removeListener('cloud:viewers', h)
      },
      onGame: (cb) => {
        const h = (_e: Electron.IpcRendererEvent, g: Parameters<typeof cb>[0]): void => cb(g)
        ipcRenderer.on('cloud:game', h)
        return () => ipcRenderer.removeListener('cloud:game', h)
      }
    }
  }
}

contextBridge.exposeInMainWorld('hamle', api)
