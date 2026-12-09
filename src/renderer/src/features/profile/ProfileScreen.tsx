import { useState } from 'react'
import { Link } from 'react-router-dom'
import { NAME_MAX, type AvatarId } from '@shared/account'
import { Icon } from '@/components/Icon'
import { ConfirmDialog } from '@/components/Modal'
import { AvatarPicker, ProfileAvatar } from '@/components/ProfileAvatar'
import { useT } from '@/i18n'
import { accounts, leaveProfile, reloadApp, useAccount } from '@/store/account'
import { useProfile } from '@/store/profile'
import { useSettings } from '@/store/settings'
import { toast } from '@/store/toast'
import { errorKey, ProfileForm } from './ProfileForm'

/** Profil sayfası: ad/avatar, şifre, profil değiştir, sil; misafirde "profil olarak kaydet". */
export function ProfileScreen(): React.JSX.Element | null {
  const t = useT()
  const current = useAccount((s) => s.current)
  const ratings = useProfile((s) => s.ratings)
  if (!current) return null

  const switchProfile = (): Promise<boolean> =>
    leaveProfile(async () => {
      await accounts().signOut()
      return true
    })

  return (
    <div className="page profile-page" data-testid="profile-screen" data-guest={current.guest ? '1' : '0'}>
      <header className="page-head">
        <div className="profile-hero">
          <ProfileAvatar avatar={current.avatar} size={72} />
          <div>
            <h1 data-testid="profile-title">{current.guest ? t('profile.guestName') : current.name}</h1>
            <p className="muted">
              {t('profile.gameRating')}: <strong>{Math.round(ratings.game.rating)}</strong> · {t('profile.puzzleRating')}:{' '}
              <strong>{Math.round(ratings.puzzle.rating)}</strong>
            </p>
          </div>
        </div>
        <button className="btn" onClick={() => void switchProfile()} data-testid="profile-switch">
          <Icon name="logout" size={18} /> {t('profile.switch')}
        </button>
      </header>

      {current.guest ? (
        <section className="card" data-testid="guest-save">
          <p className="notice">{t('profile.guestBanner')}</p>
          <h2>{t('profile.saveGuestTitle')}</h2>
          <ProfileForm
            submitLabel={t('profile.saveGuest')}
            onSubmit={async (input) => {
              const r = await accounts().saveGuest(input)
              if (!r.ok) return r.error
              reloadApp()
              return null
            }}
          />
        </section>
      ) : (
        <>
          <EditCard />
          <PasswordCard />
        </>
      )}

      <section className="card">
        <h2>{t('profile.statsTitle')}</h2>
        <Link className="btn" to="/insights" data-testid="profile-stats">
          <Icon name="insights" size={18} /> {t('profile.openStats')}
        </Link>
      </section>

      {!current.guest && <DeleteCard />}
    </div>
  )
}

function EditCard(): React.JSX.Element | null {
  const t = useT()
  const current = useAccount((s) => s.current)
  const [name, setName] = useState(current?.name ?? '')
  const [avatar, setAvatar] = useState<AvatarId>(current?.avatar ?? 'k-violet')
  const [error, setError] = useState<string | null>(null)
  if (!current) return null
  const dirty = name.trim() !== current.name || avatar !== current.avatar

  const save = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    const r = await accounts().update(current.id, { name, avatar })
    if (!r.ok) return setError(t(errorKey(r.error)))
    setError(null)
    await useAccount.getState().refresh()
    const fresh = useAccount.getState().current
    if (fresh) useSettings.getState().set('playerName', fresh.name)
    toast(t('profile.saved'), 'success')
  }

  return (
    <form className="card" onSubmit={(e) => void save(e)} data-testid="profile-edit">
      <h2>{t('profile.edit')}</h2>
      <label className="field">
        <span>{t('profile.name')}</span>
        <input className="input" value={name} maxLength={NAME_MAX} onChange={(e) => setName(e.target.value)} data-testid="profile-edit-name" />
      </label>
      <div className="field">
        <span>{t('profile.avatar')}</span>
        <AvatarPicker value={avatar} onChange={setAvatar} />
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        <button type="submit" className="btn primary" disabled={!dirty || !name.trim()} data-testid="profile-edit-save">
          {t('profile.save')}
        </button>
      </div>
    </form>
  )
}

