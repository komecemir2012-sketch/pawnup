import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CLOUD_PASSWORD_MIN, OTP_RE, USERNAME_RE, type CloudError, type CloudStatus, type LiveColorChoice, type LiveGame } from '@shared/cloud'
import { LIVE_TIME_CONTROLS, normalizeInviteCode } from '@shared/liveGame'
import { useLang, useT, type TKey } from '@/i18n'
import { api } from '@/lib/api'
import { toast } from '@/store/toast'

/** Çevrimiçi hesap ekranı: giriş, kayıt (e-postaya gelen 6 haneli kodla doğrulama), şifre sıfırlama. */
export function OnlineScreen(): React.JSX.Element {
  const t = useT()
  const [status, setStatus] = useState<CloudStatus | null>(null)
  const refresh = useCallback(async () => setStatus(await api().cloud.status()), [])
  useEffect(() => {
    void refresh()
  }, [refresh])

  return (
    <div className="page online-page" data-testid="online-screen" data-state={status?.state ?? 'loading'}>
      <header className="page-head">
        <div>
          <h1>{t('online.title')}</h1>
          <p className="muted">{t('online.subtitle')}</p>
        </div>
      </header>
      {status?.state === 'signedIn' && <SignedIn status={status} onChange={refresh} />}
      {status?.state === 'signedOut' && <AuthForms onDone={refresh} />}
      {status?.state === 'noProfile' && (
        <section className="card" data-testid="online-guest">
          <h2>{t('online.guestTitle')}</h2>
          <p className="muted">{t('online.guestBody')}</p>
          <Link className="btn primary" to="/profile">
            {t('online.guestAction')}
          </Link>
        </section>
      )}
      {status?.state === 'disabled' && (
        <section className="card" data-testid="online-disabled">
          <h2>{t('online.disabledTitle')}</h2>
          <p className="muted">{t('online.disabledBody')}</p>
        </section>
      )}
    </div>
  )
}

const errKey = (e: CloudError): TKey => `online.err.${e}` as TKey

function SignedIn({ status, onChange }: { status: Extract<CloudStatus, { state: 'signedIn' }>; onChange: () => Promise<void> }): React.JSX.Element {
  const t = useT()
  const signOut = async (): Promise<void> => {
    await api().cloud.signOut()
    toast(t('online.signedOut'))
    await onChange()
  }
  return (
    <>
      <section className="card" data-testid="online-account">
        <p className="muted small">{t('online.signedInAs')}</p>
        <h2 data-testid="online-username">{status.user.username}</h2>
        <p className="muted">{status.user.email}</p>
        <p className="muted small">{t('online.profileNote')}</p>
        <div className="form-actions">
          <button className="btn" onClick={() => void signOut()} data-testid="online-signout">
            {t('online.signOut')}
          </button>
        </div>
      </section>
      <MyGames />
      <FriendPlay />
      <section className="card">
        <h2>{t('online.soonTitle')}</h2>
        <p className="muted">{t('online.soonBody')}</p>
      </section>
    </>
  )
}

