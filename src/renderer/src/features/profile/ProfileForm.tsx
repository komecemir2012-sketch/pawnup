import { useState } from 'react'
import { DEFAULT_AVATAR, NAME_MAX, type AccountError, type AvatarId, type ProfileInput } from '@shared/account'
import { AvatarPicker, ProfileAvatar } from '@/components/ProfileAvatar'
import { useT, type TKey } from '@/i18n'

export const errorKey = (e: AccountError): TKey => `profile.err.${e}` as TKey

/** Yeni profil / misafiri kaydet formu: ad, avatar, isteğe bağlı şifre. */
export function ProfileForm({
  initialName = '',
  submitLabel,
  onSubmit,
  onCancel
}: {
  initialName?: string
  submitLabel: string
  onSubmit: (input: ProfileInput) => Promise<AccountError | null>
  onCancel?: () => void
}): React.JSX.Element {
  const t = useT()
  const [name, setName] = useState(initialName)
  const [avatar, setAvatar] = useState<AvatarId>(DEFAULT_AVATAR)
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    if (pw !== pw2) return setError(t('profile.passwordMismatch'))
    setBusy(true)
    const err = await onSubmit({ name, avatar, password: pw || undefined })
    setBusy(false)
    if (err) setError(t(errorKey(err)))
  }

  return (
    <form className="profile-form" onSubmit={(e) => void submit(e)} data-testid="profile-form">
      <div className="profile-form-head">
        <ProfileAvatar avatar={avatar} size={64} />
        <label className="field grow">
          <span>{t('profile.name')}</span>
          <input
            className="input"
            value={name}
            maxLength={NAME_MAX}
            onChange={(e) => setName(e.target.value)}
            autoFocus
            required
            data-testid="profile-name"
          />
        </label>
      </div>
      <div className="field">
        <span>{t('profile.avatar')}</span>
        <AvatarPicker value={avatar} onChange={setAvatar} />
      </div>
      <div className="field-row">
        <label className="field grow">
          <span>{t('profile.password')}</span>
          <input className="input" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" data-testid="profile-password" />
        </label>
        <label className="field grow">
          <span>{t('profile.passwordConfirm')}</span>
          <input className="input" type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" data-testid="profile-password2" />
        </label>
      </div>
      <p className="muted small">{t('profile.passwordHint')}</p>
      {error && (
        <p className="form-error" role="alert" data-testid="profile-error">
          {error}
        </p>
      )}
      <div className="form-actions">
        {onCancel && (
          <button type="button" className="btn" onClick={onCancel}>
            {t('gate.back')}
          </button>
        )}
        <button type="submit" className="btn primary" disabled={busy || !name.trim()} data-testid="profile-submit">
          {submitLabel}
        </button>
      </div>
    </form>
  )
}
