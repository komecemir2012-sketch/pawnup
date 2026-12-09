import { useEffect, useRef, useState } from 'react'
import type { ProfileSummary } from '@shared/account'
import { Icon } from '@/components/Icon'
import { LogoMark } from '@/components/Logo'
import { ProfileAvatar } from '@/components/ProfileAvatar'
import { useT } from '@/i18n'
import { accounts, reloadApp } from '@/store/account'
import { errorKey, ProfileForm } from './ProfileForm'
import { APP_META } from '@shared/appMeta'

type View = { kind: 'list' } | { kind: 'password'; profile: ProfileSummary } | { kind: 'create' }

/** Açılış ekranı: profil seç, yeni profil oluştur ya da misafir olarak devam et. */
export function ProfileGate(): React.JSX.Element {
  const t = useT()
  const [profiles, setProfiles] = useState<ProfileSummary[] | null>(null)
  const [view, setView] = useState<View>({ kind: 'list' })
  const [suggested, setSuggested] = useState('')

  useEffect(() => {
    void accounts()
      .list()
      .then((list) => {
        setProfiles(list)
        if (list.length === 0) setView({ kind: 'create' })
      })
    void accounts()
      .systemHints()
      .then((h) => setSuggested(h.userName))
  }, [])

  const open = async (p: ProfileSummary): Promise<void> => {
    if (p.hasPassword) return setView({ kind: 'password', profile: p })
    const r = await accounts().signIn(p.id)
    if (r.ok) reloadApp()
  }
  const guest = async (): Promise<void> => {
    await accounts().continueAsGuest()
    reloadApp()
  }

  return (
    <div className="gate" data-testid="profile-gate">
      <div className="gate-card">
        <div className="gate-brand">
          <LogoMark size={48} />
          <span className="gate-word">{APP_META.name}</span>
        </div>

        {view.kind === 'list' && profiles && (
          <>
            <h1>{t('gate.title')}</h1>
            <p className="muted">{t('gate.subtitle')}</p>
            <ul className="gate-list" data-testid="gate-list">
              {profiles.map((p) => (
                <li key={p.id}>
                  <button className="gate-profile" onClick={() => void open(p)} data-testid="gate-profile" data-name={p.name}>
                    <ProfileAvatar avatar={p.avatar} size={48} />
                    <span className="gate-profile-text">
                      <strong>{p.name}</strong>
                      {p.rating != null && <span className="muted small">{t('gate.rating', { n: p.rating })}</span>}
                    </span>
                    {p.hasPassword && (
                      <span className="gate-lock" title={t('gate.locked')} aria-label={t('gate.locked')}>
                        <Icon name="lock" size={18} />
                      </span>
                    )}
                  </button>
                </li>
              ))}
              <li>
                <button className="gate-profile gate-new" onClick={() => setView({ kind: 'create' })} data-testid="gate-new">
                  <span className="gate-plus" aria-hidden="true">
                    +
                  </span>
                  <strong>{t('gate.newProfile')}</strong>
                </button>
              </li>
            </ul>
          </>
        )}

        {view.kind === 'password' && (
          <PasswordStep profile={view.profile} onBack={() => setView({ kind: 'list' })} />
        )}

        {view.kind === 'create' && (
          <>
            <h1>{t('gate.newProfile')}</h1>
            {profiles?.length === 0 && <p className="muted">{t('gate.empty')}</p>}
            <ProfileForm
              initialName={suggested}
              submitLabel={t('profile.create')}
              onCancel={profiles && profiles.length > 0 ? () => setView({ kind: 'list' }) : undefined}
              onSubmit={async (input) => {
                const r = await accounts().create(input)
                if (!r.ok) return r.error
                const s = await accounts().signIn(r.value.id, input.password)
                if (!s.ok) return s.error
                reloadApp()
                return null
              }}
            />
          </>
        )}

        <div className="gate-guest">
          <button className="btn ghost" onClick={() => void guest()} data-testid="gate-guest">
            {t('gate.guest')}
          </button>
          <span className="muted small">{t('gate.guestNote')}</span>
        </div>
      </div>
    </div>
  )
}

function PasswordStep({ profile, onBack }: { profile: ProfileSummary; onBack: () => void }): React.JSX.Element {
  const t = useT()
  const [pw, setPw] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  const submit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    setBusy(true)
    const r = await accounts().signIn(profile.id, pw)
    setBusy(false)
    if (r.ok) return reloadApp()
    setError(t(errorKey(r.error)))
    setPw('')
    input.current?.focus()
  }

  return (
    <form className="gate-password" onSubmit={(e) => void submit(e)}>
      <ProfileAvatar avatar={profile.avatar} size={72} />
      <h1>{profile.name}</h1>
      <label className="field">
        <span>{t('gate.password')}</span>
        <input
          ref={input}
          className="input"
          type="password"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          autoFocus
          autoComplete="current-password"
          data-testid="gate-password"
        />
      </label>
      {error && (
        <p className="form-error" role="alert" data-testid="gate-error">
          {error}
        </p>
      )}
      <div className="form-actions">
        <button type="button" className="btn" onClick={onBack}>
          {t('gate.back')}
        </button>
        <button type="submit" className="btn primary" disabled={busy || !pw} data-testid="gate-signin">
          {t('gate.signIn')}
        </button>
      </div>
    </form>
  )
}