/** Süren / bekleyen oyunlar: uygulama kapanıp açılsa da oyuna geri dönülür. */
function MyGames(): React.JSX.Element | null {
  const t = useT()
  const nav = useNavigate()
  const [games, setGames] = useState<LiveGame[]>([])
  useEffect(() => {
    void api()
      .cloud.live.mine()
      .then((r) => r.ok && setGames(r.value))
  }, [])
  if (games.length === 0) return null
  return (
    <section className="card" data-testid="live-mine">
      <h2>{t('live.myGames')}</h2>
      <ul className="plain-list">
        {games.map((g) => (
          <li key={g.id} className="field-row" style={{ alignItems: 'center' }}>
            <span className="grow">
              {g.status === 'waiting'
                ? `${t('live.waitingShort')} · ${g.invite_code ?? ''}`
                : t('live.vs', { white: g.white?.username ?? '?', black: g.black?.username ?? '?' })}
            </span>
            <button className="btn small" onClick={() => nav(`/online/game/${g.id}`)} data-testid="live-resume">
              {t('live.resume')}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

function FriendPlay(): React.JSX.Element {
  const t = useT()
  const nav = useNavigate()
  const [tc, setTc] = useState('5+3')
  const [color, setColor] = useState<LiveColorChoice>('random')
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // İstek hata fırlatsa bile düğmeler kilitli kalmasın
  const attempt = async (fn: () => Promise<{ ok: true; value: { gameId: string } } | { ok: false; error: CloudError }>): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      const r = await fn()
      if (r.ok) nav(`/online/game/${r.value.gameId}`)
      else setError(t(errKey(r.error)))
    } catch {
      setError(t(errKey('network')))
    } finally {
      setBusy(false)
    }
  }
  const create = (): Promise<void> => attempt(() => api().cloud.live.create(tc, color))
  const join = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    const clean = normalizeInviteCode(code)
    if (!clean) return setError(t(errKey('badCode')))
    await attempt(() => api().cloud.live.join(clean))
  }

  return (
    <>
      {error && (
        <p className="form-error" role="alert" data-testid="live-error">
          {error}
        </p>
      )}
    <div className="grid-2">
      <section className="card" data-testid="live-create">
        <h2>{t('live.friendTitle')}</h2>
        <p className="muted">{t('live.friendIntro')}</p>
        <div className="field">
          <span>{t('live.timeControl')}</span>
          <div className="segmented small" role="radiogroup">
            {LIVE_TIME_CONTROLS.map((x) => (
              <button key={x.id} className={tc === x.id ? 'active' : ''} aria-pressed={tc === x.id} onClick={() => setTc(x.id)} data-testid={`live-tc-${x.id}`}>
                {x.id}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <span>{t('live.color')}</span>
          <div className="segmented small" role="radiogroup">
            {(['w', 'random', 'b'] as const).map((c) => (
              <button key={c} className={color === c ? 'active' : ''} aria-pressed={color === c} onClick={() => setColor(c)} data-testid={`live-color-${c}`}>
                {t(`live.color.${c}`)}
              </button>
            ))}
          </div>
        </div>
        <div className="form-actions">
          <button className="btn primary" disabled={busy} onClick={() => void create()} data-testid="live-create-btn">
            {t('live.createInvite')}
          </button>
        </div>
      </section>
      <section className="card" data-testid="live-join">
        <h2>{t('live.joinTitle')}</h2>
        <p className="muted">{t('live.joinIntro')}</p>
        <form onSubmit={(e) => void join(e)}>
          <label className="field">
            <span>{t('live.code')}</span>
            <input
              className="input"
              value={code}
              maxLength={12}
              onChange={(e) => {
                setCode(e.target.value.toLocaleUpperCase('en-US'))
                setError(null)
              }}
              style={{ letterSpacing: 4, textTransform: 'uppercase' }}
              data-testid="live-join-code"
            />
          </label>
          <div className="form-actions">
            <button type="submit" className="btn primary" disabled={busy || !code.trim()} data-testid="live-join-btn">
              {t('live.join')}
            </button>
          </div>
        </form>
      </section>
    </div>
    </>
  )
}

type View = { kind: 'signIn' } | { kind: 'signUp' } | { kind: 'verify'; email: string } | { kind: 'forgot' } | { kind: 'reset'; email: string }

function AuthForms({ onDone }: { onDone: () => Promise<void> }): React.JSX.Element {
  const t = useT()
  const lang = useLang()
  const [view, setView] = useState<View>({ kind: 'signIn' })
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
  const [code, setCode] = useState('')
  const [nameState, setNameState] = useState<'free' | 'taken' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const go = (v: View): void => {
    setError(null)
    setCode('')
    setView(v)
  }

  const run = async <T,>(
    fn: () => Promise<{ ok: true; value: T } | { ok: false; error: CloudError }>,
    after?: (value: T) => void | Promise<void>,
    onError?: (error: CloudError) => boolean
  ): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      const r = await fn()
      if (r.ok) await after?.(r.value)
      else if (!onError?.(r.error)) setError(t(errKey(r.error)))
    } finally {
      setBusy(false)
    }
  }

  const checkName = async (): Promise<void> => {
    if (!USERNAME_RE.test(username)) return setNameState(null)
    const r = await api().cloud.usernameAvailable(username)
    setNameState(r.ok ? (r.value ? 'free' : 'taken') : null)
  }

  const cloud = api().cloud
  const tabs = view.kind === 'signIn' || view.kind === 'signUp'

  return (
    <section className="card" style={{ maxWidth: 480 }} data-testid="online-auth" data-view={view.kind}>
      {tabs && (
        <div className="segmented" role="tablist">
          <button role="tab" aria-selected={view.kind === 'signIn'} className={view.kind === 'signIn' ? 'active' : ''} onClick={() => go({ kind: 'signIn' })} data-testid="online-tab-signin">
            {t('online.tab.signIn')}
          </button>
          <button role="tab" aria-selected={view.kind === 'signUp'} className={view.kind === 'signUp' ? 'active' : ''} onClick={() => go({ kind: 'signUp' })} data-testid="online-tab-signup">
            {t('online.tab.signUp')}
          </button>
        </div>
      )}

      {view.kind === 'signIn' && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void run(
              () => cloud.signIn(email, password, lang),
              async () => {
                setPassword('')
                await onDone()
              },
              (err) => {
                // Doğrulanmamış hesap: koda yönlendir (e-postadaki kod ya da yeniden gönder)
                if (err !== 'emailNotConfirmed') return false
                setPassword('')
                setCode('')
                setView({ kind: 'verify', email: email.trim().toLowerCase() })
                setError(t('online.err.emailNotConfirmed'))
                return true
              }
            )
          }}
        >
          <EmailField value={email} onChange={setEmail} />
          <label className="field">
            <span>{t('online.password')}</span>
            <input className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} data-testid="online-password" />
          </label>
          <ErrorLine error={error} />
          <div className="form-actions">
            <button type="button" className="btn ghost" onClick={() => go({ kind: 'forgot' })} data-testid="online-forgot">
              {t('online.forgot')}
            </button>
            <button type="submit" className="btn primary" disabled={busy || !email || !password} data-testid="online-submit">
              {t('online.signIn')}
            </button>
          </div>
        </form>
      )}

      {view.kind === 'signUp' && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void run(
              () => cloud.signUp(email, password, username, lang),
              async ({ verified }) => {
                setPassword('')
                if (verified) {
                  toast(t('online.welcome', { name: username }))
                  await onDone()
                } else go({ kind: 'verify', email: email.trim().toLowerCase() })
              }
            )
          }}
        >
          <label className="field">
            <span>{t('online.username')}</span>
            <input
              className="input"
              value={username}
              maxLength={20}
              autoComplete="username"
              onChange={(e) => {
                setUsername(e.target.value)
                setNameState(null)
              }}
              onBlur={() => void checkName()}
              data-testid="online-username-input"
            />
            <small className="muted" data-testid="online-username-state">
              {nameState === 'free' ? t('online.usernameFree') : nameState === 'taken' ? t('online.usernameTakenNow') : t('online.usernameHint')}
            </small>
          </label>
          <EmailField value={email} onChange={setEmail} />
          <label className="field">
            <span>{t('online.password')}</span>
            <input className="input" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} data-testid="online-password" />
            <small className="muted">{t('online.passwordHint')}</small>
          </label>
          <ErrorLine error={error} />
          <div className="form-actions">
            <button
              type="button"
              className="btn ghost"
              disabled={busy || !email.includes('@')}
              onClick={() => go({ kind: 'verify', email: email.trim().toLowerCase() })}
              data-testid="online-have-code"
            >
              {t('online.haveCode')}
            </button>
            <button
              type="submit"
              className="btn primary"
              disabled={busy || !email || password.length < CLOUD_PASSWORD_MIN || !USERNAME_RE.test(username) || nameState === 'taken'}
              data-testid="online-submit"
            >
              {t('online.signUp')}
            </button>
          </div>
        </form>
      )}

      {view.kind === 'verify' && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void run(
              () => cloud.verifySignup(view.email, code),
              async () => {
                toast(t('online.welcome', { name: username }))
                await onDone()
              }
            )
          }}
        >
          <p data-testid="online-code-sent">{t('online.codeSent', { email: view.email })}</p>
          <CodeField value={code} onChange={setCode} />
          <ErrorLine error={error} />
          <div className="form-actions">
            <button type="button" className="btn" onClick={() => go({ kind: 'signUp' })} data-testid="online-verify-back">
              {t('online.back')}
            </button>
            <button
              type="button"
              className="btn ghost"
              disabled={busy}
              onClick={() => void run(() => cloud.resendSignup(view.email), () => toast(t('online.resent')))}
              data-testid="online-resend"
            >
              {t('online.resend')}
            </button>
            <button type="submit" className="btn primary" disabled={busy || !OTP_RE.test(code)} data-testid="online-verify">
              {t('online.verify')}
            </button>
          </div>
        </form>
      )}

      {view.kind === 'forgot' && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void run(
              () => cloud.requestPasswordReset(email),
              () => go({ kind: 'reset', email: email.trim().toLowerCase() })
            )
          }}
        >
          <h2>{t('online.resetTitle')}</h2>
          <p className="muted">{t('online.resetIntro')}</p>
          <EmailField value={email} onChange={setEmail} />
          <ErrorLine error={error} />
          <div className="form-actions">
            <button type="button" className="btn" onClick={() => go({ kind: 'signIn' })}>
              {t('online.back')}
            </button>
            <button type="submit" className="btn primary" disabled={busy || !email} data-testid="online-send-code">
              {t('online.sendCode')}
            </button>
          </div>
        </form>
      )}

      {view.kind === 'reset' && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void run(
              () => cloud.resetPassword(view.email, code, password),
              async () => {
                setPassword('')
                toast(t('online.resetDone'))
                await onDone()
              }
            )
          }}
        >
          <h2>{t('online.resetTitle')}</h2>
          <p>{t('online.codeSent', { email: view.email })}</p>
          <CodeField value={code} onChange={setCode} />
          <label className="field">
            <span>{t('online.passwordNew')}</span>
            <input className="input" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} data-testid="online-password" />
            <small className="muted">{t('online.passwordHint')}</small>
          </label>
          <ErrorLine error={error} />
          <div className="form-actions">
            <button type="button" className="btn" onClick={() => go({ kind: 'forgot' })}>
              {t('online.back')}
            </button>
            <button type="submit" className="btn primary" disabled={busy || !OTP_RE.test(code) || password.length < CLOUD_PASSWORD_MIN} data-testid="online-reset-save">
              {t('online.resetSave')}
            </button>
          </div>
        </form>
      )}
    </section>
  )
}

function EmailField({ value, onChange }: { value: string; onChange: (v: string) => void }): React.JSX.Element {
  const t = useT()
  return (
    <label className="field">
      <span>{t('online.email')}</span>
      <input className="input" type="email" autoComplete="email" value={value} onChange={(e) => onChange(e.target.value)} data-testid="online-email" />
    </label>
  )
}

function CodeField({ value, onChange }: { value: string; onChange: (v: string) => void }): React.JSX.Element {
  const t = useT()
  return (
    <label className="field">
      <span>{t('online.code')}</span>
      <input
        className="input"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={10}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))}
        autoFocus
        data-testid="online-code"
      />
    </label>
  )
}

function ErrorLine({ error }: { error: string | null }): React.JSX.Element | null {
  if (!error) return null
  return (
    <p className="form-error" role="alert" data-testid="online-error">
      {error}
    </p>
  )
}
