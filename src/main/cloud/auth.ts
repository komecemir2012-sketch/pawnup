import {
  CLOUD_PASSWORD_MIN,
  isValidEmail,
  OTP_RE,
  USERNAME_RE,
  type CloudError,
  type CloudResult,
  type CloudStatus,
  type CloudUser
} from '../../shared/cloud'
import { START_LEVELS, type StartLevel } from '../../../supabase/functions/_shared/glicko1'

/** Supabase istemcisinin kullandığımız dar parçası (testte sahtesi verilir). */
interface AuthErrorLike {
  name?: string
  code?: string
  status?: number
  message?: string
}
interface UserLike {
  id: string
  email?: string | null
  is_anonymous?: boolean
  identities?: unknown[] | null
  user_metadata?: Record<string, unknown> | null
}
type Res<T> = Promise<{ data: T; error: AuthErrorLike | null }>

export interface AuthClientLike {
  auth: {
    getSession(): Res<{ session: { user: UserLike } | null }>
    signUp(c: { email: string; password: string; options?: { data?: Record<string, unknown> } }): Res<{ user: UserLike | null; session?: unknown | null }>
    verifyOtp(c: { email: string; token: string; type: 'signup' | 'recovery' }): Res<{ user: UserLike | null }>
    resend(c: { type: 'signup'; email: string }): Res<unknown>
    signInAnonymously?(c?: { options?: { data?: Record<string, unknown> } }): Res<{ user: UserLike | null }>
    signInWithPassword(c: { email: string; password: string }): Res<{ user: UserLike | null }>
    signOut(o?: { scope?: 'local' | 'global' | 'others' }): Promise<{ error: AuthErrorLike | null }>
    resetPasswordForEmail(email: string): Res<unknown>
    updateUser(a: { password?: string; data?: Record<string, unknown> }): Res<{ user: UserLike | null }>
  }
  rpc(fn: 'username_available', args: { name: string }): PromiseLike<{ data: unknown; error: { message?: string; code?: string } | null }>
}

/** Kayıtta seçilen başlangıç seviyesi (sunucu tetikleyicisi puana çevirir); bilinmeyen → beginner (800) */
export function startLevel(v: unknown): StartLevel {
  return START_LEVELS.some((l) => l.id === v) ? (v as StartLevel) : 'beginner'
}

/** Misafir kullanıcı adının ön eki (USERNAME_RE'ye uyar) */
export const GUEST_PREFIX = { tr: 'Misafir', en: 'Guest', de: 'Gast' } as const

/** E-posta şablonlarının dili (Supabase şablonu `.Data.lang`); bilinmeyen → İngilizce. */
export function emailLang(lang: unknown): 'tr' | 'en' | 'de' {
  return lang === 'tr' || lang === 'de' ? lang : 'en'
}

/** Supabase hata kodunu arayüzün bildiği hataya çevirir. */
export function mapAuthError(e: AuthErrorLike | null | undefined): CloudError {
  if (!e) return 'unknown'
  if (process.env.NODE_ENV !== 'test') console.warn('[cloud] auth hatası:', e.name, e.status, e.code, e.message)
  const msg = e.message ?? ''
  // Kayıt tetikleyicisi profil açamadı (500): kullanıcı adı aynı anda alınmış ya da geçersiz
  if (/database error saving new user/i.test(msg)) return 'usernameTaken'
  // Sunucu e-postayı gönderemedi (SMTP ayarı/alan adı doğrulaması); ağ sorunu değil
  if (/error sending .*email/i.test(msg)) return 'emailSend'
  // 5xx (supabase-js 502/503/504'ü AuthRetryableFetchError olarak verir): sunucu tarafı
  if (typeof e.status === 'number' && e.status >= 500) return 'server'
  if (e.name === 'AuthRetryableFetchError' || e.status === 0 || /fetch failed|network/i.test(msg)) return 'network'
  switch (e.code) {
    case 'invalid_credentials':
      return 'invalidCredentials'
    case 'email_not_confirmed':
      return 'emailNotConfirmed'
    case 'weak_password':
      return 'weakPassword'
    case 'otp_expired':
    case 'otp_disabled':
      return 'codeInvalid'
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return 'rateLimit'
    case 'email_address_invalid':
    case 'validation_failed':
      return 'invalidEmail'
    case 'anonymous_provider_disabled':
      return 'guestDisabled'
    case 'unexpected_failure':
      // Kayıt tetikleyicisi profil açamadı: kullanıcı adı aynı anda alınmış ya da geçersiz
      return /database error saving new user/i.test(e.message ?? '') ? 'usernameTaken' : 'unknown'
  }
  if (/database error saving new user/i.test(e.message ?? '')) return 'usernameTaken'
  if (e.status === 429) return 'rateLimit'
  return 'unknown'
}

