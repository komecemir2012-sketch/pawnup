import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CLOUD_PASSWORD_MIN, OTP_RE, USERNAME_RE, type CloudError, type CloudStatus, type LiveColorChoice, type LiveGame, type OnlineProfile } from '@shared/cloud'
import { LIVE_TIME_CONTROLS, normalizeInviteCode } from '@shared/liveGame'
import { useLang, useT, type TKey } from '@/i18n'
import { api } from '@/lib/api'
import { ConfirmDialog } from '@/components/Modal'
import { toast } from '@/store/toast'
import { useFriendRequests } from '@/store/friendRequests'
import { RatingsRow, useDisplayName } from './parts'
import { HAS_PROFILES } from '@/lib/platform'
import { InstallPrompt } from '@/features/web/InstallPrompt'
import { CUSTOM_BOT_ID } from '@/engine/personalities'
import { usePlay } from '@/features/play/playStore'
import { categoryOf } from '@shared/liveGame'
import { DEFAULT_START, START_LEVELS, type StartLevel } from '../../../../../supabase/functions/_shared/glicko1'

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
      <InstallPrompt />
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

const TR_ASCII: Record<string, string> = { ı: 'i', İ: 'I', ş: 's', Ş: 'S', ğ: 'g', Ğ: 'G', ü: 'u', Ü: 'U', ö: 'o', Ö: 'O', ç: 'c', Ç: 'C' }
/** Kullanıcı adında Türkçe harfleri Latin karşılığına çevirir, boşluğu alt çizgi yapar */
export const asciiUsername = (v: string): string => v.replace(/[ıİşŞğĞüÜöÖçÇ]/g, (ch) => TR_ASCII[ch] ?? ch).replace(/ /g, '_')

