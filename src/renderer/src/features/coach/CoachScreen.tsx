import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { MyPuzzleCounts } from '@shared/api'
import type { CategoryStat, MistakeProfile } from '@shared/mistakes'
import { PHASES } from '@shared/insights'
import { Icon } from '@/components/Icon'
import { themeName } from '@/features/puzzles/themes'
import { useStats } from '@/features/insights/statsData'
import { useLang, useT, type TKey } from '@/i18n'
import { api } from '@/lib/api'
import { useProfile } from '@/store/profile'
import { useMistakeProfile, useWeeklyPlan } from './coachData'
import { WeeklyPlanCard } from './WeeklyPlanCard'

/** Koçum: hata profili + haftalık program + oyunlarından bulmacalar */
export function CoachScreen(): React.JSX.Element {
  const t = useT()
  const { data } = useStats()
  const rating = useProfile((s) => s.ratings.game.rating)
  const { profile } = useMistakeProfile(data?.raw.themes)
  const plan = useWeeklyPlan(data?.raw ?? null, profile, data?.goal.puzzles ?? 10, rating)
  const [mine, setMine] = useState<MyPuzzleCounts | null>(null)
  useEffect(() => {
    void api()
      .myPuzzles.counts()
      .then(setMine)
      .catch(() => setMine(null))
  }, [])

  return (
    <div className="page coach-page" data-testid="coach-screen" data-ready={profile ? '1' : '0'}>
      <header className="page-head">
        <div>
          <div className="eyebrow">{t('c150.eyebrow')}</div>
          <h1>{t('c150.title')}</h1>
          <p className="muted">{t('c150.subtitle')}</p>
        </div>
      </header>
      <div className="coach-grid">
        <ProfileCard profile={profile} />
        <div className="coach-side">
          <WeeklyPlanCard stored={plan.stored} days={data?.raw.days ?? []} onToggle={plan.toggle} onRegen={plan.regen} />
          <MineCard counts={mine} />
        </div>
      </div>
    </div>
  )
}

function MineCard({ counts }: { counts: MyPuzzleCounts | null }): React.JSX.Element {
  const t = useT()
  const nav = useNavigate()
  return (
    <section className="card" data-testid="coach-mine">
      <h2>{t('c150.mine')}</h2>
      {counts && <p data-testid="coach-mine-line">{t('c150.mineLine', { total: counts.total, due: counts.due })}</p>}
      <p className="muted small">{t('c150.mineAuto')}</p>
      <button className="btn" disabled={!counts || counts.total === 0} onClick={() => nav('/puzzles/mine')} data-testid="coach-mine-go">
        <Icon name="puzzle" size={16} /> {t('c150.mineGo')}
      </button>
    </section>
  )
}

function ProfileCard({ profile }: { profile: MistakeProfile | null }): React.JSX.Element {
  const t = useT()
  const lang = useLang()
  if (!profile) {
    return (
      <section className="card" data-testid="mistake-profile" data-ready="0">
        <h2>{t('c150.profile')}</h2>
        <p className="muted">{t('c150.loading')}</p>
      </section>
    )
  }
  if (profile.games === 0) {
    return (
      <section className="card" data-testid="mistake-profile" data-ready="1" data-games="0">
        <h2>{t('c150.profile')}</h2>
        <p className="muted" data-testid="mistake-none">
          {t('c150.none')}
        </p>
      </section>
    )
  }
  const maxPhase = Math.max(1, ...PHASES.map((p) => profile.phases[p]))
  const maxSeries = Math.max(1, ...profile.series.map((s) => s.count))
  return (
    <section className="card" data-testid="mistake-profile" data-ready="1" data-games={profile.games}>
      <h2>{t('c150.profile')}</h2>
      <p className="muted small">{t('c150.profileBasis', { n: profile.games, per: profile.perGame })}</p>
      <p className="small" data-testid="mistake-trend" data-trend={profile.trend}>
        {t(`c150.trendAll.${profile.trend}`)}
      </p>
      {profile.categories.length === 0 ? (
        <p className="muted">{t('c150.noMistakes')}</p>
      ) : (
        <ul className="mistake-list">
          {profile.categories.slice(0, 6).map((c) => (
            <CategoryRow key={c.category} c={c} max={profile.categories[0].count} />
          ))}
        </ul>
      )}

      <h3>{t('c150.phases')}</h3>
      <div className="phase-bars">
        {PHASES.map((p) => (
          <div key={p} className="phase-bar" data-testid={`mistake-phase-${p}`}>
            <span className="muted small">{t(`rep.phase.${p}` as TKey)}</span>
            <div className="meter">
              <div style={{ width: `${(profile.phases[p] / maxPhase) * 100}%` }} />
            </div>
            <strong>{profile.phases[p]}</strong>
          </div>
        ))}
      </div>
      <p className="muted small">{t('c150.cls', profile.classes)}</p>

      {profile.series.length >= 3 && (
        <>
          <h3>{t('c150.series')}</h3>
          <div className="mistake-series" data-testid="mistake-series">
            {profile.series.map((s) => (
              <span key={s.gameId} title={String(s.count)} style={{ height: `${8 + (s.count / maxSeries) * 48}px` }} />
            ))}
          </div>
        </>
      )}

      {profile.weakThemes.length > 0 && (
        <>
          <h3>{t('c150.weakThemes')}</h3>
          <ul className="plan-list">
            {profile.weakThemes.map((w) => (
              <li key={w.theme}>
                <span className="grow">{themeName(w.theme, lang)}</span>
                <span className="muted small">{t('c150.themeLine', { rate: w.rate, n: w.attempts })}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

function CategoryRow({ c, max }: { c: CategoryStat; max: number }): React.JSX.Element {
  const t = useT()
  const nav = useNavigate()
  const ex = c.examples[0]
  return (
    <li className="mistake-row" data-testid="mistake-cat" data-cat={c.category} data-count={c.count}>
      <div className="row between">
        <strong>{t(`c150.cat.${c.category}` as TKey)}</strong>
        <span className={`trend trend-${c.trend}`}>{t(`c150.trend.${c.trend}`)}</span>
      </div>
      <div className="meter">
        <div style={{ width: `${Math.max(6, (c.count / Math.max(1, max)) * 100)}%` }} />
      </div>
      <div className="row between">
        <span className="muted small">{t('c150.catLine', { games: c.games, count: c.count })}</span>
        <span className="row gap">
          <button className="btn small primary" onClick={() => nav(`/puzzles/train?theme=${c.theme}&session=6&lesson=${c.lesson}`)} data-testid="mistake-train">
            {t('c150.train')}
          </button>
          <button className="btn small" onClick={() => nav(`/lessons/${c.lesson}`)} data-testid="mistake-lesson">
            {t('c150.lesson')}
          </button>
          {ex && (
            <button className="btn small ghost" onClick={() => nav(`/review/${ex.gameId}?ply=${ex.ply + 1}`)} data-testid="mistake-example">
              {t('c150.example')}
            </button>
          )}
        </span>
      </div>
    </li>
  )
}
