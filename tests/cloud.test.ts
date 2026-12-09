import { mkdtempSync, readFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { createCloudAuth, emailLang, mapAuthError, type AuthClientLike } from '../src/main/cloud/auth'
import { isCloudUrl } from '../src/main/cloud/config'
import { createEncryptedFileStorage, type Cipher } from '../src/main/cloud/storage'

const user = { id: 'u1', email: 'emir@ornek.com', identities: [{}], user_metadata: { username: 'emir_k' } }
const ok = <T>(data: T) => Promise.resolve({ data, error: null })
const err = (code: string, extra: Record<string, unknown> = {}) => Promise.resolve({ data: { user: null }, error: { name: 'AuthApiError', code, status: 400, ...extra } })

function fakeClient(over: Partial<AuthClientLike['auth']> = {}, rpc?: AuthClientLike['rpc']): AuthClientLike {
  return {
    auth: {
      getSession: () => ok({ session: null }),
      signUp: () => ok({ user }),
      verifyOtp: () => ok({ user }),
      resend: () => ok({}),
      signInWithPassword: () => ok({ user }),
      signOut: () => Promise.resolve({ error: null }),
      resetPasswordForEmail: () => ok({}),
      updateUser: () => ok({ user }),
      ...over
    },
    rpc: rpc ?? (() => Promise.resolve({ data: true, error: null }))
  }
}

describe('çevrimiçi adres kuralı', () => {
  const base = 'https://abc.supabase.co'
  it('yalnızca proje adresine https/wss izin verir', () => {
    expect(isCloudUrl('https://abc.supabase.co/auth/v1/token', base)).toBe(true)
    expect(isCloudUrl('wss://abc.supabase.co/realtime/v1/websocket', base)).toBe(true)
    expect(isCloudUrl('http://abc.supabase.co/auth/v1', base)).toBe(false)
    expect(isCloudUrl('https://abc.supabase.co.kotu.com/', base)).toBe(false)
    expect(isCloudUrl('https://xyz.supabase.co/', base)).toBe(false)
    expect(isCloudUrl('bozuk adres', base)).toBe(false)
  })
  it('yerel Supabase (http) için http/ws', () => {
    expect(isCloudUrl('http://127.0.0.1:54321/auth/v1', 'http://127.0.0.1:54321')).toBe(true)
    expect(isCloudUrl('ws://127.0.0.1:54321/realtime', 'http://127.0.0.1:54321')).toBe(true)
    expect(isCloudUrl('http://127.0.0.1:5432/', 'http://127.0.0.1:54321')).toBe(false)
  })
})

describe('Supabase hatalarının eşlenmesi', () => {
  it('bilinen kodlar', () => {
    expect(mapAuthError({ code: 'invalid_credentials' })).toBe('invalidCredentials')
    expect(mapAuthError({ code: 'otp_expired' })).toBe('codeInvalid')
    expect(mapAuthError({ code: 'over_email_send_rate_limit' })).toBe('rateLimit')
    expect(mapAuthError({ code: 'weak_password' })).toBe('weakPassword')
    expect(mapAuthError({ code: 'email_not_confirmed' })).toBe('emailNotConfirmed')
  })
  it('sunucu ve e-posta gönderim hataları ağ hatası sayılmaz', () => {
    expect(mapAuthError({ name: 'AuthApiError', status: 500, code: 'unexpected_failure', message: 'Error sending confirmation email' })).toBe('emailSend')
    expect(mapAuthError({ name: 'AuthRetryableFetchError', status: 504, message: '{}' })).toBe('server')
    expect(mapAuthError({ name: 'AuthApiError', status: 500, message: 'x' })).toBe('server')
    expect(mapAuthError({ name: 'AuthRetryableFetchError', status: 0, message: 'fetch failed' })).toBe('network')
  })
  it('ağ hatası ve kayıt tetikleyicisi', () => {
    expect(mapAuthError({ name: 'AuthRetryableFetchError', status: 0 })).toBe('network')
    expect(mapAuthError(new TypeError('fetch failed') as never)).toBe('network')
    expect(mapAuthError({ code: 'unexpected_failure', message: 'Database error saving new user' })).toBe('usernameTaken')
    expect(mapAuthError({ status: 429 })).toBe('rateLimit')
    expect(mapAuthError({ code: 'baska_bir_sey' })).toBe('unknown')
  })
})

describe('createCloudAuth', () => {
  it('kayıt: girdiyi denetler, e-postayı sadeleştirir, kullanıcı adını metadata ile yollar', async () => {
    const signUp = vi.fn(() => ok({ user }))
    const a = createCloudAuth(fakeClient({ signUp }))
    expect(await a.signUp('kotu', 'uzunsifre1', 'emir_k')).toEqual({ ok: false, error: 'invalidEmail' })
    expect(await a.signUp('a@b.co', 'uzunsifre1', 'em')).toEqual({ ok: false, error: 'username' })
    expect(await a.signUp('a@b.co', 'kisa', 'emir_k')).toEqual({ ok: false, error: 'weakPassword' })
    expect(signUp).not.toHaveBeenCalled()
    expect(await a.signUp('  Emir@Ornek.com ', 'uzunsifre1', 'emir_k')).toEqual({ ok: true, value: { verified: false } })
    expect(signUp).toHaveBeenCalledWith({ email: 'emir@ornek.com', password: 'uzunsifre1', options: { data: { username: 'emir_k', lang: 'en', level: 'beginner' } } })
  })

  it('e-posta dili: kayıtta metadata, girişte farklıysa güncellenir', async () => {
    expect([emailLang('tr'), emailLang('de'), emailLang('en'), emailLang('fr'), emailLang(undefined)]).toEqual(['tr', 'de', 'en', 'en', 'en'])
    const signUp = vi.fn(() => ok({ user }))
    const updateUser = vi.fn(() => ok({ user }))
    const a = createCloudAuth(fakeClient({ signUp, updateUser }))
    await a.signUp('a@b.co', 'uzunsifre1', 'emir_k', 'tr', 'advanced')
    expect(signUp).toHaveBeenCalledWith({ email: 'a@b.co', password: 'uzunsifre1', options: { data: { username: 'emir_k', lang: 'tr', level: 'advanced' } } })
    expect((await a.signIn('a@b.co', 'uzunsifre1', 'de')).ok).toBe(true)
    expect(updateUser).toHaveBeenCalledWith({ data: { lang: 'de' } })
    updateUser.mockClear()
    const same = createCloudAuth(fakeClient({ signInWithPassword: () => ok({ user: { ...user, user_metadata: { lang: 'tr' } } }), updateUser }))
    await same.signIn('a@b.co', 'uzunsifre1', 'tr')
    expect(updateUser).not.toHaveBeenCalled()
    const failing = createCloudAuth(fakeClient({ updateUser: () => Promise.reject(new Error('x')) }))
    expect((await failing.signIn('a@b.co', 'uzunsifre1', 'tr')).ok).toBe(true)
  })
  it('kayıt: kullanıcı adı alınmışsa Supabase kaydı hiç çağrılmaz', async () => {
    const signUp = vi.fn(() => ok({ user }))
    const a = createCloudAuth(fakeClient({ signUp }, () => Promise.resolve({ data: false, error: null })))
    expect(await a.signUp('a@b.co', 'uzunsifre1', 'emir_k')).toEqual({ ok: false, error: 'usernameTaken' })
    expect(signUp).not.toHaveBeenCalled()
    expect(mapAuthError({ name: 'AuthApiError', status: 500, code: 'unexpected_failure', message: 'Database error saving new user' })).toBe('usernameTaken')
  })
  it('doğrulama kapalıysa kayıt hemen oturum açar', async () => {
    const a = createCloudAuth(fakeClient({ signUp: () => ok({ user, session: { access_token: 'x' } }) }))
    expect(await a.signUp('emir@ornek.com', 'uzunsifre1', 'emir_k')).toEqual({ ok: true, value: { verified: true } })
  })

  it('kayıtlı e-posta (boş kimlik listesi) emailTaken döner', async () => {
    const a = createCloudAuth(fakeClient({ signUp: () => ok({ user: { ...user, identities: [] } }) }))
    expect(await a.signUp('emir@ornek.com', 'uzunsifre1', 'emir_k')).toEqual({ ok: false, error: 'emailTaken' })
  })

  it('kod doğrulama: 6 hane şartı, başarıda kullanıcı', async () => {
    const verifyOtp = vi.fn(() => ok({ user }))
    const a = createCloudAuth(fakeClient({ verifyOtp }))
    expect(await a.verifySignup('emir@ornek.com', '12345')).toEqual({ ok: false, error: 'codeInvalid' })
    expect(verifyOtp).not.toHaveBeenCalled()
    expect(await a.verifySignup('emir@ornek.com', ' 123456 ')).toEqual({ ok: true, value: { id: 'u1', email: 'emir@ornek.com', username: 'emir_k' } })
    expect(verifyOtp).toHaveBeenCalledWith({ email: 'emir@ornek.com', token: '123456', type: 'signup' })
  })

  it('yanlış kod ve yanlış şifre hataları', async () => {
    const a = createCloudAuth(fakeClient({ verifyOtp: () => err('otp_expired'), signInWithPassword: () => err('invalid_credentials') }))
    expect(await a.verifySignup('emir@ornek.com', '000000')).toEqual({ ok: false, error: 'codeInvalid' })
    expect(await a.signIn('emir@ornek.com', 'x')).toEqual({ ok: false, error: 'invalidCredentials' })
  })

  it('misafir girişi: anonim hesap, dile göre ad, ad çakışırsa yeniden dener', async () => {
    const guestUser = (name: string) => ({ id: 'g1', email: null, is_anonymous: true, identities: [], user_metadata: { username: name } })
    let calls = 0
    const signInAnonymously = vi.fn(async (c?: { options?: { data?: Record<string, unknown> } }) => {
      calls++
      if (calls === 1) return { data: { user: null }, error: { name: 'AuthApiError', status: 500, message: 'Database error saving new user' } }
      return { data: { user: guestUser(String(c?.options?.data?.username)) }, error: null }
    })
    const a = createCloudAuth(fakeClient({ signInAnonymously }))
    const rnd = [0.12345, 0.5]
    const r = await a.signInGuest('tr', () => rnd.shift() ?? 0)
    expect(r).toEqual({ ok: true, value: { id: 'g1', email: '', username: 'Misafir_50000', guest: true } })
    expect(signInAnonymously).toHaveBeenNthCalledWith(1, { options: { data: { username: 'Misafir_12345', lang: 'tr' } } })
    expect(signInAnonymously).toHaveBeenCalledTimes(2)
  })

  it('misafir girişi panelde kapalıysa guestDisabled', async () => {
    const a = createCloudAuth(fakeClient({ signInAnonymously: () => err('anonymous_provider_disabled', { status: 422 }) }))
    expect(await a.signInGuest('de')).toEqual({ ok: false, error: 'guestDisabled' })
    expect(await createCloudAuth(fakeClient()).signInGuest('en')).toEqual({ ok: false, error: 'guestDisabled' })
  })

  it('istemci istisna fırlatırsa ağ hatası', async () => {
    const a = createCloudAuth(fakeClient({ signInWithPassword: () => Promise.reject(new TypeError('fetch failed')) }))
    expect(await a.signIn('emir@ornek.com', 'x')).toEqual({ ok: false, error: 'network' })
  })

  it('durum: oturum varsa signedIn', async () => {
    expect(await createCloudAuth(fakeClient()).status()).toEqual({ state: 'signedOut' })
    const a = createCloudAuth(fakeClient({ getSession: () => ok({ session: { user } }) }))
    expect(await a.status()).toEqual({ state: 'signedIn', user: { id: 'u1', email: 'emir@ornek.com', username: 'emir_k' } })
  })

  it('kullanıcı adı sorgusu: geçersiz adda sunucuya gitmez', async () => {
    const rpc = vi.fn(() => Promise.resolve({ data: false, error: null }))
    const a = createCloudAuth(fakeClient({}, rpc))
    expect(await a.usernameAvailable('a b')).toEqual({ ok: true, value: false })
    expect(rpc).not.toHaveBeenCalled()
    expect(await a.usernameAvailable('emir_k')).toEqual({ ok: true, value: false })
    expect(rpc).toHaveBeenCalledWith('username_available', { name: 'emir_k' })
  })

  it('şifre sıfırlama: kodla doğrular, sonra şifreyi değiştirir', async () => {
    const calls: string[] = []
    const a = createCloudAuth(
      fakeClient({
        verifyOtp: (c) => {
          calls.push(`verify:${c.type}`)
          return ok({ user })
        },
        updateUser: () => {
          calls.push('update')
          return ok({ user })
        }
      })
    )
    expect(await a.resetPassword('emir@ornek.com', '123456', 'kisa')).toEqual({ ok: false, error: 'weakPassword' })
    expect(calls).toEqual([])
    expect((await a.resetPassword('emir@ornek.com', '123456', 'yenisifre99')).ok).toBe(true)
    expect(calls).toEqual(['verify:recovery', 'update'])
  })
})

describe('şifreli oturum deposu', () => {
  // Sahte şifreleme: tersine çevirip işaretler (düz metin diske yazılmadığını görmek için)
  const cipher: Cipher = {
    available: () => true,
    encrypt: (s) => Buffer.from('ENC:' + [...s].reverse().join('')),
    decrypt: (b) => [...b.toString().slice(4)].reverse().join('')
  }

  it('yazar, yeniden açınca okur, düz metin bırakmaz, boşalınca dosyayı siler', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'pawnup-cloud-')), 'cloud-session.bin')
    const s1 = createEncryptedFileStorage(file, cipher)
    s1.setItem('sb-token', '{"access_token":"gizli"}')
    expect(readFileSync(file, 'utf8')).not.toContain('gizli')
    const s2 = createEncryptedFileStorage(file, cipher)
    expect(s2.getItem('sb-token')).toBe('{"access_token":"gizli"}')
    s2.removeItem('sb-token')
    expect(existsSync(file)).toBe(false)
  })

  it('şifreleme yoksa diske hiç yazmaz', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'pawnup-cloud-')), 'cloud-session.bin')
    const s = createEncryptedFileStorage(file, { ...cipher, available: () => false })
    s.setItem('k', 'v')
    expect(s.getItem('k')).toBe('v')
    expect(existsSync(file)).toBe(false)
  })

  it('bozuk dosyayı yok sayar', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'pawnup-cloud-')), 'cloud-session.bin')
    createEncryptedFileStorage(file, cipher).setItem('k', 'v')
    const s = createEncryptedFileStorage(file, { ...cipher, decrypt: () => 'bozuk{' })
    expect(s.getItem('k')).toBeNull()
  })
})
