import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { GameRecord } from '@shared/api'
import { isProvisional } from '@shared/rating/glicko2'
import { Icon } from '@/components/Icon'
import { useT, type TKey } from '@/i18n'
import { api } from '@/lib/api'
import { useProfile } from '@/store/profile'
import { useSettings } from '@/store/settings'
import { DailyPlanCard } from '@/features/insights/DailyPlanCard'
import { useStats } from '@/features/insights/statsData'
import { useSetup } from '@/features/play/setupStore'
import { usePlay } from '@/features/play/playStore'

export function HomeScreen(): React.JSX.Element {
  const t = useT()
  const nav = useNavigate()
  const name = useSettings((s) => s.playerName)
  const ratings = useProfile((s) => s.ratings)
  const [games, setGames] = useState<GameRecord[]>([])
  const stats = useStats()

  useEffect(() => {
    void api()
      .games.list({ limit: 8 })
      .then(setGames)
      .catch(() => setGames([]))
  }, [])

  const goPlay = (mode: 'bot' | 'friend'): void => {
    useSetup.getState().update({ mode })
    if (usePlay.getState().status === 'over') usePlay.getState().reset()
    nav('/play')
  }

  const resultFor = (g: GameRecord): { label: string; cls: string } => {
    if (g.result === '1/2-1/2') return { label: '½', cls: 'draw' }
    if (g.result === '*') return { label: '–', cls: 'draw' }
    if (!g.userColor) return { label: g.result, cls: 'draw' }
    const won = (g.result === '1-0') === (g.userColor === 'w')
    return { label: won ? '1' : '0', cls: won ? 'win' : 'loss' }
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>{t('home.greeting', { name: name || 'Oyuncu' })}</h1>
          <p className="muted">{t('home.subtitle')}</p>
        </div>
        <div className="offline-badge">
          <Icon name="wifiOff" size={16} /> {t('home.offline')}
        </div>
      </header>

      <div className="grid-3 home-grid">
        <div className="card stat">
          <div className="stat-label">{t('home.gameRating')}</div>
          <div className="stat-value" data-testid="game-rating">
            {Math.round(ratings.game.rating)}
            {isProvisional(ratings.game) && <span className="provisional">{t('home.provisional')}</span>}
          </div>
          <div className="muted small">{t('home.gamesCount', { n: ratings.game.count })}</div>
        </div>
        <button className="card stat action-stat" onClick={() => nav('/puzzles/rated')} data-testid="home-puzzle-rating">
          <div className="stat-label">{t('home.puzzleRating')}</div>
          <div className="stat-value">
            {Math.round(ratings.puzzle.rating)}
            {isProvisional(ratings.puzzle) && <span className="provisional">{t('home.provisional')}</span>}
          </div>
          <div className="muted small">{t('home.puzzlesCount', { n: ratings.puzzle.count })}</div>
        </button>
        <button className="card action" onClick={() => nav('/puzzles/daily')} data-testid="home-daily">
          <Icon name="calendar" size={32} />
          <div>
            <div className="action-title">{t('home.dailyPuzzle')}</div>
            <div className="muted small">{t('home.dailyPuzzleDesc')}</div>
          </div>
        </button>
        <button className="card action" onClick={() => goPlay('bot')} data-testid="home-play-bot">
          <Icon name="bot" size={32} />
          <div>
            <div className="action-title">{t('home.playBot')}</div>
            <div className="muted small">{t('home.playBotDesc')}</div>
          </div>
        </button>
        <button className="card action" onClick={() => goPlay('friend')} data-testid="home-play-friend">
          <Icon name="users" size={32} />
          <div>
            <div className="action-title">{t('home.playFriend')}</div>
            <div className="muted small">{t('home.playFriendDesc')}</div>
          </div>
        </button>
      </div>

      <div className="grid-2">
        <section className="card">
          <h2>{t('home.recentGames')}</h2>
          {games.length === 0 ? (
            <p className="muted">{t('home.noGames')}</p>
          ) : (
            <ul className="game-list" data-testid="recent-games">
              {games.map((g) => {
                const r = resultFor(g)
                return (
                  <li key={g.id} className="clickable" onClick={() => nav(`/review/${g.id}`)} data-testid={`recent-${g.id}`} title={t('home.reviewGame')}>
                    <span className={`result-dot ${r.cls}`}>{r.label}</span>
                    <span className="grow">
                      {g.white} – {g.black}
                    </span>
                    <span className="muted small">
                      {t(`term.${g.termination}` as TKey)} · {g.timeControl === '-' ? '∞' : g.timeControl}
                    </span>
                    <span className="muted small">{new Date(g.createdAt).toLocaleDateString()}</span>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
        {stats.data ? (
          <div className="home-plan">
            <DailyPlanCard data={stats.data} compact />
            <button className="btn ghost small" onClick={() => nav('/insights')} data-testid="home-insights">
              <Icon name="insights" size={16} /> {t('home.allStats')}
            </button>
          </div>
        ) : (
          <section className="card" />
        )}
      </div>
    </div>
  )
}
