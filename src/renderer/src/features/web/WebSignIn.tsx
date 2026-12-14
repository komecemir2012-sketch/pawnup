import { useCallback, useEffect, useState } from 'react'
import { useCloudUser } from '@/store/cloudUser'
import type { CloudStatus } from '@shared/cloud'
import { LogoMark } from '@/components/Logo'
import { Icon } from '@/components/Icon'
import { useLang, useT, type TKey } from '@/i18n'
import { api } from '@/lib/api'
import { useSettings } from '@/store/settings'
import { AUTH_VIEW_KEY, AuthForms } from '@/features/online/OnlineScreen'
import { StoreButton } from './AppOnly'
import { IS_PHONE } from '@/lib/platform'

/** Web sürümünün tarayıcıdaki oturum değişikliği olayı (`src/web/cloud.ts` yayınlar) */
export const CLOUD_CHANGED = 'pawnup:cloud-changed'

/**
 * Yayındaki web sürümünde uygulamanın önündeki kapı (Emir, 2026-12-09): yerel profil yok;
 * PawnUp hesabıyla giriş/kayıt ya da altta "Misafir olarak oyna" (Supabase anonim hesap, çevrimiçi de oynar).
 */
export function WebAuthGate({ children }: { children: React.ReactNode }): React.JSX.Element {
  const t = useT()
  const hash = useHash()
  const [status, setStatus] = useState<CloudStatus | null>(null)
  const check = useCallback(async () => {
    const st = await api().cloud.status()
    useCloudUser.getState().setGuest(st.state === 'signedIn' && st.user.guest === true, st.state === 'signedIn' ? st.user.username : null)
    setStatus(st)
  }, [])
  useEffect(() => {
    void check()
    const on = (): void => void check()
    window.addEventListener(CLOUD_CHANGED, on)
    return () => window.removeEventListener(CLOUD_CHANGED, on)
  }, [check])

  if (!status) {
    return (
      <div className="splash">
        <LogoMark size={72} />
      </div>
    )
  }
  // Supabase'e ulaşılamıyorsa (disabled) bile botla oynamak açık kalsın
  if (status.state === 'signedOut') {
    // Paylaşılan oyun bağlantısı (pawnup.net/play/#/online/game/<id>): giriş yapmadan izlenir
    if (SHARED_GAME.test(hash)) {
      return (
        <>
          <div className="shared-banner" data-testid="shared-banner">
            <span>{t('share.viewBanner')}</span>
            <button className="btn primary small" onClick={() => (location.hash = '#/online')} data-testid="shared-play">
              {t('share.playToo')}
            </button>
          </div>
          {children}
        </>
      )
    }
    return <WebSignIn onDone={check} />
  }
  return <>{children}</>
}

/** Giriş yapmadan açılabilen adres: tek bir oyunun izleme sayfası */
const SHARED_GAME = /^#\/online\/game\/[^/?]+/

function useHash(): string {
  const [hash, setHash] = useState(() => location.hash)
  useEffect(() => {
    const on = (): void => setHash(location.hash)
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return hash
}

const LANGS = ['tr', 'en', 'de'] as const

function WebSignIn({ onDone }: { onDone: () => Promise<void> }): React.JSX.Element {
  const t = useT()
  const lang = useLang()
  const [initial] = useState<'signIn' | 'signUp'>(() => {
    const v = sessionStorage.getItem(AUTH_VIEW_KEY)
    sessionStorage.removeItem(AUTH_VIEW_KEY)
    return v === 'signUp' ? 'signUp' : 'signIn'
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const guest = async (): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      const r = await api().cloud.signInGuest!(lang)
      if (!r.ok) setError(t(`online.err.${r.error}` as TKey))
      else await onDone()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="web-signin" data-testid="web-signin">
      <header className="web-signin-top">
        <a className="web-signin-brand" href="/">
          <LogoMark size={36} />
          <strong>PawnUp</strong>
        </a>
        <div className="segmented small" role="group" aria-label={t('settings.language' as TKey)}>
          {LANGS.map((l) => (
            <button key={l} className={lang === l ? 'active' : ''} aria-pressed={lang === l} onClick={() => useSettings.getState().set('language', l)} data-testid={`signin-lang-${l}`}>
              {l.toUpperCase()}
            </button>
          ))}
        </div>
      </header>
      <main className="web-signin-main">
        <h1>{t('online.welcomeTitle')}</h1>
        <p className="muted">{t('online.welcomeBody')}</p>
        <AuthForms onDone={onDone} initial={initial} />
        <div className="web-signin-or">
          <span>{t('online.or')}</span>
        </div>
        <section className="card web-signin-guest">
          <button className="btn big" disabled={busy} onClick={() => void guest()} data-testid="signin-guest">
            <Icon name="play" size={18} />
            <span>{t('online.playAsGuest')}</span>
          </button>
          <p className="muted small">{t('online.guestHint')}</p>
          {error && (
            <p className="form-error" role="alert" data-testid="signin-guest-error">
              {error}
            </p>
          )}
        </section>
        {!IS_PHONE && (
          <div className="web-signin-store">
            <StoreButton className="btn ghost" />
          </div>
        )}
      </main>
    </div>
  )
}
