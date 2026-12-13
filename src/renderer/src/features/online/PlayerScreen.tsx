import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { CloudError, FriendsState, OnlineProfile } from '@shared/cloud'
import { toast } from '@/store/toast'
import { ChallengeDialog } from './social'
import { useT, type TKey } from '@/i18n'
import { api } from '@/lib/api'
import { deltaText, RatingsRow, tcLabel, useDisplayName } from './parts'
import { UserAvatar } from '@/components/BotAvatar'
import { FlairBadge, OnlineRatingHistory, ProfileStyleDialog } from './profileExtras'

/** Çevrimiçi oyuncu profili: üç kategoride puan ve son biten oyunlar. */
export function PlayerScreen(): React.JSX.Element {
  const t = useT()
  const show = useDisplayName()
  const nav = useNavigate()
  const { id = '' } = useParams()
  const [p, setP] = useState<OnlineProfile | null>(null)
  const [error, setError] = useState<CloudError | null>(null)
  const [meId, setMeId] = useState<string | null>(null)
  const [editStyle, setEditStyle] = useState(false)
  useEffect(() => {
    void api()
      .cloud.status()
      .then((st) => setMeId(st.state === 'signedIn' && !st.user.guest ? st.user.id : null))
  }, [])
  useEffect(() => {
    setP(null)
    void api()
      .cloud.live.profile(id)
      .then((r) => (r.ok ? setP(r.value) : setError(r.error)))
  }, [id])

  if (error) return <div className="page form-error">{t(`online.err.${error}` as TKey)}</div>
  if (!p) return <div className="page">{t('live.loading')}</div>
  return (
    <div className="page" data-testid="player-screen">
      <header className="page-head">
        <div className="player-head">
          <UserAvatar name={show(p.username)} color={p.avatarColor} size={56} />
          <div>
            <p className="muted small">{t('player.title')}</p>
            <h1 data-testid="player-name">{show(p.username)}</h1>
            <FlairBadge flair={p.flair} />
            <p className="muted small">{t('player.joined', { date: new Date(p.createdAt).toLocaleDateString() })}</p>
          </div>
        </div>
        <div className="form-actions">
          {meId === p.id && !p.guest && (
            <button className="btn" onClick={() => setEditStyle(true)} data-testid="player-edit-style">
              {t('ret.style.edit')}
            </button>
          )}
          {!p.guest && <FriendAction player={p} />}
          <Link className="btn" to="/online">
            {t('live.back')}
          </Link>
        </div>
      </header>
      <section className="card">
        {p.guest ? <p className="muted" data-testid="player-guest">{t('player.guest')}</p> : <RatingsRow ratings={p.ratings} testId="player-ratings" />}
      </section>
      {!p.guest && <OnlineRatingHistory key={p.id} profile={p} />}
      {editStyle && (
        <ProfileStyleDialog
          profile={p}
          onClose={() => setEditStyle(false)}
          onSaved={(avatarColor, flair) => setP({ ...p, avatarColor, flair })}
        />
      )}
      <section className="card">
        <h2>{t('player.recent')}</h2>
        {p.recent.length === 0 ? (
          <p className="muted">{t('player.noGames')}</p>
        ) : (
          <ul className="plain-list" data-testid="player-games">
            {p.recent.map((g) => {
              const side = g.white_id === p.id ? 'w' : 'b'
              const opp = side === 'w' ? g.black : g.white
              const won = (g.result === '1-0') === (side === 'w')
              const outcome = g.result === '1/2-1/2' ? 'player.draw' : won ? 'player.win' : 'player.loss'
              const delta = side === 'w' ? g.white_delta : g.black_delta
              return (
                <li key={g.id} className="field-row" style={{ alignItems: 'center' }}>
                  <span className="grow">
                    <strong>{t(outcome)}</strong> · {opp ? <Link to={`/online/player/${opp.id}`}>{show(opp.username)}</Link> : '?'}
                    <span className="muted small">
                      {' '}
                      · {tcLabel(g)} · {g.rated ? `${t('live.rated')} ${deltaText(delta)}` : t('player.friendly')}
                      {g.termination ? ` · ${t(`live.term.${g.termination}` as TKey)}` : ''}
                    </span>
                  </span>
                  <button className="btn small" onClick={() => nav(`/online/game/${g.id}`)}>
                    {t('watch.open')}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}

/** Profilde arkadaşlık düğmesi: ekle / istek gönderildi / kabul et / meydan oku */
function FriendAction({ player }: { player: OnlineProfile }): React.JSX.Element | null {
  const t = useT()
  const [me, setMe] = useState<{ id: string; guest: boolean } | null>(null)
  const [fs, setFs] = useState<FriendsState | null>(null)
  const [challenge, setChallenge] = useState(false)
  const load = async (): Promise<void> => {
    const st = await api().cloud.status()
    if (st.state !== 'signedIn') return
    setMe({ id: st.user.id, guest: st.user.guest === true })
    if (st.user.guest) return
    const r = await api().cloud.live.friends()
    if (r.ok) setFs(r.value)
  }
  useEffect(() => {
    void load()
  }, [player.id])
  if (!me || me.guest || me.id === player.id || !fs) return null
  const has = (list: { id: string }[]): boolean => list.some((f) => f.id === player.id)
  if (has(fs.friends)) {
    return (
      <>
        <span className="badge" data-testid="player-friend">{t('friends.isFriend')}</span>
        <button className="btn primary" onClick={() => setChallenge(true)} data-testid="player-challenge">
          {t('friends.challenge')}
        </button>
        {challenge && <ChallengeDialog friend={player} onClose={() => setChallenge(false)} />}
      </>
    )
  }
  if (has(fs.outgoing)) return <span className="badge" data-testid="player-pending">{t('friends.pending')}</span>
  if (has(fs.incoming)) {
    return (
      <button
        className="btn primary"
        onClick={async () => {
          await api().cloud.live.friendRespond(player.id, true)
          toast(t('friends.result.accepted'), 'success')
          await load()
        }}
        data-testid="player-accept"
      >
        {t('friends.accept')}
      </button>
    )
  }
  return (
    <button
      className="btn primary"
      onClick={async () => {
        const r = await api().cloud.live.friendRequest(player.username)
        if (r.ok) toast(t(`friends.result.${r.value}` as TKey), r.value === 'sent' || r.value === 'accepted' ? 'success' : 'error')
        else toast(t(`online.err.${r.error}` as TKey), 'error')
        await load()
      }}
      data-testid="player-add-friend"
    >
      {t('friends.add')}
    </button>
  )
}
