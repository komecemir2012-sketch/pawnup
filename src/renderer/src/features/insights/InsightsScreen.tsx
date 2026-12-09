import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { RatingKind } from '@shared/api'
import {
  badgeStates,
  colorStats,
  dayOf,
  GOAL_LIMITS,
  goalProgress,
  isActiveDay,
  openingStats,
  PHASES,
  phaseStats,
  streaks,
  timeControlStats,
  weakThemes,
  weeklySummary,
  type DailyGoal,
  type GameTally
} from '@shared/insights'
import { Icon } from '@/components/Icon'
import { Modal } from '@/components/Modal'
import { themeName } from '@/features/puzzles/themes'
import { tx } from '@shared/i18n/content'
import { LOCALE, useT } from '@/i18n'
import { useSettings } from '@/store/settings'
import { DailyPlanCard } from './DailyPlanCard'
import { RatingChart } from './RatingChart'
import { useStats } from './statsData'

const signed = (n: number): string => (n > 0 ? `+${n}` : `${n}`)

/** Galibiyet / beraberlik / mağlubiyet oranı çubuğu. */
function WdlBar({ r }: { r: GameTally }): React.JSX.Element {
  if (r.games === 0) return <div className="wdl-bar empty" />
  const pct = (n: number): string => `${(n / r.games) * 100}%`
  return (
    <div className="wdl-bar" title={`${r.win} / ${r.draw} / ${r.loss}`}>
      <span className="w" style={{ width: pct(r.win) }} />
      <span className="d" style={{ width: pct(r.draw) }} />
      <span className="l" style={{ width: pct(r.loss) }} />
    </div>
  )
}