function SignedIn({ status, onChange }: { status: Extract<CloudStatus, { state: 'signedIn' }>; onChange: () => Promise<void> }): React.JSX.Element {
  const t = useT()
  const show = useDisplayName()
  const signOut = async (): Promise<void> => {
    await api().cloud.signOut()
    toast(t('online.signedOut'))
    await onChange()
  }
  const guest = status.user.guest === true
  // Misafir → hesap: misafir oturumu kapanır, giriş ekranı "Hesap oluştur" sekmesiyle açılır
  const toAccount = async (): Promise<void> => {
    sessionStorage.setItem(AUTH_VIEW_KEY, 'signUp')
    await api().cloud.signOut()
    await onChange()
  }
  const [confirmDelete, setConfirmDelete] = useState(false)
  const deleteAccount = async (): Promise<void> => {
    setConfirmDelete(false)
    const r = await api().cloud.deleteAccount()
    if (!r.ok) return toast(t(errKey(r.error)), 'error')
    toast(t('online.deleted'))
    await onChange()
  }
  const [profile, setProfile] = useState<OnlineProfile | null>(null)
  useEffect(() => {
    void api()
      .cloud.live.profile()
      .then((r) => r.ok && setProfile(r.value))
  }, [])
  const requests = useFriendRequests((s) => s.incoming.length)
  return (
    <>
      {!guest && requests > 0 && (
        <section className="card friend-requests-banner" role="status" data-testid="online-friend-requests">
          <p className="grow">{t('friends.requestsBanner', { n: requests })}</p>
          <Link className="btn primary" to="/online/friends" data-testid="online-friend-requests-open">
            {t('friends.requestsOpen')}
          </Link>
        </section>
      )}
      <section className={`card ${guest ? 'guest-account' : ''}`} data-testid="online-account">
        <p className="muted small">{t(guest ? 'online.guestPlaying' : 'online.signedInAs')}</p>
        <h2 data-testid="online-username">{show(status.user.username)}</h2>
        {guest ? <p className="muted" data-testid="online-guest-note">{t('online.guestNote')}</p> : <p className="muted">{status.user.email}</p>}
        {profile && !guest && <RatingsRow ratings={profile.ratings} testId="online-ratings" />}
        {HAS_PROFILES && <p className="muted small">{t('online.profileNote')}</p>}
        <div className="form-actions">
          {!guest && (
            <Link className="btn" to={`/online/player/${status.user.id}`} data-testid="online-my-profile">
              {t('online.myProfile')}
            </Link>
          )}
          <Link className="btn guest-extra" to="/online/watch" data-testid="online-watch-link">
            {t('watch.title')}
          </Link>
          <Link className="btn guest-extra" to="/online/leaderboard" data-testid="online-leaderboard-link">
            {t('nav.leaderboard')}
          </Link>
          <Link className="btn" to="/online/tournaments" data-testid="online-tournaments-link">
            {t('nav.tournaments')}
          </Link>
          {!guest && (
            <Link className="btn" to="/online/leagues" data-testid="online-leagues-link">
              {t('nav.leagues')}
            </Link>
          )}
          {!guest && (
            <Link className="btn" to="/online/friends" data-testid="online-friends-link">
              {t('nav.friends')}
            </Link>
          )}
          {guest ? (
            <button className="btn primary" onClick={() => void toAccount()} data-testid="online-guest-upgrade">
              {t('online.guestUpgrade')}
            </button>
          ) : (
            <>
              <button className="btn" onClick={() => void signOut()} data-testid="online-signout">
                {t('online.signOut')}
              </button>
              <button className="btn danger" onClick={() => setConfirmDelete(true)} data-testid="online-delete">
                {t('online.delete')}
              </button>
            </>
          )}
        </div>
      </section>
      {confirmDelete && (
        <ConfirmDialog
          text={t('online.deleteConfirm', { name: status.user.username })}
          confirmLabel={t('online.delete')}
          cancelLabel={t('common.cancel')}
          danger
          onConfirm={() => void deleteAccount()}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
      <MyGames />
      <Seek profile={profile} username={show(status.user.username)} guest={guest} />
      <FriendPlay />
    </>
  )
}

/** Süren / bekleyen oyunlar: uygulama kapanıp açılsa da oyuna geri dönülür. */
function MyGames(): React.JSX.Element | null {
  const t = useT()
  const show = useDisplayName()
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
                : t('live.vs', { white: show(g.white?.username), black: show(g.black?.username) })}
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

const SEEK_EVERY_MS = 2_000
/** Bu sürede insan rakip çıkmazsa oyuncu puanına yakın bir botla oynar (Emir'in isteği, 2026-12-09) */
export const BOT_FALLBACK_MS = 30_000

/** Bot gücü: çevrimiçi puana en yakın 50'lik, 400–3000 arası */
export const botEloFor = (rating: number): number => Math.min(3000, Math.max(400, Math.round(rating / 50) * 50))

/**
 * Dereceli eşleşme: süre seç, uygulama kuyrukta 2 sn'de bir "buradayım" der, eşleşince oyuna geçer.
 * 30 sn içinde rakip çıkmazsa kuyruktan çıkar ve puana yakın bir botla yerel (puansız) oyun başlatır.
 */
function Seek({ profile, username, guest }: { profile: OnlineProfile | null; username: string; guest: boolean }): React.JSX.Element {
  const t = useT()
  const nav = useNavigate()
  const [seeking, setSeeking] = useState<string | null>(null)
  const [since, setSince] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [, setTick] = useState(0)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const alive = useRef(true)

  const stop = useCallback((tellServer: boolean) => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    setSeeking(null)
    if (tellServer) void api().cloud.live.unseek()
  }, [])

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      if (timer.current) {
        clearTimeout(timer.current)
        void api().cloud.live.unseek()
      }
    }
  }, [])

  const poll = async (tc: string): Promise<void> => {
    const r = await api().cloud.live.seek(tc)
    if (!alive.current || timer.current === null) return
    if (!r.ok) {
      setError(t(errKey(r.error)))
      return stop(true)
    }
    if (r.value.gameId) {
      timer.current = null
      setSeeking(null)
      return nav(`/online/game/${r.value.gameId}`)
    }
    if (Date.now() - startedAt.current >= BOT_FALLBACK_MS) return playBot(tc)
    setTick((x) => x + 1)
    timer.current = setTimeout(() => void poll(tc), SEEK_EVERY_MS)
  }

  const startedAt = useRef(0)
  const playBot = (tc: string): void => {
    stop(true)
    const x = LIVE_TIME_CONTROLS.find((c) => c.id === tc) ?? LIVE_TIME_CONTROLS[0]
    const rating = (!guest && profile?.ratings[categoryOf(x.initialMs, x.incrementMs)]?.rating) || DEFAULT_START
    const elo = botEloFor(rating)
    usePlay.getState().start({
      mode: 'bot',
      botId: CUSTOM_BOT_ID,
      botElo: elo,
      colorChoice: 'random',
      timeControl: { id: x.id, initialMs: x.initialMs, incrementMs: x.incrementMs },
      // çevrimiçi puanı etkilemez (sunucu yerel bot oyununu doğrulayamaz); yerel bot puanına da yazılmaz
      rated: false,
      startFen: null,
      whiteName: username,
      blackName: username,
      autoFlip: false
    })
    toast(t('seek.botFallback', { elo }))
    nav('/play')
  }

  const start = (tc: string): void => {
    setError(null)
    setSeeking(tc)
    setSince(Date.now())
    startedAt.current = Date.now()
    timer.current = setTimeout(() => undefined, 0)
    void poll(tc)
  }

  return (
    <section className="card" data-testid="live-seek" data-state={seeking ? 'seeking' : 'idle'}>
      <h2>{t('seek.title')}</h2>
      <p className="muted">{t(guest ? 'seek.introGuest' : 'seek.intro')}</p>
      {seeking ? (
        <div>
          <p className="notice" data-testid="seek-status">
            {t('seek.searching', { tc: seeking, s: Math.floor((Date.now() - since) / 1000) })}
          </p>
          <p className="muted small">{t('seek.botHint', { s: Math.max(0, Math.ceil((BOT_FALLBACK_MS - (Date.now() - since)) / 1000)) })}</p>
          <div className="form-actions">
            <button className="btn" onClick={() => stop(true)} data-testid="seek-cancel">
              {t('seek.cancel')}
            </button>
            <button className="btn" onClick={() => playBot(seeking)} data-testid="seek-bot-now">
              {t('seek.botNow')}
            </button>
          </div>
        </div>
      ) : (
        <div className="tc-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
          {LIVE_TIME_CONTROLS.map((x) => (
            <button key={x.id} className="btn" onClick={() => start(x.id)} data-testid={`seek-${x.id}`}>
              {x.id}
            </button>
          ))}
        </div>
      )}
      {error && (
        <p className="form-error" role="alert" data-testid="seek-error">
          {error}
        </p>
      )}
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
          <div className="segmented small wrap" role="radiogroup">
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

/** Web giriş ekranında misafirden "Hesap oluştur"a geçerken açılacak sekme */
export const AUTH_VIEW_KEY = 'pawnup.authView'

export function AuthForms({ onDone, initial = 'signIn' }: { onDone: () => Promise<void>; initial?: 'signIn' | 'signUp' }): React.JSX.Element {
  const t = useT()
  const lang = useLang()
  const [view, setView] = useState<View>({ kind: initial })
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
  const [level, setLevel] = useState<StartLevel>('beginner')
  const [code, setCode] = useState('')
  const [nameState, setNameState] = useState<'free' | 'taken' | null>(null)
  const [nameConverted, setNameConverted] = useState(false)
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
              () => cloud.signUp(email, password, username, lang, level),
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
                // Türkçe harfler kullanıcı adında izinli değil: yazarken sadeleştir (ı→i, ş→s…) ve bunu göster
                const plain = asciiUsername(e.target.value)
                setNameConverted(plain !== e.target.value)
                setUsername(plain)
                setNameState(null)
              }}
              onBlur={() => void checkName()}
              data-testid="online-username-input"
            />
            {username && !USERNAME_RE.test(username) ? (
              <small className="form-error" data-testid="online-username-state" data-invalid="1">
                {t('online.err.username')}
              </small>
            ) : (
              <small className="muted" data-testid="online-username-state">
                {nameState === 'free' ? t('online.usernameFree') : nameState === 'taken' ? t('online.usernameTakenNow') : t('online.usernameHint')}
              </small>
            )}
            {nameConverted && (
              <small className="muted" data-testid="online-username-converted">
                {t('online.usernameConverted')}
              </small>
            )}
          </label>
          <EmailField value={email} onChange={setEmail} />
          <label className="field">
            <span>{t('online.password')}</span>
            <input className="input" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} data-testid="online-password" />
            <small className="muted">{t('online.passwordHint')}</small>
          </label>
          <div className="field">
            <span>{t('online.level')}</span>
            <div className="level-grid" role="radiogroup" data-testid="online-level">
              {START_LEVELS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  role="radio"
                  aria-checked={level === l.id}
                  className={`level-opt ${level === l.id ? 'active' : ''}`}
                  onClick={() => setLevel(l.id)}
                  data-testid={`online-level-${l.id}`}
                >
                  <strong>{t(`online.level.${l.id}` as TKey)}</strong>
                  <small>{l.rating}</small>
                </button>
              ))}
            </div>
            <small className="muted">{t('online.levelHint')}</small>
          </div>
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