function PasswordCard(): React.JSX.Element | null {
  const t = useT()
  const current = useAccount((s) => s.current)
  const [cur, setCur] = useState('')
  const [next, setNext] = useState('')
  const [next2, setNext2] = useState('')
  const [error, setError] = useState<string | null>(null)
  if (!current) return null

  const run = async (newPassword: string | undefined): Promise<void> => {
    if (newPassword !== undefined && newPassword !== next2) return setError(t('profile.passwordMismatch'))
    const r = await accounts().setPassword(current.id, current.hasPassword ? cur : undefined, newPassword)
    if (!r.ok) return setError(t(errorKey(r.error)))
    setError(null)
    setCur('')
    setNext('')
    setNext2('')
    await useAccount.getState().refresh()
    toast(t(newPassword ? 'profile.passwordSaved' : 'profile.passwordRemoved'), 'success')
  }

  return (
    <form
      className="card"
      onSubmit={(e) => {
        e.preventDefault()
        void run(next)
      }}
      data-testid="profile-password-card"
    >
      <h2>{t('profile.securityTitle')}</h2>
      <p className="muted">{t(current.hasPassword ? 'profile.hasPassword' : 'profile.noPassword')}</p>
      <div className="field-row">
        {current.hasPassword && (
          <label className="field grow">
            <span>{t('profile.currentPassword')}</span>
            <input className="input" type="password" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" data-testid="pw-current" />
          </label>
        )}
        <label className="field grow">
          <span>{t('profile.newPassword')}</span>
          <input className="input" type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" data-testid="pw-new" />
        </label>
        <label className="field grow">
          <span>{t('profile.passwordConfirm')}</span>
          <input className="input" type="password" value={next2} onChange={(e) => setNext2(e.target.value)} autoComplete="new-password" data-testid="pw-new2" />
        </label>
      </div>
      <p className="muted small">{t('profile.passwordHint')}</p>
      {error && (
        <p className="form-error" role="alert" data-testid="pw-error">
          {error}
        </p>
      )}
      <div className="form-actions">
        {current.hasPassword && (
          <button type="button" className="btn" disabled={!cur} onClick={() => void run(undefined)} data-testid="pw-remove">
            {t('profile.removePassword')}
          </button>
        )}
        <button type="submit" className="btn primary" disabled={!next || (current.hasPassword && !cur)} data-testid="pw-save">
          {t(current.hasPassword ? 'profile.changePassword' : 'profile.setPassword')}
        </button>
      </div>
    </form>
  )
}

function DeleteCard(): React.JSX.Element | null {
  const t = useT()
  const current = useAccount((s) => s.current)
  const [ask, setAsk] = useState(false)
  const [pw, setPw] = useState('')
  const [error, setError] = useState<string | null>(null)
  if (!current) return null

  const remove = async (): Promise<void> => {
    setAsk(false)
    const password = current.hasPassword ? pw : undefined
    // şifreyi önce doğrula: yanlışsa ekran kapanmadan hata gösterilir
    const v = await accounts().verify(current.id, password)
    if (!v.ok) return setError(t(errorKey(v.error)))
    await leaveProfile(async () => (await accounts().remove(current.id, password)).ok)
  }

  return (
    <section className="card danger-zone" data-testid="profile-delete-card">
      <h2>{t('profile.dangerTitle')}</h2>
      <p className="muted">{t('profile.deleteBody')}</p>
      {current.hasPassword && (
        <label className="field">
          <span>{t('profile.currentPassword')}</span>
          <input className="input" type="password" value={pw} onChange={(e) => setPw(e.target.value)} data-testid="delete-password" />
        </label>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button className="btn danger" disabled={current.hasPassword && !pw} onClick={() => setAsk(true)} data-testid="profile-delete">
        {t('profile.delete')}
      </button>
      {ask && (
        <ConfirmDialog
          text={t('profile.deleteAsk', { name: current.name })}
          confirmLabel={t('profile.delete')}
          cancelLabel={t('common.cancel')}
          onConfirm={() => void remove()}
          onCancel={() => setAsk(false)}
          danger
        />
      )}
    </section>
  )
}
