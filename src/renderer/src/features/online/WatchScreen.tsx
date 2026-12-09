import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { CloudError, LiveGame } from '@shared/cloud'
import { useT, type TKey } from '@/i18n'
import { api } from '@/lib/api'
import { PlayerLink, tcLabel } from './parts'

const REFRESH_MS = 15_000

/** Maç izleme: şu an süren çevrimiçi oyunlar; tıklayınca canlı izleme ekranı (`/online/game/:id`, izleyici kipi). */
export function WatchScreen(): React.JSX.Element {
  const t = useT()
  const nav = useNavigate()
  const [games, setGames] = useState<LiveGame[] | null>(null)
  const [error, setError] = useState<CloudError | null>(null)

  const load = useCallback(async () => {
    const r = await api().cloud.live.liveGames()
    if (r.ok) {
      setGames(r.value)
      setError(null)
    } else setError(r.error)
  }, [])
  useEffect(() => {
    void load()
    const id = setInterval(() => void load(), REFRESH_MS)
    return () => clearInterval(id)
  }, [load])

  return (
    <div className="page" data-testid="watch-screen">
      <header className="page-head">
        <div>
          <h1>{t('watch.title')}</h1>
          <p className="muted">{t('watch.intro')}</p>
        </div>
        <div className="form-actions">
          <Link className="btn" to="/online">
            {t('live.back')}
          </Link>
          <button className="btn" onClick={() => void load()} data-testid="watch-refresh">
            {t('watch.refresh')}
          </button>
        </div>
      </header>
      {error && (
        <p className="form-error" role="alert">
          {t(`online.err.${error}` as TKey)}
        </p>
      )}
      {games && games.length === 0 && (
        <section className="card" data-testid="watch-empty">
          <p className="muted">{t('watch.empty')}</p>
        </section>
      )}
      {games && games.length > 0 && (
        <section className="card">
          <ul className="plain-list" data-testid="watch-list">
            {games.map((g) => (
              <li key={g.id} className="field-row" style={{ alignItems: 'center' }} data-testid="watch-item">
                <span className="grow">
                  <PlayerLink game={g} side="w" /> – <PlayerLink game={g} side="b" />
                  <span className="muted small">
                    {' '}
                    · {tcLabel(g)} · {g.rated ? t('live.rated') : t('player.friendly')} · {Math.ceil(g.ply / 2)}. {t('live.moves').toLowerCase()}
                  </span>
                </span>
                <button className="btn small primary" onClick={() => nav(`/online/game/${g.id}`)} data-testid="watch-open">
                  {t('watch.open')}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
