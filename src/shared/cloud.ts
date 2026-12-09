/**
 * Çevrimiçi hesap (Supabase) sözleşmesi. Supabase istemcisi yalnızca ana süreçte çalışır;
 * arayüz bu tiplerle `api().cloud` üzerinden konuşur. Oturum, açık yerel profile bağlıdır
 * (her profilin kendi çevrimiçi hesabı olabilir; misafirde çevrimiçi hesap yoktur).
 * Ayrıntı: docs/ONLINE.md
 */

export const USERNAME_RE = /^[A-Za-z0-9_]{3,20}$/
export const CLOUD_PASSWORD_MIN = 8
export const OTP_RE = /^\d{6}$/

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
  | 'unknown'

export type CloudResult<T = void> = { ok: true; value: T } | { ok: false; error: CloudError }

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
}

export const isValidEmail = (v: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && v.length <= 254
