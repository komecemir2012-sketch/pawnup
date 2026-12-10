import { describe, expect, it } from 'vitest'
import {
  appendChat,
  CHAT_AFTER_END_MS,
  CHAT_MAX,
  CHAT_MIN_GAP_MS,
  chatOpen,
  checkFeedback,
  cleanChat,
  QUICK_CHAT,
  QUICK_CHAT_AFTER,
  QUICK_CHAT_DURING
} from '../src/shared/community'
import { createCloudBackup, packBackup, sendFeedback, unpackBackup } from '../src/main/cloud/cloudBackup'
import { mapFunctionError } from '../src/main/cloud/live'
import { tr } from '../src/renderer/src/i18n/tr'

const T0 = 1_800_000_000_000
const game = (over: Record<string, unknown> = {}) => ({
  white_id: 'w1',
  black_id: 'b1',
  status: 'active',
  ended_at: null as string | null,
  chat: [] as unknown[],
  ...over
})

describe('hazır sohbet kuralları', () => {
  it('oyuncu tanınan mesajı ekler; renk sunucuda belirlenir', () => {
    const r = appendChat(game(), 'b1', 'gl', T0)
    expect(r).toEqual({ ok: true, chat: [{ by: 'b', m: 'gl', at: T0 }] })
  })
  it('izleyici, serbest yazı ve bilinmeyen kimlik reddedilir', () => {
    expect(appendChat(game(), 'x', 'gl', T0)).toEqual({ ok: false, error: 'notPlayer' })
    expect(appendChat(game(), 'w1', 'kötü söz', T0)).toEqual({ ok: false, error: 'badMessage' })
    expect(appendChat(game(), 'w1', { m: 'gl' }, T0)).toEqual({ ok: false, error: 'badMessage' })
  })
  it('aynı oyuncu art arda hızlı yazamaz, rakip yazabilir', () => {
    const g = game({ chat: [{ by: 'w', m: 'hello', at: T0 }] })
    expect(appendChat(g, 'w1', 'gl', T0 + CHAT_MIN_GAP_MS - 1)).toEqual({ ok: false, error: 'tooFast' })
    expect(appendChat(g, 'w1', 'gl', T0 + CHAT_MIN_GAP_MS).ok).toBe(true)
    expect(appendChat(g, 'b1', 'hello', T0 + 1).ok).toBe(true)
  })
  it('oyun başına üst sınır', () => {
    const chat = Array.from({ length: CHAT_MAX }, (_, i) => ({ by: i % 2 ? 'b' : 'w', m: 'hello', at: T0 + i * 10_000 }))
    expect(appendChat(game({ chat }), 'w1', 'gg', T0 + 10_000_000)).toEqual({ ok: false, error: 'chatFull' })
  })
  it('bekleyen oyunda kapalı; bitince birkaç dakika açık', () => {
    expect(chatOpen(game({ status: 'waiting', black_id: null }), T0)).toBe(false)
    const ended = new Date(T0).toISOString()
    expect(chatOpen(game({ status: 'finished', ended_at: ended }), T0 + CHAT_AFTER_END_MS - 1)).toBe(true)
    expect(chatOpen(game({ status: 'finished', ended_at: ended }), T0 + CHAT_AFTER_END_MS)).toBe(false)
    expect(appendChat(game({ status: 'finished', ended_at: ended }), 'w1', 'gg', T0 + CHAT_AFTER_END_MS)).toEqual({ ok: false, error: 'chatClosed' })
  })
  it('sunucudan gelen bozuk kayıtlar atılır', () => {
    expect(cleanChat([{ by: 'w', m: 'gg', at: 1 }, { by: 'x', m: 'gg', at: 1 }, { by: 'b', m: '<script>', at: 1 }, null, 'a'])).toEqual([{ by: 'w', m: 'gg', at: 1 }])
    expect(cleanChat(null)).toEqual([])
  })
  it('her hazır mesajın Türkçe metni var; düğme listeleri bilinen kimliklerden', () => {
    for (const m of QUICK_CHAT) expect(tr[`chat.msg.${m}` as keyof typeof tr]).toBeTruthy()
    for (const m of [...QUICK_CHAT_DURING, ...QUICK_CHAT_AFTER]) expect(QUICK_CHAT).toContain(m)
  })
  it('sunucu hata kodları arayüz hatalarına eşlenir', () => {
    expect(mapFunctionError('tooFast')).toBe('chatTooFast')
    expect(mapFunctionError('chatClosed')).toBe('chatClosed')
    expect(mapFunctionError('chatFull')).toBe('chatClosed')
  })
})

