import { useEffect, useState } from 'react'
import { toast } from '@/store/toast'
import { useParams } from 'react-router-dom'
import { Icon } from '@/components/Icon'
import { useT } from '@/i18n'
import { IS_PHONE } from '@/lib/platform'
import { StoreButton } from './AppOnly'

/**
 * Web'de "tadımlık" (2026-12-10): pawnup.net/play'de günün bulmacası her gün, oyun incelemesi günde 1 oyun için
 * açık. Ardından uygulamayı indirme çağrısı. Hak tarayıcıda tutulur (localStorage); amaç kandırmaya dayanıklı
 * bir kilit değil, uygulamanın tadını vermek.
 */
export const REVIEW_TASTER_KEY = 'pawnup.taster.review'

export interface ReviewTasterState {
  /** yerel gün, YYYY-MM-DD */
  day: string
  /** o gün incelenen oyunun kimliği (aynı oyun gün içinde yeniden açılabilir) */
  gameId: string
}

export const localDay = (d: Date = new Date()): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Bu oyun bugün incelenebilir mi? Günde bir oyun; aynı oyun gün içinde tekrar açılabilir. */
export function reviewAllowed(state: ReviewTasterState | null, today: string, gameId: string): boolean {
  return !state || state.day !== today || state.gameId === gameId
}

export function readReviewTaster(storage: Pick<Storage, 'getItem'> = localStorage): ReviewTasterState | null {
  try {
    const v = JSON.parse(storage.getItem(REVIEW_TASTER_KEY) ?? 'null') as ReviewTasterState | null
    return v && typeof v.day === 'string' && typeof v.gameId === 'string' ? v : null
  } catch {
    return null
  }
}

/** İndirme çağrısı: masaüstünde Store düğmesi, telefonda "telefon uygulaması yakında" */
export function TasterCta({ compact = false }: { compact?: boolean }): React.JSX.Element {
  const t = useT()
  return (
    <div className={`taster-cta ${compact ? 'compact' : ''}`} data-testid="taster-cta">
      <Icon name="download" size={20} />
      <div className="grow">
        <p>{t('taster.dailyCta')}</p>
        {IS_PHONE ? <p className="muted small">{t('taster.phoneCta')}</p> : <StoreButton className="btn primary small" />}
      </div>
    </div>
  )
}

/**
 * /review/:id sarmalayıcısı (yalnızca kilitli web): bugünkü hakkı varsa ekranı açar ve hakkı bu oyuna yazar,
 * yoksa "bugünkü incelemeni kullandın" + indirme çağrısı.
 */
export function ReviewTaster({ children }: { children: React.ReactNode }): React.JSX.Element {
  const { id = '' } = useParams()
  // oyun değişince (aynı ekranda başka /review/:id) hak yeniden denetlenir
  return (
    <ReviewTasterFor key={id} id={id}>
      {children}
    </ReviewTasterFor>
  )
}

function ReviewTasterFor({ id, children }: { id: string; children: React.ReactNode }): React.JSX.Element {
  const t = useT()
  const [allowed] = useState(() => {
    const today = localDay()
    const ok = reviewAllowed(readReviewTaster(), today, id)
    if (ok) localStorage.setItem(REVIEW_TASTER_KEY, JSON.stringify({ day: today, gameId: id } satisfies ReviewTasterState))
    return ok
  })
  if (!allowed) {
    return (
      <div className="page narrow app-only" data-testid="taster-review-used">
        <div className="card app-only-card">
          <div className="app-only-icon">
            <Icon name="analysis" size={28} />
          </div>
          <h1>{t('taster.reviewUsedTitle')}</h1>
          <p className="muted">{t('taster.reviewUsedBody')}</p>
          <StoreButton className="btn primary big" />
          {IS_PHONE && <p className="muted small">{t('taster.phoneCta')}</p>}
        </div>
      </div>
    )
  }
  return <AllowedReview>{children}</AllowedReview>
}

function AllowedReview({ children }: { children: React.ReactNode }): React.JSX.Element {
  const t = useT()
  useEffect(() => {
    toast(t('taster.freeToday'), 'success', 5000)
  }, [t])
  return <>{children}</>
}
