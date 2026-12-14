import { useEffect, useState } from 'react'
import { useCloudUser } from '@/store/cloudUser'
import { useNavigate } from 'react-router-dom'
import type { GameRecord } from '@shared/api'
import { isProvisional } from '@shared/rating/glicko2'
import { dailyPlan, planMinutes, type PlanTask } from '@shared/insights'
import { Icon, type IconName } from '@/components/Icon'
import { Sparkline } from '@/components/Sparkline'
import { themeName } from '@/features/puzzles/themes'
import { LOCALE, tc, type TKey, useT } from '@/i18n'
import { api } from '@/lib/api'
import { useProfile } from '@/store/profile'
import { useSettings } from '@/store/settings'
import { DailyPlanCard } from '@/features/insights/DailyPlanCard'
import { useStats } from '@/features/insights/statsData'
import { useSetup } from '@/features/play/setupStore'
import { usePlay } from '@/features/play/playStore'
import { CoachCard } from './CoachCard'
import { QuestsCard } from './QuestsCard'
import { useWeeklyPlan } from '@/features/coach/coachData'
import { WeeklyPlanCard } from '@/features/coach/WeeklyPlanCard'

export function HomeScreen(): React.JSX.Element {
  const t = useT()
  const nav = useNavigate()
  // Web'de yerel profil yok: hesapla girildiyse kullanıcı adı
  const cloudName = useCloudUser((s) => s.name)
  const name = useSettings((s) => s.playerName)
  const lang = useSettings((s) => s.language)
  const ratings = useProfile((s) => s.ratings)
  const [games, setGames] = useState<GameRecord[]>([])
  const stats = useStats()
  const study = useWeeklyPlan(stats.data?.raw ?? null, undefined, stats.data?.goal.puzzles ?? 10, ratings.game.rating)

  useEffect(() => {
    void api()
      .games.list({ limit: 8 })
      .then(setGames)
      .catch(() => setGames([]))
  }, [])

  const taskLabel = (task: PlanTask): string => {
    switch (task.kind) {
      case 'theme':
        return t('ins.plan.theme', { theme: themeName(task.theme ?? '', lang), n: task.count ?? 0 })
      case 'lesson':
        return t('ins.plan.lesson', { title: tc(stats.data?.nextLesson?.title ?? '') })
      case 'daily':
      case 'game':
      case 'endgame':
        return t(`ins.plan.${task.kind}`)
      default:
        return t(`ins.plan.${task.kind}`, { n: task.count ?? 0 })
    }
  }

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

  const plan = stats.data ? dailyPlan(stats.data.raw, stats.data.nextLesson?.id ?? null, stats.data.goal) : []
  const planDone = plan.filter((x) => x.done).length
  const planMin = plan.filter((x) => !x.done).reduce((a, x) => a + planMinutes(x), 0)
  const nextTask = plan.find((x) => !x.done) ?? null
  const pct = plan.length ? Math.round((planDone / plan.length) * 100) : 0
  const history = stats.data?.raw.ratingHistory

  const QUICK: { id: string; icon: IconName; title: TKey; desc: TKey; go: () => void }[] = [
    { id: 'play-bot', icon: 'bot', title: 'dash.quick.play', desc: 'dash.quick.playDesc', go: () => goPlay('bot') },
    { id: 'puzzles', icon: 'puzzle', title: 'dash.quick.puzzles', desc: 'dash.quick.puzzlesDesc', go: () => nav('/puzzles/rated') },
    { id: 'mate', icon: 'bolt', title: 'dash.quick.mate', desc: 'dash.quick.mateDesc', go: () => nav('/tools/mate') },
    { id: 'import', icon: 'upload', title: 'dash.quick.import', desc: 'dash.quick.importDesc', go: () => nav('/library?import=1') }
  ]

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <div className="eyebrow">{new Date().toLocaleDateString(LOCALE[lang], { weekday: 'long', day: 'numeric', month: 'long' })}</div>
          <h1>{t('home.greeting', { name: cloudName || name || t('common.player') })}</h1>
          <p className="muted">{t('home.subtitle')}</p>
        </div>
      </header>

      <div className="dash-hero">
        <section className="card dash-continue" data-testid="home-continue">
          <div className="eyebrow">{t('dash.eyebrow')}</div>
          <div className="dash-progress">
            <div className="ring" style={{ ['--p' as string]: pct }}>
              <span>{pct}%</span>
            </div>
            <div className="grow">
              <h2>{nextTask ? t('dash.next', { task: taskLabel(nextTask) }) : t('dash.allDone')}</h2>
              <div className="muted small">{t('dash.planLine', { done: planDone, total: plan.length, min: planMin })}</div>
            </div>
          </div>
          <div className="row gap">
            <button className="btn primary" disabled={!nextTask} onClick={() => nextTask && nav(nextTask.route)} data-testid="home-continue-go">
              <Icon name="play" size={16} /> {t('dash.continue')}
            </button>
            <button className="btn" onClick={() => nav('/report')} data-testid="home-report">
              <Icon name="report" size={16} /> {t('dash.report')}
            </button>
            <button className="btn ghost" onClick={() => nav('/puzzles/daily')} data-testid="home-daily">
              <Icon name="calendar" size={16} /> {t('home.dailyPuzzle')}
            </button>
          </div>
        </section>
        <div className="dash-ratings">
          <button className="card rating-tile" onClick={() => nav('/insights')} data-testid="home-game-rating">
            <div>
              <div className="stat-label">{t('home.gameRating')}</div>
              <div className="stat-value" data-testid="game-rating">
                {Math.round(ratings.game.rating)}
                {isProvisional(ratings.game) && <span className="provisional">{t('home.provisional')}</span>}
              </div>
              <div className="muted small">{t('home.gamesCount', { n: ratings.game.count })}</div>
            </div>
            {history && <Sparkline points={history.game} />}
          </button>
          <button className="card rating-tile" onClick={() => nav('/puzzles/rated')} data-testid="home-puzzle-rating">
            <div>
              <div className="stat-label">{t('home.puzzleRating')}</div>
              <div className="stat-value">
                {Math.round(ratings.puzzle.rating)}
                {isProvisional(ratings.puzzle) && <span className="provisional">{t('home.provisional')}</span>}
              </div>
              <div className="muted small">{t('home.puzzlesCount', { n: ratings.puzzle.count })}</div>
            </div>
            {history && <Sparkline points={history.puzzle} />}
          </button>
        </div>
      </div>

      {stats.data && <QuestsCard raw={stats.data.raw} />}
      <div className="home-coach">
        <CoachCard themes={stats.data?.raw.themes ?? []} />
        <WeeklyPlanCard stored={study.stored} days={stats.data?.raw.days ?? []} onToggle={study.toggle} compact />
      </div>

      <div className="dash-quick">
        {QUICK.map((q) => (
          <button key={q.id} className="card quick-card" onClick={q.go} data-testid={`home-${q.id}`}>
            <span className="q-icon">
              <Icon name={q.icon} size={20} />
            </span>
            <strong>{t(q.title)}</strong>
            <span className="muted">{t(q.desc)}</span>
          </button>
        ))}
      </div>

      <div className="dash-cols">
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
                    <span className="muted small">{new Date(g.createdAt).toLocaleDateString(LOCALE[lang])}</span>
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
