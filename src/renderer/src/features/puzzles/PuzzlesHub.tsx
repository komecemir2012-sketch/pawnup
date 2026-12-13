import { useEffect, useState } from 'react'
import type { MyPuzzleCounts } from '@shared/api'
import { api } from '@/lib/api'
import { useNavigate } from 'react-router-dom'
import { isProvisional } from '@shared/rating/glicko2'
import { Icon, type IconName } from '@/components/Icon'
import { LOCALE, useLang, useT, type TKey } from '@/i18n'
import { useProfile } from '@/store/profile'
import { NoPuzzleData } from './PuzzleLayout'
import { usePuzzleMeta } from './puzzleStore'

interface ModeCard {
  to: string
  icon: IconName
  title: TKey
  desc: TKey
  testId: string
  badge?: string | null
}

export function PuzzlesHub(): React.JSX.Element {
  const t = useT()
  const lang = useLang()
  const nav = useNavigate()
  const rating = useProfile((s) => s.ratings.puzzle)
  const { status, stats, refresh } = usePuzzleMeta()

  useEffect(() => {
    void refresh()
  }, [refresh])

  const [mine, setMine] = useState<MyPuzzleCounts | null>(null)
  useEffect(() => {
    void api()
      .myPuzzles.counts()
      .then(setMine)
      .catch(() => setMine(null))
  }, [])

  // kancalardan sonra (önceden burada erken dönüş vardı: veri yokken React "daha az kanca" hatasıyla ekran çöküyordu)
  if (status && !status.available) return <NoPuzzleData />

  const due = stats?.review.due ?? 0
  const cards: ModeCard[] = [
    { to: '/puzzles/rated', icon: 'puzzle', title: 'puz.mode.rated', desc: 'puz.mode.ratedDesc', testId: 'pm-rated' },
    { to: '/puzzles/themes', icon: 'target', title: 'puz.mode.themes', desc: 'puz.mode.themesDesc', testId: 'pm-themes' },
    {
      to: '/puzzles/daily',
      icon: 'calendar',
      title: 'puz.mode.daily',
      desc: 'puz.mode.dailyDesc',
      testId: 'pm-daily',
      badge: stats && stats.dailyStreak > 0 ? t('puz.streak', { n: stats.dailyStreak }) : null
    },
    {
      to: '/puzzles/rush/3',
      icon: 'bolt',
      title: 'puz.mode.rush3',
      desc: 'puz.mode.rushDesc',
      testId: 'pm-rush3',
      badge: stats ? t('puz.best', { n: stats.bestRuns.rush3 }) : null
    },
    {
      to: '/puzzles/rush/5',
      icon: 'bolt',
      title: 'puz.mode.rush5',
      desc: 'puz.mode.rushDesc',
      testId: 'pm-rush5',
      badge: stats ? t('puz.best', { n: stats.bestRuns.rush5 }) : null
    },
    {
      to: '/puzzles/survival',
      icon: 'heart',
      title: 'puz.mode.survival',
      desc: 'puz.mode.survivalDesc',
      testId: 'pm-survival',
      badge: stats ? t('puz.best', { n: stats.bestRuns.survival }) : null
    },
    {
      to: '/puzzles/review',
      icon: 'repeat',
      title: 'puz.mode.review',
      desc: 'puz.mode.reviewDesc',
      testId: 'pm-review',
      badge: stats ? (due > 0 ? t('puz.reviewDue', { n: due }) : t('puz.reviewEmpty')) : null
    },
    {
      to: '/puzzles/mine',
      icon: 'target',
      title: 'puz.mode.mine',
      desc: 'puz.mode.mineDesc',
      testId: 'pm-mine',
      badge: mine ? (mine.due > 0 ? t('puz.reviewDue', { n: mine.due }) : t('puz.mineCount', { n: mine.total })) : null
    }
  ]

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>{t('puz.title')}</h1>
          <p className="muted">{t('puz.subtitle')}</p>
        </div>
      </header>

      <div className="grid-3">
        <div className="card stat">
          <div className="stat-label">{t('puz.rating')}</div>
          <div className="stat-value" data-testid="puzzle-rating">
            {Math.round(rating.rating)}
            {isProvisional(rating) && <span className="provisional">{t('home.provisional')}</span>}
          </div>
          <div className="muted small">
            {stats ? t('puz.solvedStat', { solved: stats.solved, attempts: stats.attempts }) : '…'}
          </div>
        </div>
        <div className="card stat">
          <div className="stat-label">{t('puz.mode.review')}</div>
          <div className="stat-value">{stats?.review.due ?? '…'}</div>
          <div className="muted small">
            {stats ? t('puz.review.counts', { total: stats.review.total, learned: stats.review.learned }) : ''}
          </div>
        </div>
        <div className="card stat">
          <div className="stat-label">{t('puz.mode.daily')}</div>
          <div className="stat-value">{stats ? stats.dailyStreak : '…'}</div>
          <div className="muted small">{stats ? t('puz.streak', { n: stats.dailyStreak }) : ''}</div>
        </div>
      </div>

      <div className="mode-grid">
        {cards.map((c) => (
          <button key={c.to} className="card action mode-card" onClick={() => nav(c.to)} data-testid={c.testId}>
            <Icon name={c.icon} size={26} />
            <div className="grow">
              <strong>{t(c.title)}</strong>
              <span className="muted small">{t(c.desc)}</span>
            </div>
            {c.badge && <span className="badge">{c.badge}</span>}
          </button>
        ))}
      </div>

      {status && <p className="muted small">{t('puz.count', { n: status.count.toLocaleString(LOCALE[lang]) })}</p>}
    </div>
  )
}
