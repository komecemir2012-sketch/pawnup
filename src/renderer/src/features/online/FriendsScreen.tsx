import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { CloudStatus, Friend, FriendsState } from '@shared/cloud'
import { USERNAME_RE } from '@shared/cloud'
import { UserAvatar } from '@/components/BotAvatar'
import { ConfirmDialog } from '@/components/Modal'
import { useLang, useT, type TKey } from '@/i18n'
import { agoText } from '@/lib/ago'
import { FlairBadge } from './profileExtras'
import { api } from '@/lib/api'
import { toast } from '@/store/toast'
import { useFriendRequests } from '@/store/friendRequests'
import { asciiUsername } from './OnlineScreen'
import { useDisplayName } from './parts'
import { ChallengeDialog } from './social'

/** Arkadaşlar: kullanıcı adıyla ekle, gelen istekler, çevrimiçi olanlar önce, doğrudan meydan okuma. */
export function FriendsScreen(): React.JSX.Element {
  const t = useT()
  const [status, setStatus] = useState<CloudStatus | null>(null)
  useEffect(() => {
    void api()
      .cloud.status()
      .then(setStatus)
  }, [])
  const guest = status?.state === 'signedIn' && status.user.guest === true
  return (
    <div className="page friends-page" data-testid="friends-screen">
      <header className="page-head">
        <div>
          <h1>{t('friends.title')}</h1>
          <p className="muted">{t('friends.subtitle')}</p>
        </div>
        <Link className="btn" to="/online">
          {t('live.back')}
        </Link>
      </header>
      {status?.state === 'signedIn' && !guest && <FriendsBody />}
      {(guest || (status && status.state !== 'signedIn')) && (
        <section className="card" data-testid="friends-guest">
          <p className="muted">{t('friends.guestBody')}</p>
          <Link className="btn primary" to="/online">
            {t('online.guestUpgrade')}
          </Link>
        </section>
      )}
    </div>
  )
}

const REFRESH_MS = 20_000

