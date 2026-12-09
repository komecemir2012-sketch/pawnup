/**
 * Hesap / profil katmanının sözleşmesi. Arayüz yalnızca bu tiplere ve `AccountApi`'ye dayanır;
 * bugün tek uygulama yereldir (`src/main/profiles.ts`, IPC üzerinden). İleride çevrimiçi hesap
 * eklenince aynı arayüzü uygulayan ikinci bir sağlayıcı yazılır (bkz. docs/DATA-LAYER.md).
 */

/** Profili kim yönetiyor. Bugün yalnızca 'local'. */
export type AccountKind = 'local' | 'online'

export const AVATAR_PIECES = ['k', 'q', 'r', 'b', 'n', 'p'] as const
export const AVATAR_COLORS = ['violet', 'indigo', 'teal', 'amber', 'rose', 'slate'] as const
export type AvatarPiece = (typeof AVATAR_PIECES)[number]
export type AvatarColor = (typeof AVATAR_COLORS)[number]
/** "<taş>-<renk>", ör. "k-violet" */
export type AvatarId = `${AvatarPiece}-${AvatarColor}`
export const DEFAULT_AVATAR: AvatarId = 'k-violet'

export function isAvatarId(v: unknown): v is AvatarId {
  if (typeof v !== 'string') return false
  const [p, c] = v.split('-')
  return (AVATAR_PIECES as readonly string[]).includes(p) && (AVATAR_COLORS as readonly string[]).includes(c) && v === `${p}-${c}`
}

export const NAME_MAX = 24
export const PASSWORD_MIN = 4
export const PASSWORD_MAX = 128
export const MAX_PROFILES = 20

/** Kullanıcı adını sadeleştirir; geçersizse null. */
export function cleanName(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const s = v.replace(/\s+/g, ' ').trim()
  if (s.length < 1 || s.length > NAME_MAX) return null
  if (/[\u0000-\u001f<>]/.test(s)) return null
  return s
}

export interface ProfileSummary {
  id: string
  kind: AccountKind
  name: string
  avatar: AvatarId
  hasPassword: boolean
  createdAt: number
  lastUsedAt: number
  /** Oyun puanı (liste ekranında göstermek için; okunamazsa null) */
  rating: number | null
}

export interface CurrentProfile {
  id: string
  kind: AccountKind | 'guest'
  name: string
  avatar: AvatarId
  hasPassword: boolean
  guest: boolean
}

export interface ProfileInput {
  name: string
  avatar: AvatarId
  /** Boş/undefined → şifresiz */
  password?: string
}

/** Giriş ekranı açılmadan önce bilinen, profilden bağımsız uygulama tercihleri */
export interface AppPrefs {
  language: string | null
  theme: 'dark' | 'light' | null
}

export type AccountError = 'name' | 'nameTaken' | 'password' | 'wrongPassword' | 'notFound' | 'limit' | 'io'
export type AccountResult<T = void> = { ok: true; value: T } | { ok: false; error: AccountError }

export interface AccountApi {
  list(): Promise<ProfileSummary[]>
  /** Oturum açık profil (yoksa null → giriş ekranı) */
  current(): Promise<CurrentProfile | null>
  create(input: ProfileInput): Promise<AccountResult<ProfileSummary>>
  signIn(id: string, password?: string): Promise<AccountResult>
  /** Geçici profil: veriler bellekte tutulur, uygulama kapanınca silinir */
  continueAsGuest(): Promise<AccountResult>
  /** Misafir verisini kalıcı yeni bir profile taşır ve ona geçer */
  saveGuest(input: ProfileInput): Promise<AccountResult<ProfileSummary>>
  signOut(): Promise<void>
  update(id: string, patch: { name?: string; avatar?: AvatarId }): Promise<AccountResult>
  /** Şifre koy / değiştir / kaldır (newPassword boş → kaldır). Mevcut şifre varsa doğrulanır. */
  setPassword(id: string, currentPassword: string | undefined, newPassword: string | undefined): Promise<AccountResult>
  /** Şifreyi oturum açmadan doğrular (silme gibi işlemlerden önce) */
  verify(id: string, password?: string): Promise<AccountResult>
  /** Profili ve tüm verisini siler. Şifreliyse şifre gerekir. */
  remove(id: string, password?: string): Promise<AccountResult>
  prefs(): Promise<AppPrefs>
  setPrefs(patch: Partial<AppPrefs>): Promise<void>
  /** İşletim sistemi kullanıcı adı (yeni profil için öneri) ve dili */
  systemHints(): Promise<{ userName: string; locale: string }>
}
