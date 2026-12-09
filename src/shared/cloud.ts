/**
 * Çevrimiçi hesap (Supabase) sözleşmesi. Supabase istemcisi yalnızca ana süreçte çalışır;
 * arayüz bu tiplerle `api().cloud` üzerinden konuşur. Oturum, açık yerel profile bağlıdır
 * (her profilin kendi çevrimiçi hesabı olabilir; misafirde çevrimiçi hesap yoktur).
 * Ayrıntı: docs/ONLINE.md
 */
import type { GameAction, GameRow } from './liveGame'

export const USERNAME_RE = /^[A-Za-z0-9_]{3,20}$/
export const CLOUD_PASSWORD_MIN = 8
/** Supabase e-posta kodu uzunluğu panelden 6–10 hane ayarlanabilir (yeni projelerde 8 olabilir). */
export const OTP_RE = /^\d{6,10}$/

export interface CloudUser {
  id: string
  email: string
  username: string
}

export type CloudStatus =
  /** Bu profil için çevrimiçi hesap açık */
  | { state: 'signedIn'; user: CloudUser }
  | { state: 'signedOut' }
  /** Misafir oturumu ya da profil seçilmedi */
  | { state: 'noProfile' }
  /** Çevrimdışı mod (HAMLE_FORCE_OFFLINE) ya da yapılandırma yok */
  | { state: 'disabled' }

export type CloudError =
  | 'network'
  | 'server'
  | 'emailSend'
  | 'invalidEmail'
  | 'username'
  | 'usernameTaken'
  | 'emailTaken'
  | 'weakPassword'
  | 'invalidCredentials'
  | 'emailNotConfirmed'
  | 'codeInvalid'
  | 'rateLimit'
  | 'noProfile'
  | 'disabled'
  | 'notSignedIn'
  // canlı oyun
  | 'badCode'
  | 'ownGame'
  | 'notFound'
  | 'stale'
  | 'illegal'
  | 'notYourTurn'
  | 'notActive'
  | 'gameError'
  | 'unknown'

export type CloudResult<T = void> = { ok: true; value: T } | { ok: false; error: CloudError }

export interface LivePlayer {
  id: string
  username: string
}

/** Uygulamanın gördüğü canlı oyun: `games` satırı + oyuncu adları + sunucu saatine göre düzeltme. */
export interface LiveGame extends GameRow {
  invite_code: string | null
  category: 'blitz' | 'rapid' | 'classical'
  white: LivePlayer | null
  black: LivePlayer | null
  /** yerel saat − sunucu saati (ms, yaklaşık); saat gösteriminde kullanılır */
  clockSkewMs: number
}

export type LiveColorChoice = 'w' | 'b' | 'random'

export interface LiveApi {
  /** Davet oluşturur: arkadaşına verilecek 6 karakterlik kod */
  create(tc: string, color: LiveColorChoice): Promise<CloudResult<{ gameId: string; code: string }>>
  join(code: string): Promise<CloudResult<{ gameId: string }>>
  cancel(gameId: string): Promise<CloudResult>
  act(gameId: string, action: GameAction): Promise<CloudResult<LiveGame>>
  get(gameId: string): Promise<CloudResult<LiveGame>>
  /** Bekleyen ve süren oyunlarım (yeniden bağlanmak için) */
  mine(): Promise<CloudResult<LiveGame[]>>
  /** Oyunun canlı güncellemelerini dinlemeye başla / bırak (`onGame` olayı gelir) */
  watch(gameId: string): Promise<void>
  unwatch(gameId: string): Promise<void>
  /** Ana süreçten gelen güncellemeler; dönen fonksiyon aboneliği kaldırır */
  onGame(cb: (game: LiveGame) => void): () => void
}

export interface CloudApi {
  status(): Promise<CloudStatus>
  /** Kullanıcı adı biçimce geçerli ve boş mu? (ağ hatasında error: 'network') */
  usernameAvailable(username: string): Promise<CloudResult<boolean>>
  /**
   * Kayıt. E-posta doğrulaması açıksa 6 haneli kod gider (`verified: false`, sonra `verifySignup`);
   * Supabase'de doğrulama kapalıysa hesap hemen açılır (`verified: true`, oturum açık).
   */
  signUp(email: string, password: string, username: string, lang?: string): Promise<CloudResult<{ verified: boolean }>>
  verifySignup(email: string, code: string): Promise<CloudResult<CloudUser>>
  resendSignup(email: string): Promise<CloudResult>
  signIn(email: string, password: string, lang?: string): Promise<CloudResult<CloudUser>>
  signOut(): Promise<void>
  /** Şifre sıfırlama kodu gönderir (e-posta kayıtlı olmasa da başarılı döner) */
  requestPasswordReset(email: string): Promise<CloudResult>
  /** Kodla giriş yapar ve şifreyi değiştirir */
  resetPassword(email: string, code: string, newPassword: string): Promise<CloudResult<CloudUser>>
  live: LiveApi
}

export const isValidEmail = (v: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && v.length <= 254