/** İstatistik: puanlar, seri, günlük hedef ve plan, haftalık özet, oyun kırılımları, zayıf temalar, rozetler. */
export function InsightsScreen(): React.JSX.Element {
  const t = useT()
  const nav = useNavigate()
  const lang = useSettings((s) => s.language)
  const { data, saveGoal } = useStats()
  const [chartKind, setChartKind] = useState<RatingKind>('game')
  const [goalDraft, setGoalDraft] = useState<DailyGoal | null>(null)

  const view = useMemo(() => {
    if (!data) return null
    const { raw, goal, badgeCtx } = data
    return {
      streak: streaks(raw.days, raw.today),
      goal: goalProgress(goal, dayOf(raw, raw.today)),
      week: weeklySummary(raw),
      colors: colorStats(raw.games),
      phases: phaseStats(raw.games),
      times: timeControlStats(raw.games),
      openings: openingStats(raw.games),
      weak: weakThemes(raw.themes),
      badges: badgeStates(raw, badgeCtx)
    }
  }, [data])

  if (!data || !view) return <div className="page" data-testid="insights-screen" data-ready="0" />
  const { raw } = data
  const { streak, goal, week, colors, phases, times, openings, weak, badges } = view
  const history = raw.ratingHistory[chartKind]
  const earned = badges.filter((b) => b.earned).length
  const maxDay = Math.max(1, ...week.days.map((d) => d.puzzles + d.games + d.lessons + d.openings + d.endgames + d.tools))
  const hasPhases = PHASES.some((p) => phases.phases[p].accuracy !== null)

  return (
    <div
      className="page"
      data-testid="insights-screen"
      data-ready="1"
      data-games={raw.games.length}
      data-streak={streak.current}
      data-goal={goal.pct}
      data-badges={earned}
    >
      <header className="page-head">
        <div>
          <h1>{t('nav.insights')}</h1>
          <p className="muted">{t('ins.subtitle')}</p>
        </div>
      </header>

      <div className="stat-row">
        <div className="card stat">
          <div className="stat-label">{t('ins.gameRating')}</div>
          <div className="stat-value" data-testid="ins-game-rating">
            {Math.round(raw.ratings.game.rating)}
          </div>
          <div className="muted small">{t('ins.count', { n: raw.ratings.game.count })}</div>
        </div>
        <div className="card stat">
          <div className="stat-label">{t('ins.puzzleRating')}</div>
          <div className="stat-value" data-testid="ins-puzzle-rating">
            {Math.round(raw.ratings.puzzle.rating)}
          </div>
          <div className="muted small">{t('ins.count', { n: raw.ratings.puzzle.count })}</div>
        </div>
        <div className="card stat" data-testid="ins-streak">
          <div className="stat-label">{t('ins.streak')}</div>
          <div className="stat-value">
            <Icon name="bolt" size={22} className={streak.activeToday ? 'accent' : 'muted'} /> {t('ins.streakDays', { n: streak.current })}
          </div>
          <div className="muted small">
            {t('ins.streakBest', { n: streak.best })} · {streak.activeToday ? t('ins.streakDone') : t('ins.streakKeep')}
          </div>
        </div>
        <div className="card stat" data-testid="ins-goal">
          <div className="row between">
            <div className="stat-label">{t('ins.goal')}</div>
            <button className="btn ghost small" onClick={() => setGoalDraft({ ...data.goal })} data-testid="goal-edit">
              {t('ins.goalEdit')}
            </button>
          </div>
          <div className="stat-value">%{goal.pct}</div>
          <div className="progress">
            <div className="progress-fill" style={{ width: `${goal.pct}%` }} />
          </div>
          <div className="muted small">
            {goal.met
              ? t('ins.goalMet')
              : goal.items.map((i) => `${t(`ins.goal.${i.kind}`).split(' ')[0]} ${Math.min(i.done, i.target)}/${i.target}`).join(' · ')}
          </div>
        </div>
      </div>

      <DailyPlanCard data={data} />

      <h2 className="section-title">{t('ins.week')}</h2>
      <div className="stat-row" data-testid="ins-week">
        <div className="card stat">
          <div className="stat-label">{t('ins.weekGames')}</div>
          <div className="stat-value" data-testid="week-games">
            {week.week.games}
          </div>
          <div className="muted small">{t('ins.weekRecord', { w: week.week.win, d: week.week.draw, l: week.week.loss })}</div>
          <div className="muted small">{t('ins.weekPrev', { n: week.prev.games })}</div>
        </div>
        <div className="card stat">
          <div className="stat-label">{t('ins.weekPuzzles')}</div>
          <div className="stat-value" data-testid="week-puzzles">
            {week.week.solved}
          </div>
          <div className="muted small">{t('ins.weekOf', { n: week.week.puzzles })}</div>
          <div className="muted small">{t('ins.weekPrev', { n: week.prev.solved })}</div>
        </div>
        <div className="card stat">
          <div className="stat-label">{t('ins.weekRating')}</div>
          <div className="stat-value">{signed(week.week.ratingDelta.game)}</div>
          <div className="muted small">{t('ins.weekRatingBoth', { g: signed(week.week.ratingDelta.game), p: signed(week.week.ratingDelta.puzzle) })}</div>
          <div className="muted small">{week.week.accuracy !== null ? `${t('ins.weekAccuracy')} %${week.week.accuracy}` : ' '}</div>
        </div>
        <div className="card stat">
          <div className="stat-label">{t('ins.weekActive')}</div>
          <div className="stat-value">{week.week.activeDays}/7</div>
          <div className="week-bars">
            {week.days.map((d) => {
              const total = d.puzzles + d.games + d.lessons + d.openings + d.endgames + d.tools
              const [y, m, dd] = d.day.split('-').map(Number)
              return (
                <div key={d.day} className="week-bar" title={`${d.day}: ${total}`}>
                  <span className={isActiveDay(d) ? 'on' : ''} style={{ height: `${Math.max(8, (total / maxDay) * 100)}%` }} />
                  <small>{new Date(y, m - 1, dd).toLocaleDateString(LOCALE[lang], { weekday: 'short' })}</small>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      <div className="row between">
        <h2 className="section-title">{t('ins.ratingChart')}</h2>
        <div className="segmented small">
          <button className={chartKind === 'game' ? 'active' : ''} onClick={() => setChartKind('game')} data-testid="chart-game">
            {t('ins.chartGame')}
          </button>
          <button className={chartKind === 'puzzle' ? 'active' : ''} onClick={() => setChartKind('puzzle')} data-testid="chart-puzzle">
            {t('ins.chartPuzzle')}
          </button>
        </div>
      </div>
      <div className="card">
        {history.length >= 2 ? (
          <RatingChart points={history} />
        ) : (
          <p className="muted" data-testid="chart-empty">
            {t('ins.chartEmpty')}
          </p>
        )}
      </div>

      <h2 className="section-title">{t('ins.games')}</h2>
      {raw.games.length === 0 ? (
        <div className="card">
          <p className="muted" data-testid="games-empty">
            {t('ins.gamesEmpty')}
          </p>
        </div>
      ) : (
        <>
          <div className="grid-2">
            <section className="card">
              <h3>{t('ins.byColor')}</h3>
              {(['w', 'b'] as const).map((c) => (
                <div key={c} className="color-stat" data-testid={`color-${c}`} data-games={colors[c].games} data-score={colors[c].score}>
                  <div className="row between">
                    <strong>
                      <span className={`color-dot ${c}`} /> {c === 'w' ? t('ins.white') : t('ins.black')}
                    </strong>
                    <span className="muted small">
                      {t('ins.colorLine', { games: colors[c].games, score: colors[c].score })}
                      {colors[c].accuracy !== null ? ` · ${t('ins.accuracy', { n: colors[c].accuracy })}` : ''}
                    </span>
                  </div>
                  <WdlBar r={colors[c]} />
                </div>
              ))}
            </section>
            <section className="card" data-testid="ins-phases" data-weakest={phases.weakest ?? ''}>
              <h3>{t('ins.byPhase')}</h3>
              {hasPhases ? (
                <>
                  {PHASES.map((p) => {
                    const acc = phases.phases[p].accuracy
                    return (
                      <div key={p} className={`phase-row ${phases.weakest === p ? 'weak' : ''}`}>
                        <span className="phase-name">{t(`ins.phase.${p}`)}</span>
                        <div className="progress grow">
                          <div className="progress-fill" style={{ width: `${acc ?? 0}%` }} />
                        </div>
                        <span className="phase-val">{acc === null ? '–' : `%${acc}`}</span>
                      </div>
                    )
                  })}
                  {phases.weakest && <p className="muted small">{t('ins.weakestPhase', { phase: t(`ins.phase.${phases.weakest}`) })}</p>}
                </>
              ) : (
                <p className="muted small">{t('ins.phaseEmpty')}</p>
              )}
            </section>
          </div>
          <div className="grid-2">
            <section className="card">
              <h3>{t('ins.byTime')}</h3>
              <table className="data-table" data-testid="ins-times">
                <thead>
                  <tr>
                    <th>{t('ins.col.time')}</th>
                    <th>{t('ins.col.games')}</th>
                    <th>{t('ins.col.record')}</th>
                    <th>{t('ins.col.score')}</th>
                    <th>{t('ins.col.moves')}</th>
                  </tr>
                </thead>
                <tbody>
                  {times.map((x) => (
                    <tr key={x.timeControl}>
                      <td>{x.timeControl === '-' ? '∞' : x.timeControl}</td>
                      <td>{x.games}</td>
                      <td>
                        {x.win} / {x.draw} / {x.loss}
                      </td>
                      <td>{x.score}</td>
                      <td>{x.avgMoves}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
            <section className="card">
              <h3>{t('ins.byOpening')}</h3>
              {openings.length === 0 ? (
                <p className="muted small">{t('ins.noData')}</p>
              ) : (
                <table className="data-table" data-testid="ins-openings">
                  <thead>
                    <tr>
                      <th>{t('ins.col.opening')}</th>
                      <th>{t('ins.col.games')}</th>
                      <th>{t('ins.col.score')}</th>
                      <th>{t('ins.col.accuracy')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {openings.map((o) => (
                      <tr key={o.name}>
                        <td>
                          {o.eco && <span className="eco">{o.eco}</span>} {o.name}
                        </td>
                        <td>{o.games}</td>
                        <td>{o.score}</td>
                        <td>{o.accuracy === null ? '–' : `%${o.accuracy}`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>
        </>
      )}

      <h2 className="section-title">{t('ins.weak')}</h2>
      {weak.length === 0 ? (
        <div className="card">
          <p className="muted" data-testid="weak-empty">
            {t('ins.weakEmpty')}
          </p>
        </div>
      ) : (
        <div className="mode-grid" data-testid="ins-weak">
          {weak.map((w) => (
            <div key={w.theme} className="card weak-card" data-testid={`weak-${w.theme}`} data-rate={w.rate}>
              <strong>{themeName(w.theme, lang)}</strong>
              <div className="progress">
                <div className="progress-fill warn" style={{ width: `${w.rate}%` }} />
              </div>
              <div className="row between">
                <span className="muted small">{t('ins.weakRate', { rate: w.rate, n: w.attempts })}</span>
                <button className="btn small primary" onClick={() => nav(`/puzzles/train?theme=${w.theme}`)} data-testid={`weak-go-${w.theme}`}>
                  {t('ins.practice')}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="row between">
        <h2 className="section-title">{t('ins.badges')}</h2>
        <span className="muted small">{t('ins.badgesEarned', { n: earned, total: badges.length })}</span>
      </div>
      <div className="badge-grid" data-testid="ins-badges">
        {badges.map((b) => (
          <div key={b.id} className={`level-badge ${b.earned ? 'earned' : ''}`} data-testid={`ach-${b.id}`} data-earned={b.earned ? '1' : '0'} title={tx(b.desc, lang)}>
            <span className="level-badge-icon">
              <Icon name={b.earned ? 'check' : 'target'} size={20} />
            </span>
            <div className="grow">
              <strong>{tx(b.name, lang)}</strong>
              <div className="muted small">{tx(b.desc, lang)}</div>
              {!b.earned && b.target > 1 && (
                <div className="muted small">
                  {b.current}/{b.target}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {goalDraft && (
        <Modal title={t('ins.goalEdit')} onClose={() => setGoalDraft(null)}>
          {(Object.keys(GOAL_LIMITS) as (keyof DailyGoal)[]).map((k) => (
            <label key={k} className="field">
              <span>{t(`ins.goal.${k}`)}</span>
              <input
                className="input"
                type="number"
                min={GOAL_LIMITS[k][0]}
                max={GOAL_LIMITS[k][1]}
                value={goalDraft[k]}
                onChange={(e) => setGoalDraft({ ...goalDraft, [k]: Number(e.target.value) })}
                data-testid={`goal-${k}`}
              />
            </label>
          ))}
          <p className="muted small">{t('ins.goalHelp')}</p>
          <div className="row gap end">
            <button className="btn" onClick={() => setGoalDraft(null)}>
              {t('common.cancel')}
            </button>
            <button
              className="btn primary"
              onClick={() => {
                void saveGoal(goalDraft).then(() => setGoalDraft(null))
              }}
              data-testid="goal-save"
            >
              {t('ins.goalSave')}
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
