import type { SupabaseClient } from '@supabase/supabase-js'
import type { BackupCounts } from '../../shared/api'
import type { CloudBackupInfo, CloudResult } from '../../shared/cloud'
import { checkFeedback, type FeedbackInput } from '../../shared/community'
import { BackupFormatError, parseBackup, type BackupFile } from '../backupStore'

/**
 * İsteğe bağlı bulut yedeği (Emir, 2026-12-10): hesaplı kullanıcı ilerlemesini (oyunlar, bulmaca denemeleri,
 * tekrar kartları, repertuvar, ayarlar…) Supabase'e yedekler ve başka bir cihazda (masaüstü ↔ web) geri yükler.
 * Biçim yerel yedek dosyasıyla aynı (`backupStore.ts`), gzip + base64 olarak `cloud_backups` tablosunda; hesap başına tek
 * yedek, son yazan kazanır. Misafir (anonim) hesaplar kullanamaz (RLS de engeller).
 * Electron'a bağlı değildir: masaüstünde ana süreç, web'de tarayıcı aynı kodu kullanır.
 */
export const CLOUD_BACKUP_MAX_CHARS = 12_000_000

export interface CloudBackupDeps {
  dump(): BackupFile
  /** yedeği uygular; önce yerel güvenlik kopyası almak çağıranın işi */
  restore(file: BackupFile): Promise<BackupCounts>
  counts(): BackupCounts
  appVersion: string
  platform: 'desktop' | 'store' | 'web'
}

const COLS = 'updated_at, bytes, app_version, platform, counts'

// ---- gzip + base64 (Node 18+ ve tarayıcılarda aynı API) ----------------------------

async function streamBytes(input: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Response(new Blob([input as BlobPart]).stream().pipeThrough(stream))
  return new Uint8Array(await out.arrayBuffer())
}
function toBase64(bytes: Uint8Array): string {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}
function fromBase64(text: string): Uint8Array {
  const s = atob(text)
  const out = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i)
  return out
}
export async function packBackup(json: string): Promise<string> {
  return toBase64(await streamBytes(new TextEncoder().encode(json), new CompressionStream('gzip')))
}
export async function unpackBackup(data: string): Promise<string> {
  return new TextDecoder().decode(await streamBytes(fromBase64(data), new DecompressionStream('gzip')))
}

type Row = { updated_at: string; bytes: number; app_version: string | null; platform: CloudBackupInfo['platform']; counts: BackupCounts | null }
const toInfo = (r: Row): CloudBackupInfo => ({
  updatedAt: r.updated_at,
  bytes: r.bytes,
  appVersion: r.app_version,
  platform: r.platform,
  counts: r.counts
})
const netErr = (e: { message?: string } | null): CloudResult<never> => ({
  ok: false,
  error: e && /fetch|network/i.test(e.message ?? '') ? 'network' : 'server'
})

export function createCloudBackup(client: SupabaseClient, deps: CloudBackupDeps) {
  /** Oturumdaki kullanıcı: yoksa ya da misafirse yedek yok */
  async function me(): Promise<CloudResult<string>> {
    try {
      const { data } = await client.auth.getSession()
      const u = data.session?.user
      if (!u) return { ok: false, error: 'notSignedIn' }
      if (u.is_anonymous) return { ok: false, error: 'guestNoBackup' }
      return { ok: true, value: u.id }
    } catch {
      return { ok: false, error: 'network' }
    }
  }

  return {
    async info(): Promise<CloudResult<CloudBackupInfo | null>> {
      const u = await me()
      if (!u.ok) return u
      try {
        const { data, error } = await client.from('cloud_backups').select(COLS).eq('user_id', u.value).maybeSingle()
        if (error) return netErr(error)
        return { ok: true, value: data ? toInfo(data as Row) : null }
      } catch (e) {
        return netErr(e as Error)
      }
    },

    async upload(): Promise<CloudResult<CloudBackupInfo>> {
      const u = await me()
      if (!u.ok) return u
      try {
        const file = deps.dump()
        const json = JSON.stringify(file)
        const data = await packBackup(json)
        if (data.length > CLOUD_BACKUP_MAX_CHARS) return { ok: false, error: 'tooLarge' }
        const { data: row, error } = await client
          .from('cloud_backups')
          .upsert(
            {
              user_id: u.value,
              data,
              bytes: json.length,
              schema_version: file.schema,
              app_version: deps.appVersion.slice(0, 40),
              platform: deps.platform,
              counts: deps.counts()
            },
            { onConflict: 'user_id' }
          )
          .select(COLS)
          .single()
        if (error) return netErr(error)
        return { ok: true, value: toInfo(row as Row) }
      } catch (e) {
        return netErr(e as Error)
      }
    },

    async restore(): Promise<CloudResult<{ games: number }>> {
      const u = await me()
      if (!u.ok) return u
      let text: string
      try {
        const { data, error } = await client.from('cloud_backups').select('data').eq('user_id', u.value).maybeSingle()
        if (error) return netErr(error)
        if (!data) return { ok: false, error: 'notFound' }
        text = await unpackBackup((data as { data: string }).data)
      } catch (e) {
        return netErr(e as Error)
      }
      try {
        const file = parseBackup(text) // önce doğrula: bozuk ya da daha yeni sürümün yedeği mevcut veriye dokunmaz
        const counts = await deps.restore(file)
        return { ok: true, value: { games: counts.games } }
      } catch (e) {
        return { ok: false, error: e instanceof BackupFormatError ? 'backupFormat' : 'unknown' }
      }
    },

    async remove(): Promise<CloudResult> {
      const u = await me()
      if (!u.ok) return u
      try {
        const { error } = await client.from('cloud_backups').delete().eq('user_id', u.value)
        return error ? netErr(error) : { ok: true, value: undefined }
      } catch (e) {
        return netErr(e as Error)
      }
    }
  }
}
export type CloudBackupService = ReturnType<typeof createCloudBackup>

/** Uygulama içi geri bildirim: oturum varsa kullanıcıya bağlanır (sunucu `auth.uid()` ile), yoksa hesapsız gider. */
export async function sendFeedback(
  client: SupabaseClient,
  input: FeedbackInput,
  meta: { appVersion: string; platform: 'desktop' | 'store' | 'web'; lang: string }
): Promise<CloudResult> {
  if (!input || typeof input !== 'object' || typeof input.message !== 'string' || checkFeedback(input)) return { ok: false, error: 'unknown' }
  try {
    const { error } = await client.from('feedback').insert({
      kind: input.kind,
      message: input.message.trim(),
      contact: input.contact?.trim() || null,
      app_version: meta.appVersion.slice(0, 40),
      platform: meta.platform,
      lang: meta.lang.slice(0, 5)
    })
    if (!error) return { ok: true, value: undefined }
    if (/rate_limit/.test(error.message)) return { ok: false, error: 'rateLimit' }
    return netErr(error)
  } catch (e) {
    return netErr(e as Error)
  }
}
