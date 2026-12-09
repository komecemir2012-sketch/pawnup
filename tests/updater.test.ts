import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import type { UpdateStatus } from '../src/shared/api'
import { createUpdateController, type UpdaterLike } from '../src/main/updaterCore'

/** electron-updater yerine sahte güncelleyici */
function fakeUpdater(opts: { checkFails?: boolean; downloadFails?: boolean } = {}) {
  const ee = new EventEmitter()
  ee.on('error', () => {}) // yakalanmamış 'error' olayı fırlatmasın
  const calls = { check: 0, download: 0, install: [] as unknown[][] }
  const updater = {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    on: (ev: string, fn: (...a: any[]) => void) => ee.on(ev, fn),
    checkForUpdates: async () => {
      calls.check++
      if (opts.checkFails) {
        ee.emit('error', new Error('net::ERR_INTERNET_DISCONNECTED'))
        throw new Error('net::ERR_INTERNET_DISCONNECTED')
      }
      return null
    },
    downloadUpdate: async () => {
      calls.download++
      if (opts.downloadFails) {
        ee.emit('error', new Error('indirme kesildi'))
        throw new Error('indirme kesildi')
      }
      return []
    },
    quitAndInstall: (...a: unknown[]) => {
      calls.install.push(a)
    }
  } as unknown as UpdaterLike
  return { updater, ee, calls }
}

function setup(opts: { online?: boolean; checkFails?: boolean; downloadFails?: boolean } = {}) {
  const f = fakeUpdater(opts)
  const seen: UpdateStatus[] = []
  const c = createUpdateController({
    updater: f.updater,
    isOnline: () => opts.online ?? true,
    notify: (s) => seen.push(s)
  })
  return { ...f, c, seen }
}

describe('otomatik güncelleme', () => {
  it('internet yokken hiç denetlemez', async () => {
    const { c, calls, seen } = setup({ online: false })
    await c.check()
    expect(calls.check).toBe(0)
    expect(seen).toEqual([])
    expect(c.status()).toEqual({ phase: 'idle' })
  })

  it('isOnline hata fırlatırsa çevrimdışı sayar', async () => {
    const f = fakeUpdater()
    const c = createUpdateController({
      updater: f.updater,
      isOnline: () => {
        throw new Error('x')
      },
      notify: () => {}
    })
    await expect(c.check()).resolves.toBeUndefined()
    expect(f.calls.check).toBe(0)
  })

  it('denetim hatasını sessizce yutar (bildirim yok)', async () => {
    const log = vi.fn()
    const f = fakeUpdater({ checkFails: true })
    const seen: UpdateStatus[] = []
    const c = createUpdateController({ updater: f.updater, isOnline: () => true, notify: (s) => seen.push(s), log })
    await expect(c.check()).resolves.toBeUndefined()
    expect(seen).toEqual([])
    expect(c.status().phase).toBe('idle')
    expect(log).toHaveBeenCalled()
  })

  it('yeni sürümü haber verir ama onaysız indirmez', async () => {
    const { c, ee, calls, seen } = setup()
    await c.check()
    ee.emit('update-available', { version: '1.3.0' })
    expect(c.status()).toEqual({ phase: 'available', version: '1.3.0' })
    expect(seen.at(-1)).toEqual({ phase: 'available', version: '1.3.0' })
    expect(calls.download).toBe(0)
  })

  it('onayla indirir, ilerlemeyi bildirir, hazır olunca onayla kurar', async () => {
    const { c, ee, calls } = setup()
    ee.emit('update-available', { version: '1.3.0' })
    c.install() // hazır değilken kurulum yok
    expect(calls.install).toEqual([])
    await c.download()
    expect(calls.download).toBe(1)
    expect(c.status()).toEqual({ phase: 'downloading', version: '1.3.0', percent: 0 })
    ee.emit('download-progress', { percent: 42.4 })
    expect(c.status()).toEqual({ phase: 'downloading', version: '1.3.0', percent: 42 })
    ee.emit('update-downloaded', { version: '1.3.0' })
    expect(c.status()).toEqual({ phase: 'ready', version: '1.3.0' })
    // hazırken yeni denetim durumu bozmaz
    await c.check()
    ee.emit('update-available', { version: '1.3.0' })
    expect(c.status().phase).toBe('ready')
    c.install()
    expect(calls.install).toEqual([[true, true]])
  })

  it('"Sonra" denen sürüm bu oturumda tekrar sorulmaz, daha yenisi sorulur', () => {
    const { c, ee } = setup()
    ee.emit('update-available', { version: '1.3.0' })
    c.dismiss()
    expect(c.status().phase).toBe('idle')
    ee.emit('update-available', { version: '1.3.0' })
    expect(c.status().phase).toBe('idle')
    ee.emit('update-available', { version: '1.4.0' })
    expect(c.status()).toEqual({ phase: 'available', version: '1.4.0' })
  })

  it('kullanıcının başlattığı indirme başarısız olursa hata gösterir, yeniden denenebilir', async () => {
    const { c, ee, calls } = setup({ downloadFails: true })
    ee.emit('update-available', { version: '1.3.0' })
    await c.download()
    expect(c.status()).toEqual({ phase: 'error', version: '1.3.0' })
    await c.download()
    expect(calls.download).toBe(2)
  })

  it('arka plandaki hata olayı (indirme yokken) durumu değiştirmez', () => {
    const { c, ee, seen } = setup()
    ee.emit('update-available', { version: '1.3.0' })
    ee.emit('error', new Error('ağ'))
    expect(c.status().phase).toBe('available')
    expect(seen).toHaveLength(1)
  })
})