function FriendsBody(): React.JSX.Element {
  const t = useT()
  const show = useDisplayName()
  const lang = useLang()
  const [state, setState] = useState<FriendsState | null>(null)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [challenge, setChallenge] = useState<Friend | null>(null)
  const [removing, setRemoving] = useState<Friend | null>(null)

  const load = useCallback(async () => {
    const r = await api().cloud.live.friends()
    if (r.ok) {
      setState(r.value)
      useFriendRequests.getState().set(r.value.incoming)
    }
  }, [])
  useEffect(() => {
    void load()
    const id = setInterval(() => void load(), REFRESH_MS)
    return () => clearInterval(id)
  }, [load])

  const send = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    const clean = asciiUsername(name.trim())
    if (!USERNAME_RE.test(clean)) return toast(t('friends.result.notFound'), 'error')
    setBusy(true)
    try {
      const r = await api().cloud.live.friendRequest(clean)
      if (!r.ok) return toast(t(`online.err.${r.error}` as TKey), 'error')
      const ok = r.value === 'sent' || r.value === 'accepted'
      toast(t(`friends.result.${r.value}` as TKey), ok ? 'success' : 'error')
      if (ok) setName('')
      await load()
    } finally {
      setBusy(false)
    }
  }
  const respond = async (f: Friend, accept: boolean): Promise<void> => {
    await api().cloud.live.friendRespond(f.id, accept)
    if (accept) toast(t('friends.result.accepted'), 'success')
    await load()
  }
  const presence = (f: Friend): string =>
    f.gameId
      ? t('ret.friends.playing')
      : f.online
        ? t('friends.online')
        : f.lastSeen
          ? t('ret.friends.lastSeen', { ago: agoText(f.lastSeen, lang) })
          : t('friends.offline')
  const remove = async (f: Friend): Promise<void> => {
    setRemoving(null)
    await api().cloud.live.friendRemove(f.id)
    await load()
  }

  return (
    <>
      {state && state.incoming.length > 0 && (
        <section className="card friends-incoming" data-testid="friends-incoming">
          <h2>
            {t('friends.incoming')} <span className="nav-count">{state.incoming.length}</span>
          </h2>
          <p className="muted small">{t('friends.incomingHint')}</p>
          <ul className="friend-list">
            {state.incoming.map((f) => (
              <li key={f.id} className="friend-row">
                <UserAvatar name={show(f.username)} />
                <Link className="grow link" to={`/online/player/${f.id}`}>
                  {show(f.username)}
                </Link>
                <button className="btn small" onClick={() => void respond(f, false)} data-testid="friends-decline">
                  {t('friends.decline')}
                </button>
                <button className="btn small primary" onClick={() => void respond(f, true)} data-testid="friends-accept">
                  {t('friends.accept')}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card" data-testid="friends-add">
        <h2>{t('friends.add')}</h2>
        <form className="field-row" onSubmit={(e) => void send(e)}>
          <input
            className="input grow"
            value={name}
            maxLength={20}
            placeholder={t('online.username')}
            aria-label={t('online.username')}
            onChange={(e) => setName(e.target.value)}
            data-testid="friends-name"
          />
          <button type="submit" className="btn primary" disabled={busy || name.trim().length < 3} data-testid="friends-send">
            {t('friends.send')}
          </button>
        </form>
        <p className="muted small">{t('friends.addHint')}</p>
      </section>

      <section className="card" data-testid="friends-list">
        <h2>{t('friends.list', { n: state?.friends.length ?? 0 })}</h2>
        {state && state.friends.length === 0 && <p className="muted">{t('friends.empty')}</p>}
        <ul className="friend-list">
          {state?.friends.map((f) => (
            <li key={f.id} className="friend-row" data-testid="friend-row" data-online={f.online ? '1' : '0'} data-playing={f.gameId ? '1' : '0'}>
              <span className="friend-avatar">
                <UserAvatar name={show(f.username)} color={f.avatarColor} />
                <span className={`presence-dot ${f.gameId ? 'playing' : f.online ? 'on' : ''}`} title={presence(f)} />
              </span>
              <span className="grow">
                <Link className="link" to={`/online/player/${f.id}`}>
                  {show(f.username)}
                </Link>{' '}
                <FlairBadge flair={f.flair} />
                <span className={`small ${f.gameId ? 'presence-text playing' : f.online ? 'presence-text on' : 'muted'}`} data-testid="friend-presence">
                  {' '}
                  · {presence(f)}
                </span>
              </span>
              {f.gameId && (
                <Link className="btn small" to={`/online/game/${f.gameId}`} data-testid="friends-watch">
                  {t('ret.friends.watch')}
                </Link>
              )}
              <button className="btn small ghost" onClick={() => setRemoving(f)} data-testid="friends-remove">
                {t('friends.remove')}
              </button>
              <button className="btn small primary" onClick={() => setChallenge(f)} data-testid="friends-challenge">
                {t('friends.challenge')}
              </button>
            </li>
          ))}
        </ul>
      </section>

      {state && state.outgoing.length > 0 && (
        <section className="card" data-testid="friends-outgoing">
          <h2>{t('friends.outgoing')}</h2>
          <ul className="friend-list">
            {state.outgoing.map((f) => (
              <li key={f.id} className="friend-row">
                <UserAvatar name={show(f.username)} />
                <span className="grow">
                  {show(f.username)} <span className="muted small">· {t('friends.pending')}</span>
                </span>
                <button className="btn small ghost" onClick={() => void remove(f)}>
                  {t('friends.cancelRequest')}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {challenge && <ChallengeDialog friend={challenge} onClose={() => setChallenge(null)} />}
      {removing && (
        <ConfirmDialog
          text={t('friends.removeConfirm', { name: show(removing.username) })}
          confirmLabel={t('friends.remove')}
          cancelLabel={t('common.cancel')}
          danger
          onConfirm={() => void remove(removing)}
          onCancel={() => setRemoving(null)}
        />
      )}
    </>
  )
}
