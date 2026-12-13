import { useState } from 'react'
import type { OnlineProfile, RatingCategory } from '@shared/cloud'
import { AVATAR_COLOR_IDS, AVATAR_COLORS, FLAIRS, isFlair } from '@shared/profileStyle'
import { UserAvatar } from '@/components/BotAvatar'
import { Modal } from '@/components/Modal'
import { RatingChart } from '@/features/insights/RatingChart'
import { useT, type TKey } from '@/i18n'
import { api } from '@/lib/api'
import { toast } from '@/store/toast'
import { CATEGORIES } from './parts'

/** Unvan rozeti (yalnızca hazır listeden; bilinmeyen değer gösterilmez) */
export function FlairBadge({ flair }: { flair: string | null | undefined }): React.JSX.Element | null {
  const t = useT()
  if (!isFlair(flair)) return null
  return (
    <span className="flair-badge" data-testid="flair-badge" data-flair={flair}>
      {t(`flair.${flair}` as TKey)}
    </span>
  )
}

/** Profilde puan geçmişi grafiği: kategori sekmeleri, en çok oyun oynanan tür seçili açılır */
export function OnlineRatingHistory({ profile }: { profile: OnlineProfile }): React.JSX.Element | null {
  const t = useT()
  const h = profile.history
  const firstWithData = h ? ([...CATEGORIES].sort((a, b) => (h[b]?.length ?? 0) - (h[a]?.length ?? 0))[0] as RatingCategory) : 'blitz'
  const [cat, setCat] = useState<RatingCategory>(firstWithData)
  if (!h) return null
  const pts = h[cat] ?? []
  return (
    <section className="card" data-testid="player-history">
      <div className="row gap" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <h2>{t('ret.history.title')}</h2>
        <div className="segmented" role="tablist">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              aria-pressed={c === cat}
              className={c === cat ? 'active' : ''}
              onClick={() => setCat(c)}
              data-testid={`player-history-${c}`}
            >
              {t(`online.cat.${c}` as TKey)}
            </button>
          ))}
        </div>
      </div>
      {pts.length >= 2 ? <RatingChart points={pts} /> : <p className="muted" data-testid="player-history-empty">{t('ret.history.empty')}</p>}
    </section>
  )
}

/** Kendi profilim: avatar rengi ve unvan seçimi (hazır seçenekler) */
export function ProfileStyleDialog({
  profile,
  onClose,
  onSaved
}: {
  profile: OnlineProfile
  onClose: () => void
  onSaved: (color: string | null, flair: string | null) => void
}): React.JSX.Element {
  const t = useT()
  const [color, setColor] = useState<string | null>(profile.avatarColor ?? null)
  const [flair, setFlair] = useState<string | null>(profile.flair ?? null)
  const [busy, setBusy] = useState(false)
  const save = async (): Promise<void> => {
    setBusy(true)
    const r = await api().cloud.live.setProfileStyle(color, flair)
    setBusy(false)
    if (!r.ok) return toast(t(`online.err.${r.error}` as TKey), 'error')
    toast(t('ret.style.saved'), 'success')
    onSaved(color, flair)
    onClose()
  }
  return (
    <Modal title={t('ret.style.title')} onClose={onClose}>
      <div className="style-preview">
        <UserAvatar name={profile.username} color={color} size={56} />
        <div>
          <strong>{profile.username}</strong>
          <div>
            <FlairBadge flair={flair} />
          </div>
        </div>
      </div>
      <h3 className="small muted">{t('ret.style.color')}</h3>
      <div className="color-grid" data-testid="style-colors">
        <button className={`color-dot none ${color === null ? 'selected' : ''}`} onClick={() => setColor(null)} aria-label={t('ret.style.default')} />
        {AVATAR_COLOR_IDS.map((c) => (
          <button
            key={c}
            className={`color-dot ${color === c ? 'selected' : ''}`}
            style={{ background: AVATAR_COLORS[c] }}
            onClick={() => setColor(c)}
            aria-label={c}
            data-testid={`style-color-${c}`}
          />
        ))}
      </div>
      <h3 className="small muted">{t('ret.style.flair')}</h3>
      <div className="flair-grid" data-testid="style-flairs">
        <button className={`chip ${flair === null ? 'selected' : ''}`} onClick={() => setFlair(null)}>
          {t('ret.style.noFlair')}
        </button>
        {FLAIRS.map((f) => (
          <button key={f} className={`chip ${flair === f ? 'selected' : ''}`} onClick={() => setFlair(f)} data-testid={`style-flair-${f}`}>
            {t(`flair.${f}` as TKey)}
          </button>
        ))}
      </div>
      <div className="form-actions">
        <button className="btn" onClick={onClose}>
          {t('common.cancel')}
        </button>
        <button className="btn primary" disabled={busy} onClick={() => void save()} data-testid="style-save">
          {t('ret.style.save')}
        </button>
      </div>
    </Modal>
  )
}
