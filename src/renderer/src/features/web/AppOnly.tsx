import { Icon } from '@/components/Icon'
import { useT } from '@/i18n'
import { STORE_URL } from '@shared/appMeta'
import { IS_PHONE } from '@/lib/platform'

/** Microsoft Store sayfasını yeni sekmede açan düğme (web sürümü) */
export function StoreButton({ className = 'btn primary' }: { className?: string }): React.JSX.Element | null {
  const t = useT()
  // telefonda Windows uygulaması kurulamaz: düğme yok (telefon uygulaması gelince mağaza bağlantısı)
  if (IS_PHONE) return null
  return (
    <a className={className} href={STORE_URL} target="_blank" rel="noopener noreferrer" data-testid="store-link">
      <Icon name="download" size={18} />
      <span>{t('web.getApp')}</span>
    </a>
  )
}

/** Web sürümünde kilitli bir bölüme gelindiğinde: neler uygulamada, indirme düğmesi */
export function AppOnly(): React.JSX.Element {
  const t = useT()
  return (
    <div className="page narrow app-only" data-testid="app-only">
      <div className="card app-only-card">
        <div className="app-only-icon">
          <Icon name="lock" size={28} />
        </div>
        <h1>{t('web.lockedTitle')}</h1>
        <p className="muted">{t(IS_PHONE ? 'web.lockedBodyPhone' : 'web.lockedBody')}</p>
        <ul className="app-only-list">
          {(['web.f.puzzles', 'web.f.lessons', 'web.f.openings', 'web.f.review', 'web.f.stats'] as const).map((k) => (
            <li key={k}>
              <Icon name="check" size={18} />
              <span>{t(k)}</span>
            </li>
          ))}
        </ul>
        <StoreButton className="btn primary big" />
        <p className="muted small">{t(IS_PHONE ? 'web.phoneAppSoon' : 'web.phoneSoon')}</p>
      </div>
    </div>
  )
}
