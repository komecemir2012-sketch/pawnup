import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { CloudError, OnlineProfile } from '@shared/cloud'
import { useT, type TKey } from '@/i18n'
import { api } from '@/lib/api'
import { deltaText, RatingsRow, tcLabel, useDisplayName } from './parts'

/** Çevrimiçi oyuncu profili: üç kategoride puan ve son biten oyunlar. */
export function PlayerScreen(): React.JSX.Element {
  const t = useT()
  const show = useDisplayName()
  const nav = useNavigate()
  const { id = '' } = useParams()
  const [p, setP] = useState<OnlineProfile | null>(null)
  const [error, setError] = useState<CloudError | null>(null)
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
        <div>
          <p className="muted small">{t('player.title')}</p>
          <h1 data-testid="player-name">{show(p.username)}</h1>
          <p className="muted small">{t('player.joined', { date: new Date(p.createdAt).toLocaleDateString() })}</p>
        </div>
        <Link className="btn" to="/online">
          {t('live.back')}
        </Link>
      </header>
      <section className="card">
        {p.guest ? <p className="muted" data-testid="player-guest">{t('player.guest')}</p> : <RatingsRow ratings={p.ratings} testId="player-ratings" />}
      </section>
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
