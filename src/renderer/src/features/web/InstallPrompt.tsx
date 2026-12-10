import { useEffect, useState } from 'react'
import { LogoMark } from '@/components/Logo'
import { useT } from '@/i18n'
import { IS_PHONE, WEB_LOCKED } from '@/lib/platform'

const DISMISS_KEY = 'pawnup.pwa.dismissed'

interface InstallEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/** `src/web/main.ts` tarayıcının erken gelen yükleme olayını buraya koyar */
const holder = window as unknown as { __pawnupInstall?: Event | null }

const standalone = (): boolean =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true)
const isIos = (): boolean => /iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

/**
 * Telefonda "Ana ekrana ekle" kartı (web sürümü, PWA). Android/Chrome: tarayıcının yükleme penceresi açılır.
 * iOS Safari'de bu pencere yok: Paylaş → Ana Ekrana Ekle yolu anlatılır. Zaten uygulama gibi açıldıysa görünmez.
 */
export function InstallPrompt(): React.JSX.Element | null {
  const t = useT()
  const [evt, setEvt] = useState<InstallEvent | null>(() => (holder.__pawnupInstall as InstallEvent | null | undefined) ?? null)
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(DISMISS_KEY) === '1')
  useEffect(() => {
    const on = (): void => setEvt((holder.__pawnupInstall as InstallEvent | null | undefined) ?? null)
    window.addEventListener('pawnup:installable', on)
    return () => window.removeEventListener('pawnup:installable', on)
  }, [])

  if (!WEB_LOCKED || !IS_PHONE || dismissed || standalone()) return null
  const ios = isIos()
  if (!evt && !ios) return null

  const dismiss = (): void => {
    localStorage.setItem(DISMISS_KEY, '1')
    setDismissed(true)
  }
  const install = async (): Promise<void> => {
    if (!evt) return
    await evt.prompt()
    const r = await evt.userChoice.catch(() => ({ outcome: 'dismissed' as const }))
    holder.__pawnupInstall = null
    setEvt(null)
    if (r.outcome === 'accepted') dismiss()
  }

  return (
    <section className="card install-card" data-testid="pwa-install">
      <LogoMark size={44} />
      <div className="grow">
        <h2>{t('pwa.install')}</h2>
        <p className="muted small">{ios ? t('pwa.iosHint') : t('pwa.installHint')}</p>
        <div className="form-actions">
          <button className="btn ghost small" onClick={dismiss} data-testid="pwa-later">
            {t('pwa.later')}
          </button>
          {!ios && (
            <button className="btn primary small" onClick={() => void install()} data-testid="pwa-install-btn">
              {t('pwa.install')}
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
