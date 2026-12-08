import { ipcMain } from 'electron'
import type { RepertoireInput } from '../shared/api'
import type { Quality } from '../shared/srs'
import { isOpenDeck, type ExtraStore } from './extraStore'
import type { StatsStore } from './statsStore'

export { createExtraStore } from './extraStore'

const MAX_PGN = 2_000_000
const isNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)
const isStr = (v: unknown, max: number): v is string => typeof v === 'string' && v.length > 0 && v.length <= max
const isKey = (v: unknown): v is string => typeof v === 'string' && /^[\w.:-]{1,120}$/.test(v)

/** Aşama 4-6 IPC uçları. Tüm girdiler doğrulanır. */
export function registerExtraIpc(store: ExtraStore, stats: StatsStore): void {
  ipcMain.handle('stats:raw', () => stats.raw())
  ipcMain.handle('repertoires:list', () => store.repList())
  ipcMain.handle('repertoires:get', (_e, id: unknown) => (isNum(id) ? store.repGet(id) : null))
  ipcMain.handle('repertoires:create', (_e, input: RepertoireInput) => {
    if (!input || !isStr(input.name, 120) || (input.color !== 'w' && input.color !== 'b')) throw new Error('Geçersiz repertuvar')
    if (typeof input.pgn !== 'string' || input.pgn.length > MAX_PGN) throw new Error('Geçersiz repertuvar')
    return store.repCreate({ name: input.name, color: input.color, pgn: input.pgn, packId: isStr(input.packId, 60) ? input.packId : null })
  })
  ipcMain.handle('repertoires:update', (_e, id: unknown, patch: { name?: unknown; pgn?: unknown }) => {
    if (!isNum(id) || !patch) throw new Error('Geçersiz repertuvar')
    const out: { name?: string; pgn?: string } = {}
    if (isStr(patch.name, 120)) out.name = patch.name
    if (typeof patch.pgn === 'string' && patch.pgn.length <= MAX_PGN) out.pgn = patch.pgn
    store.repUpdate(id, out)
  })
  ipcMain.handle('repertoires:remove', (_e, id: unknown) => {
    if (isNum(id)) store.repDelete(id)
  })

  ipcMain.handle('srs:cards', (_e, deck: unknown) => (isOpenDeck(deck) ? store.srsCards(deck) : []))
  ipcMain.handle('srs:review', (_e, deck: unknown, ref: unknown, quality: unknown) => {
    if (!isOpenDeck(deck) || !isStr(ref, 600) || !isNum(quality)) throw new Error('Geçersiz kart')
    const q = Math.max(0, Math.min(5, Math.round(quality))) as Quality
    return store.srsReview(deck, ref, q)
  })
  ipcMain.handle('srs:counts', (_e, deck: unknown) => (isOpenDeck(deck) ? store.srsCounts(deck) : { due: 0, total: 0, learned: 0 }))
  ipcMain.handle('srs:remove', (_e, deck: unknown, ref: unknown) => {
    if (isOpenDeck(deck) && isStr(ref, 600)) store.srsRemove(deck, ref)
  })

  ipcMain.handle('store:get', (_e, key: unknown) => (isKey(key) ? store.kvGet(key) : null))
  ipcMain.handle('store:set', (_e, key: unknown, value: unknown) => {
    if (!isKey(key)) throw new Error('Geçersiz anahtar')
    if (JSON.stringify(value ?? null).length > 500_000) throw new Error('Değer çok büyük')
    store.kvSet(key, value)
  })
  ipcMain.handle('store:all', (_e, prefix: unknown) => (isKey(prefix) ? store.kvAll(prefix) : {}))

  ipcMain.handle('activity:add', (_e, kind: unknown, ref: unknown, value: unknown) => {
    if (!isStr(kind, 40)) throw new Error('Geçersiz etkinlik')
    store.activityAdd(kind, typeof ref === 'string' ? ref.slice(0, 120) : '', isNum(value) ? value : 1)
  })
  ipcMain.handle('activity:since', (_e, ts: unknown) => store.activitySince(isNum(ts) ? ts : 0))
}
