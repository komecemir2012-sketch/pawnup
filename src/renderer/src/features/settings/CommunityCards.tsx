import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { CloudBackupInfo, CloudStatus } from '@shared/cloud'
import { checkFeedback, FEEDBACK_KINDS, FEEDBACK_MAX, FEEDBACK_MIN, type FeedbackKind } from '@shared/community'
import { APP_META } from '@shared/appMeta'
import { ConfirmDialog } from '@/components/Modal'
import { LOCALE, useLang, useT, type TKey } from '@/i18n'
import { api } from '@/lib/api'
import { useSettings } from '@/store/settings'
import { toast } from '@/store/toast'

/** Yeniden yüklemeden sonra gösterilecek bildirim (App okur; SettingsScreen.NOTICE_KEY ile aynı) */
const NOTICE_KEY = 'hamle.notice'

const kb = (bytes: number): string => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`)

/**
 * Bulut yedeği (isteğe bağlı): yalnızca PawnUp hesabıyla giriş yapmış kullanıcı. Misafir hesap ve
 * çevrimdışı modda yalnızca açıklama görünür. Son yazan kazanır; geri yüklemeden önce yerel güvenlik kopyası alınır.
 */
export function CloudBackupCard(): React.JSX.Element {
  const t = useT()
  const lang = useLang()
  const auto = useSettings((s) => s.cloudAutoBackup)
  const set = useSettings((s) => s.set)
  const [status, setStatus] = useState<CloudStatus | null>(null)
  const [info, setInfo] = useState<CloudBackupInfo | null | undefined>(undefined)
  const [busy, setBusy] = useState(false)
  const [ask, setAsk] = useState<'restore' | 'remove' | null>(null)

  useEffect(() => {
    let alive = true
    void api()
      .cloud.status()
      .then(async (s) => {
        if (!alive) return
        setStatus(s)
        if (s.state === 'signedIn' && !s.user.guest) {
          const r = await api().cloud.backup.info()
          if (alive) setInfo(r.ok ? r.value : null)
        }
      })
    return () => {
      alive = false
    }
  }, [])

  const err = (e: string): void => toast(t(`online.err.${e}` as TKey), 'error', 6000)

  const upload = async (): Promise<void> => {
    setBusy(true)
    const r = await api().cloud.backup.upload()
    setBusy(false)
    if (r.ok) {
      setInfo(r.value)
      toast(t('cloud.uploaded'), 'success')
    } else err(r.error)
  }
  const restore = async (): Promise<void> => {
    setAsk(null)
    setBusy(true)
    const r = await api().cloud.backup.restore()
    setBusy(false)
    if (r.ok) {
      sessionStorage.setItem(NOTICE_KEY, t('cloud.restored', { games: r.value.games }))
      location.reload()
    } else err(r.error)
  }
  const remove = async (): Promise<void> => {
    setAsk(null)
    setBusy(true)
    const r = await api().cloud.backup.remove()
    setBusy(false)
    if (r.ok) {
      setInfo(null)
      toast(t('cloud.removed'), 'success')
    } else err(r.error)
  }

  const signedIn = status?.state === 'signedIn' && !status.user.guest
  return (
    <section className="card" data-testid="cloud-backup" data-state={status ? (signedIn ? 'ready' : status.state === 'signedIn' ? 'guest' : status.state) : 'loading'}>
      <h2>{t('cloud.title')}</h2>
      <p className="muted small">{t('cloud.intro')}</p>
      {status?.state === 'disabled' && <p className="notice">{t('cloud.disabled')}</p>}
      {status?.state === 'signedIn' && status.user.guest && <p className="notice">{t('cloud.guest')}</p>}
      {(status?.state === 'signedOut' || status?.state === 'noProfile') && (
        <div className="row gap wrap">
          <span className="muted">{t('cloud.signIn')}</span>
          <Link className="btn small" to="/online" data-testid="cloud-signin">
            {t('cloud.signInBtn')}
          </Link>
        </div>
      )}
      {signedIn && (
        <>
          <div className="cloud-status" data-testid="cloud-status" data-has={info ? '1' : '0'}>
            {info === undefined
              ? '…'
              : info
                ? t('cloud.last', {
                    date: new Date(info.updatedAt).toLocaleString(LOCALE[lang], { dateStyle: 'medium', timeStyle: 'short' }),
                    size: kb(info.bytes),
                    games: info.counts?.games ?? 0,
                    platform: t(`cloud.platform.${info.platform ?? 'desktop'}` as TKey)
                  })
                : t('cloud.none')}
          </div>
          <div className="row gap wrap">
            <button className="btn primary" disabled={busy} onClick={() => void upload()} data-testid="cloud-upload">
              {t('cloud.upload')}
            </button>
            <button className="btn" disabled={busy || !info} onClick={() => setAsk('restore')} data-testid="cloud-restore">
              {t('cloud.restore')}
            </button>
            <button className="btn ghost danger" disabled={busy || !info} onClick={() => setAsk('remove')} data-testid="cloud-remove">
              {t('cloud.remove')}
            </button>
          </div>
          <label className="setting-row toggle-row" style={{ marginTop: 12 }}>
            <span>
              {t('cloud.auto')}
              <br />
              <span className="muted small">{t('cloud.autoHint')}</span>
            </span>
            <input type="checkbox" className="toggle" checked={auto} onChange={(e) => set('cloudAutoBackup', e.target.checked)} data-testid="cloud-auto" />
          </label>
        </>
      )}
      {ask === 'restore' && (
        <ConfirmDialog
          text={t('cloud.restoreAsk')}
          confirmLabel={t('cloud.restoreGo')}
          cancelLabel={t('common.cancel')}
          onConfirm={() => void restore()}
          onCancel={() => setAsk(null)}
        />
      )}
      {ask === 'remove' && (
        <ConfirmDialog
          text={t('cloud.removeAsk')}
          confirmLabel={t('cloud.removeGo')}
          cancelLabel={t('common.cancel')}
          onConfirm={() => void remove()}
          onCancel={() => setAsk(null)}
          danger
        />
      )}
    </section>
  )
}

/** Uygulama içi geri bildirim formu: hata / fikir / diğer. Hesap gerekmez; e-posta isteğe bağlı. */
export function FeedbackCard({ version, offline }: { version: string; offline: boolean }): React.JSX.Element {
  const t = useT()
  const lang = useLang()
  const [kind, setKind] = useState<FeedbackKind>('bug')
  const [message, setMessage] = useState('')
  const [contact, setContact] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  const send = async (): Promise<void> => {
    const p = checkFeedback({ kind, message, contact })
    if (p) {
      setProblem(
        p === 'tooShort'
          ? t('feedback.tooShort', { n: FEEDBACK_MIN })
          : p === 'tooLong'
            ? t('feedback.tooLong', { n: FEEDBACK_MAX })
            : t('feedback.contactBad')
      )
      return
    }
    setProblem(null)
    setBusy(true)
    const r = await api().cloud.feedback({ kind, message, contact }, lang)
    setBusy(false)
    if (r.ok) {
      setSent(true)
      setMessage('')
      toast(t('feedback.sent'), 'success')
    } else if (r.error === 'rateLimit') setProblem(t('online.err.rateLimit'))
    else setProblem(t('feedback.failed', { email: APP_META.SUPPORT_EMAIL }))
  }

  return (
    <section className="card" id="feedback" data-testid="feedback-card">
      <h2>{t('feedback.title')}</h2>
      <p className="muted small">{t('feedback.intro')}</p>
      {offline ? (
        <p className="notice" data-testid="feedback-offline">
          {t('feedback.offline', { email: APP_META.SUPPORT_EMAIL })}
        </p>
      ) : sent ? (
        <div className="notice" data-testid="feedback-sent">
          <p>{t('feedback.sent')}</p>
          <button className="btn small" onClick={() => setSent(false)}>
            {t('feedback.open')}
          </button>
        </div>
      ) : (
        <>
          <div className="segmented small feedback-kinds">
            {FEEDBACK_KINDS.map((k) => (
              <button key={k} className={kind === k ? 'active' : ''} onClick={() => setKind(k)} data-testid={`feedback-kind-${k}`}>
                {t(`feedback.kind.${k}` as TKey)}
              </button>
            ))}
          </div>
          <label className="field">
            <span>{t('feedback.message')}</span>
            <textarea
              className="form-textarea"
              rows={4}
              maxLength={FEEDBACK_MAX}
              value={message}
              placeholder={t(`feedback.placeholder.${kind}` as TKey)}
              onChange={(e) => {
                setMessage(e.target.value)
                setProblem(null)
              }}
              data-testid="feedback-message"
            />
          </label>
          <label className="field">
            <span>{t('feedback.contact')}</span>
            <input type="email" value={contact} maxLength={254} onChange={(e) => setContact(e.target.value)} data-testid="feedback-contact" />
          </label>
          <div className="feedback-meta muted small">
            <span>{t('feedback.meta', { version })}</span>
            <span>{t('feedback.count', { n: message.trim().length, max: FEEDBACK_MAX })}</span>
          </div>
          {problem && (
            <p className="error small" data-testid="feedback-error">
              {problem}
            </p>
          )}
          <div className="row gap end">
            <button className="btn primary" disabled={busy} onClick={() => void send()} data-testid="feedback-send">
              {t('feedback.send')}
            </button>
          </div>
        </>
      )}
    </section>
  )
}

/**
 * Otomatik bulut yedeği: uygulama açılınca (ayar açıksa, hesaplı kullanıcı) son yedek 20 saatten eskiyse sessizce yedekler.
 * Hata olursa kullanıcıyı rahatsız etmez; Ayarlar → Bulut yedeği elle denenebilir.
 */
export async function autoCloudBackup(): Promise<'skipped' | 'fresh' | 'uploaded' | 'failed'> {
  if (!useSettings.getState().cloudAutoBackup) return 'skipped'
  try {
    const s = await api().cloud.status()
    if (s.state !== 'signedIn' || s.user.guest) return 'skipped'
    const info = await api().cloud.backup.info()
    if (!info.ok) return 'failed'
    if (info.value && Date.now() - Date.parse(info.value.updatedAt) < 20 * 3600_000) return 'fresh'
    const r = await api().cloud.backup.upload()
    return r.ok ? 'uploaded' : 'failed'
  } catch {
    return 'failed'
  }
}
