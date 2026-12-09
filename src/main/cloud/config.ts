/**
 * PawnUp'ın Supabase projesi. Publishable (anon) anahtar herkese açıktır: uygulamaya gömülür,
 * yetkiyi veritabanındaki RLS kuralları belirler. Gizli `service_role` / secret anahtar asla buraya konmaz.
 * Testler ve yerel Supabase (supabase start) için ortam değişkeniyle değiştirilebilir.
 */
export const SUPABASE_URL = process.env.PAWNUP_SUPABASE_URL || 'https://rcdlcuzkqwauixuyugff.supabase.co'
export const SUPABASE_PUBLISHABLE_KEY =
  process.env.PAWNUP_SUPABASE_KEY || 'sb_publishable_3XFRPPJ4Omq8af4s4Si_Fg_sTtl2dsP'

/** Bu adres dışına (http/ws) hiçbir çevrimiçi istek gitmez. */
export function isCloudUrl(url: string, base: string = SUPABASE_URL): boolean {
  try {
    const u = new URL(url)
    const b = new URL(base)
    const sameHost = u.hostname === b.hostname && u.port === b.port
    const okProto = b.protocol === 'https:' ? u.protocol === 'https:' || u.protocol === 'wss:' : u.protocol === 'http:' || u.protocol === 'ws:'
    return sameHost && okProto
  } catch {
    return false
  }
}