describe('geri bildirim denetimi', () => {
  it('kısa, uzun, bozuk e-posta ve bilinmeyen tür', () => {
    expect(checkFeedback({ kind: 'bug', message: 'kısa' })).toBe('tooShort')
    expect(checkFeedback({ kind: 'bug', message: 'a'.repeat(2001) })).toBe('tooLong')
    expect(checkFeedback({ kind: 'idea', message: 'Bulmacalara süre ekleyin lütfen', contact: 'olmaz' })).toBe('contact')
    expect(checkFeedback({ kind: 'x' as never, message: 'Bulmacalara süre ekleyin lütfen' })).toBe('kind')
    expect(checkFeedback({ kind: 'idea', message: '  Bulmacalara süre ekleyin  ', contact: 'a@b.co' })).toBeNull()
  })
  it('geçersiz form sunucuya hiç gitmez; geçerli olan ek bilgiyle gider', async () => {
    const inserted: unknown[] = []
    const client = { from: () => ({ insert: async (row: unknown) => (inserted.push(row), { error: null }) }) } as never
    const meta = { appVersion: '1.3.0', platform: 'web' as const, lang: 'tr' }
    expect(await sendFeedback(client, { kind: 'bug', message: 'kısa' }, meta)).toEqual({ ok: false, error: 'unknown' })
    expect(inserted).toHaveLength(0)
    expect(await sendFeedback(client, { kind: 'bug', message: '  Tahta dönmüyor siyahla  ', contact: '' }, meta)).toEqual({ ok: true, value: undefined })
    expect(inserted[0]).toEqual({ kind: 'bug', message: 'Tahta dönmüyor siyahla', contact: null, app_version: '1.3.0', platform: 'web', lang: 'tr' })
  })
  it('saatlik sınır hatası', async () => {
    const client = { from: () => ({ insert: async () => ({ error: { message: 'rate_limit', code: 'P0001' } }) }) } as never
    const r = await sendFeedback(client, { kind: 'idea', message: 'Bir fikir daha var' }, { appVersion: '1', platform: 'desktop', lang: 'tr' })
    expect(r).toEqual({ ok: false, error: 'rateLimit' })
  })
})

describe('bulut yedeği', () => {
  it('gzip + base64 gidiş dönüş (Türkçe karakterler dahil)', async () => {
    const json = JSON.stringify({ a: 'şğüİı♘', n: Array.from({ length: 5000 }, (_, i) => i) })
    const packed = await packBackup(json)
    expect(packed.length).toBeLessThan(json.length)
    expect(await unpackBackup(packed)).toBe(json)
  })

  /** Supabase istemcisi taklidi: tek tablo, tek satır */
  function fakeClient(user: { id: string; is_anonymous?: boolean } | null) {
    let row: Record<string, unknown> | null = null
    const builder = () => {
      const q: Record<string, unknown> = {}
      Object.assign(q, {
        select: () => q,
        eq: () => q,
        maybeSingle: async () => ({ data: row, error: null }),
        single: async () => ({ data: row, error: null }),
        upsert: (r: Record<string, unknown>) => {
          row = { ...r, updated_at: '2026-12-10T10:00:00Z' }
          return q
        },
        delete: () => {
          row = null
          return { eq: async () => ({ error: null }) }
        }
      })
      return q
    }
    return {
      client: { auth: { getSession: async () => ({ data: { session: user ? { user } : null } }) }, from: builder } as never,
      row: () => row
    }
  }
  const file = {
    format: 'hamle-backup' as const,
    version: 1,
    schema: 1,
    createdAt: '2026-12-10T10:00:00Z',
    appVersion: '1.3.0',
    tables: { games: [{ id: 1, pgn: '1. e4 e5' }] }
  }
  const counts = { games: 1, puzzleAttempts: 0, cards: 0, repertoires: 0, myPuzzles: 0, progress: 0, settings: 0 }

  it('yükle → özet → geri yükle; geri yüklemede veri doğrulanıp uygulanır', async () => {
    const f = fakeClient({ id: 'u1' })
    let restored: unknown = null
    const svc = createCloudBackup(f.client, {
      dump: () => file,
      counts: () => counts,
      restore: async (x) => ((restored = x), counts),
      appVersion: '1.3.0',
      platform: 'desktop'
    })
    expect(await svc.info()).toEqual({ ok: true, value: null })
    const up = await svc.upload()
    expect(up.ok && up.value).toMatchObject({ bytes: JSON.stringify(file).length, platform: 'desktop', counts })
    expect(f.row()?.user_id).toBe('u1')
    expect(await svc.restore()).toEqual({ ok: true, value: { games: 1 } })
    expect(restored).toMatchObject({ format: 'hamle-backup', tables: { games: [{ id: 1, pgn: '1. e4 e5' }] } })
    expect(await svc.remove()).toEqual({ ok: true, value: undefined })
    expect(await svc.restore()).toEqual({ ok: false, error: 'notFound' })
  })

  it('daha yeni sürümün yedeği yerel veriye dokunmaz', async () => {
    const f = fakeClient({ id: 'u1' })
    let touched = false
    const svc = createCloudBackup(f.client, {
      dump: () => ({ ...file, schema: 999 }),
      counts: () => counts,
      restore: async () => ((touched = true), counts),
      appVersion: '9.0.0',
      platform: 'web'
    })
    await svc.upload()
    expect(await svc.restore()).toEqual({ ok: false, error: 'backupFormat' })
    expect(touched).toBe(false)
  })

  it('oturum yoksa ya da misafirse kapalı', async () => {
    const deps = { dump: () => file, counts: () => counts, restore: async () => counts, appVersion: '1', platform: 'web' as const }
    expect(await createCloudBackup(fakeClient(null).client, deps).upload()).toEqual({ ok: false, error: 'notSignedIn' })
    expect(await createCloudBackup(fakeClient({ id: 'g', is_anonymous: true }).client, deps).info()).toEqual({ ok: false, error: 'guestNoBackup' })
  })
})
