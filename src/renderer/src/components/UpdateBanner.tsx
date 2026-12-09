import { useEffect, useState } from 'react'
import type { UpdateStatus } from '@shared/api'
import { useT } from '@/i18n'

/** Yeni sürüm bildirimi: haber verir, indirme ve kurulum yalnızca kullanıcının onayıyla. */
export function UpdateBanner(): React.JSX.Element | null {
  const t = useT()
  const [status, setStatus] = useState<UpdateStatus>({ phase: 'idle' })
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    const api = window.hamle.update
    let alive = true
    void api.status().then((s) => alive && setStatus(s))
    const off = api.onStatus((s) => {
      setStatus(s)
      if (s.phase !== 'ready') setHidden(false)
    })
    return () => {
      alive = false
      off()
    }
  }, [])

  if (status.phase === 'idle' || hidden) return null
  const api = window.hamle.update

  return (
    <div className="update-banner" role="status" data-testid="update-banner" data-phase={status.phase}>
      {status.phase === 'available' && (
        <>
          <strong>{t('update.availableTitle', { version: status.version })}</strong>
          <p>{t('update.availableBody')}</p>
          <div className="row gap end">
            <button className="btn ghost small" onClick={() => void api.dismiss()} data-testid="update-later">
              {t('update.later')}
            </button>
            <button className="btn primary small" onClick={() => void api.download()} data-testid="update-download">
              {t('update.download')}
            </button>
          </div>
        </>
      )}
      {status.phase === 'downloading' && (
        <>
          <strong>{t('update.downloading', { percent: status.percent })}</strong>
          <div className="update-progress">
            <div style={{ width: `${status.percent}%` }} />
          </div>
        </>
      )}
      {status.phase === 'ready' && (
        <>
          <strong>{t('update.readyTitle')}</strong>
          <p>{t('update.readyBody', { version: status.version })}</p>
          <div className="row gap end">
            <button className="btn ghost small" onClick={() => setHidden(true)} data-testid="update-on-quit">
              {t('update.onQuit')}
            </button>
            <button className="btn primary small" onClick={() => void api.install()} data-testid="update-install">
              {t('update.restart')}
            </button>
          </div>
        </>
      )}
      {status.phase === 'error' && (
        <>
          <p>{t('update.error')}</p>
          <div className="row gap end">
            <button className="btn ghost small" onClick={() => void api.dismiss()}>
              {t('common.close')}
            </button>
            <button className="btn primary small" onClick={() => void api.download()}>
              {t('update.retry')}
            </button>
          </div>
        </>
      )}
    </div>
  )
}
