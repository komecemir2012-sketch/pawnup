import { Link } from 'react-router-dom'
import { Icon, type IconName } from '@/components/Icon'
import { useT, type TKey } from '@/i18n'

/** Henüz geliştirilmemiş bölümler için dürüst bir "yakında" ekranı. */
export function ComingSoon({
  section,
  description,
  phase,
  icon
}: {
  section: TKey
  description: TKey
  phase: number
  icon: IconName
}): React.JSX.Element {
  const t = useT()
  return (
    <div className="page narrow">
      <div className="card coming" data-testid="coming-soon">
        <div className="coming-icon">
          <Icon name={icon} size={40} />
        </div>
        <span className="badge">{t('coming.phase', { n: phase })}</span>
        <h1>{t('coming.title', { section: t(section) })}</h1>
        <p className="lead">{t(description)}</p>
        <p className="muted">{t('coming.body', { n: phase })}</p>
        <Link to="/play" className="btn primary">
          <Icon name="play" size={18} /> {t('nav.play')}
        </Link>
      </div>
    </div>
  )
}