export function toCloudUser(u: UserLike): CloudUser {
  const name = u.user_metadata?.username
  return { id: u.id, email: u.email ?? '', username: typeof name === 'string' ? name : '', ...(u.is_anonymous ? { guest: true } : {}) }
}

const fail = <T>(error: CloudError): CloudResult<T> => ({ ok: false, error })
const okv = <T>(value: T): CloudResult<T> => ({ ok: true, value })
const cleanEmail = (v: unknown): string | null => {
  if (typeof v !== 'string') return null
  const s = v.trim().toLowerCase()
  return isValidEmail(s) ? s : null
}
const str = (v: unknown): string => (typeof v === 'string' ? v : '')

/** CloudApi'nin bir Supabase istemcisi üzerindeki uygulaması. Girdiler IPC'den geldiği için yeniden denetlenir. */
export function createCloudAuth(client: AuthClientLike) {
  const guard = async <T>(fn: () => Promise<CloudResult<T>>): Promise<CloudResult<T>> => {
    try {
      return await fn()
    } catch (e) {
      console.warn('[cloud] auth istisnası:', (e as Error)?.name, (e as Error)?.message)
      return fail(mapAuthError(e as AuthErrorLike))
    }
  }

  return {
    async status(): Promise<CloudStatus> {
      try {
        const { data } = await client.auth.getSession()
        return data.session ? { state: 'signedIn', user: toCloudUser(data.session.user) } : { state: 'signedOut' }
      } catch {
        return { state: 'signedOut' }
      }
    },

    usernameAvailable: (username: unknown) =>
      guard(async () => {
        const name = str(username)
        if (!USERNAME_RE.test(name)) return okv(false)
        const { data, error } = await client.rpc('username_available', { name })
        if (error) return fail<boolean>(mapAuthError(error))
        return okv(data === true)
      }),

    signUp: (email: unknown, password: unknown, username: unknown, lang?: unknown, level?: unknown) =>
      guard(async () => {
        const mail = cleanEmail(email)
        if (!mail) return fail<{ verified: boolean }>('invalidEmail')
        const name = str(username)
        if (!USERNAME_RE.test(name)) return fail<{ verified: boolean }>('username')
        const pass = str(password)
        if (pass.length < CLOUD_PASSWORD_MIN || pass.length > 72) return fail<{ verified: boolean }>('weakPassword')
        // Kullanıcı adı alınmışsa kayda hiç girişme (doğrulama ekranına geçilmez, e-posta gitmez)
        const avail = await client.rpc('username_available', { name })
        if (!avail.error && avail.data === false) return fail<{ verified: boolean }>('usernameTaken')
        const { data, error } = await client.auth.signUp({ email: mail, password: pass, options: { data: { username: name, lang: emailLang(lang), level: startLevel(level) } } })
        if (error) return fail<{ verified: boolean }>(mapAuthError(error))
        // E-posta zaten kayıtlıysa Supabase sahte bir kullanıcı döner (kimlik listesi boş): yeni kod gitmez.
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) return fail<{ verified: boolean }>('emailTaken')
        // Doğrulama kapalıysa Supabase oturumu hemen döner
        return okv({ verified: !!data.session })
      }),

    verifySignup: (email: unknown, code: unknown) =>
      guard(async () => {
        const mail = cleanEmail(email)
        const token = str(code).trim()
        if (!mail) return fail<CloudUser>('invalidEmail')
        if (!OTP_RE.test(token)) return fail<CloudUser>('codeInvalid')
        const { data, error } = await client.auth.verifyOtp({ email: mail, token, type: 'signup' })
        if (error || !data.user) return fail<CloudUser>(error ? mapAuthError(error) : 'codeInvalid')
        return okv(toCloudUser(data.user))
      }),

    resendSignup: (email: unknown) =>
      guard(async () => {
        const mail = cleanEmail(email)
        if (!mail) return fail<void>('invalidEmail')
        const { error } = await client.auth.resend({ type: 'signup', email: mail })
        return error ? fail<void>(mapAuthError(error)) : okv(undefined)
      }),

    /**
     * Misafir girişi (Supabase anonim hesap). Kullanıcı adı rastgele "Misafir_12345" biçiminde;
     * aynı anda alınmışsa (tetikleyici profil açamaz) yeni bir numarayla birkaç kez denenir.
     */
    signInGuest: (lang?: unknown, random: () => number = Math.random) =>
      guard(async () => {
        if (!client.auth.signInAnonymously) return fail<CloudUser>('guestDisabled')
        const l = emailLang(lang)
        let last: CloudError = 'unknown'
        for (let i = 0; i < 4; i++) {
          const username = `${GUEST_PREFIX[l]}_${String(Math.floor(random() * 100000)).padStart(5, '0')}`
          const { data, error } = await client.auth.signInAnonymously({ options: { data: { username, lang: l } } })
          if (!error && data.user) return okv(toCloudUser(data.user))
          last = error ? mapAuthError(error) : 'unknown'
          if (last !== 'usernameTaken') break
        }
        return fail<CloudUser>(last)
      }),

    signIn: (email: unknown, password: unknown, lang?: unknown) =>
      guard(async () => {
        const mail = cleanEmail(email)
        if (!mail) return fail<CloudUser>('invalidEmail')
        const { data, error } = await client.auth.signInWithPassword({ email: mail, password: str(password) })
        if (error || !data.user) return fail<CloudUser>(error ? mapAuthError(error) : 'unknown')
        // E-posta dili (şifre sıfırlama şablonu .Data.lang okur) uygulama diliyle eşitlenir; başarısızlık girişi bozmaz.
        if (lang !== undefined && data.user.user_metadata?.lang !== emailLang(lang)) {
          try {
            await client.auth.updateUser({ data: { lang: emailLang(lang) } })
          } catch {
            /* önemsiz */
          }
        }
        return okv(toCloudUser(data.user))
      }),

    async signOut(): Promise<void> {
      try {
        await client.auth.signOut({ scope: 'local' })
      } catch {
        /* yerel oturum yine de silinir */
      }
    },

    requestPasswordReset: (email: unknown) =>
      guard(async () => {
        const mail = cleanEmail(email)
        if (!mail) return fail<void>('invalidEmail')
        const { error } = await client.auth.resetPasswordForEmail(mail)
        return error ? fail<void>(mapAuthError(error)) : okv(undefined)
      }),

    resetPassword: (email: unknown, code: unknown, newPassword: unknown) =>
      guard(async () => {
        const mail = cleanEmail(email)
        const token = str(code).trim()
        const pass = str(newPassword)
        if (!mail) return fail<CloudUser>('invalidEmail')
        if (!OTP_RE.test(token)) return fail<CloudUser>('codeInvalid')
        if (pass.length < CLOUD_PASSWORD_MIN || pass.length > 72) return fail<CloudUser>('weakPassword')
        const v = await client.auth.verifyOtp({ email: mail, token, type: 'recovery' })
        if (v.error || !v.data.user) return fail<CloudUser>(v.error ? mapAuthError(v.error) : 'codeInvalid')
        const u = await client.auth.updateUser({ password: pass })
        if (u.error || !u.data.user) return fail<CloudUser>(u.error ? mapAuthError(u.error) : 'unknown')
        return okv(toCloudUser(u.data.user))
      })
  }
}
export type CloudAuth = ReturnType<typeof createCloudAuth>
