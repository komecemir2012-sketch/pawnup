import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { LESSONS as LESSONS_TR, LEVEL_INFO as LEVEL_INFO_TR } from '@shared/data/lessons'
import { levelProgress, nextLesson, type Lesson, type LessonLevel } from '@shared/lessons'
import { Icon } from '@/components/Icon'
import { useLocalized, useT } from '@/i18n'
import { loadLessonProgress, type ProgressMap } from './progress'

const LEVELS: LessonLevel[] = [1, 2, 3, 4]
const norm = (s: string): string => s.toLocaleLowerCase('tr')

/** Dersler ana sayfası: rehberli yol (sıralı) ve kütüphane (aranabilir) görünümleri, seviye rozetleri. */
export function LessonsHub(): React.JSX.Element {
  const t = useT()
  const nav = useNavigate()
  const LESSONS = useLocalized(LESSONS_TR)
  const LEVEL_INFO = useLocalized(LEVEL_INFO_TR)
  const [progress, setProgress] = useState<ProgressMap | null>(null)
  const [view, setView] = useState<'path' | 'library'>('path')
  const [query, setQuery] = useState('')
  const [level, setLevel] = useState<LessonLevel | 0>(0)

  useEffect(() => {
    void loadLessonProgress().then(setProgress)
  }, [])

  const p = progress ?? {}
  const upNext = nextLesson(LESSONS, p)
  const doneCount = LESSONS.filter((l) => p[l.id]?.done).length

  const filtered = useMemo(() => {
    const q = norm(query.trim())
    return LESSONS.filter((l) => (level === 0 || l.level === level) && (!q || norm(l.title + ' ' + l.summary).includes(q)))
  }, [query, level, LESSONS])

  const card = (l: Lesson, order?: number): React.JSX.Element => {
    const pr = p[l.id]
    return (
      <button
        key={l.id}
        className={`card action lesson-card ${pr?.done ? 'done' : ''} ${upNext?.id === l.id ? 'up-next' : ''}`}
        onClick={() => nav(`/lessons/${l.id}`)}
        data-testid={`lesson-${l.id}`}
        data-done={pr?.done ? '1' : '0'}
      >
        <span className="lesson-num">{pr?.done ? <Icon name="check" size={18} /> : (order ?? l.level)}</span>
        <div className="grow">
          <div className="action-title">{l.title}</div>
          <div className="muted small">{l.summary}</div>
          <div className="muted small">
            {t('les.minutes', { n: l.minutes })}
            {pr ? ` · ${t('les.best', { n: pr.best })}` : ''}
          </div>
        </div>
        {upNext?.id === l.id && <span className="badge">{t('les.nextUp')}</span>}
      </button>
    )
  }

  return (
    <div className="page" data-testid="lessons-hub" data-ready={progress ? '1' : '0'} data-done={doneCount} data-total={LESSONS.length}>
      <header className="page-head">
        <div>
          <h1>{t('nav.lessons')}</h1>
          <p className="muted">{t('les.subtitle')}</p>
        </div>
        <div className="row gap">
          <div className="segmented">
            <button className={view === 'path' ? 'active' : ''} onClick={() => setView('path')} data-testid="les-view-path">
              {t('les.viewPath')}
            </button>
            <button className={view === 'library' ? 'active' : ''} onClick={() => setView('library')} data-testid="les-view-library">
              {t('les.viewLibrary')}
            </button>
          </div>
          {upNext ? (
            <Link className="btn primary" to={`/lessons/${upNext.id}`} data-testid="les-continue">
              <Icon name="play" size={18} /> {doneCount === 0 ? t('les.start') : t('les.continue')}
            </Link>
          ) : null}
        </div>
      </header>

      <div className="badge-row" data-testid="les-badges">
        {LEVELS.map((lv) => {
          const lp = levelProgress(LESSONS, p, lv)
          return (
            <div key={lv} className={`level-badge ${lp.complete ? 'earned' : ''}`} data-testid={`badge-${lv}`} data-earned={lp.complete ? '1' : '0'}>
              <span className="level-badge-icon">
                <Icon name={lp.complete ? 'check' : 'target'} size={20} />
              </span>
              <div>
                <strong>{LEVEL_INFO[lv].badge}</strong>
                <div className="muted small">{lp.complete ? t('les.badgeEarned') : t('les.levelProgress', { done: lp.done, total: lp.total })}</div>
              </div>
            </div>
          )
        })}
      </div>

      {!upNext && progress && (
        <div className="status-box ok" data-testid="les-all-done">
          {t('les.allDone')}
        </div>
      )}

      {view === 'path' ? (
        LEVELS.map((lv) => {
          const lp = levelProgress(LESSONS, p, lv)
          const info = LEVEL_INFO[lv]
          let order = 0
          return (
            <section key={lv} data-testid={`level-${lv}`} data-done={lp.done} data-complete={lp.complete ? '1' : '0'}>
              <div className="level-head">
                <h2 className="section-title">
                  {t('les.level', { n: lv })} · {info.name}
                </h2>
                <span className="chip tiny">{info.range}</span>
                <span className="muted small grow">{info.desc}</span>
                <span className="muted small">{t('les.levelProgress', { done: lp.done, total: lp.total })}</span>
              </div>
              <div className="progress">
                <div className="progress-fill" style={{ width: `${lp.total ? (lp.done / lp.total) * 100 : 0}%` }} />
              </div>
              <div className="mode-grid">{LESSONS.filter((l) => l.level === lv).map((l) => card(l, ++order))}</div>
            </section>
          )
        })
      ) : (
        <section data-testid="les-library">
          <div className="row gap wrap">
            <input className="input grow" placeholder={t('les.search')} value={query} onChange={(e) => setQuery(e.target.value)} data-testid="les-search" />
            <div className="segmented small">
              <button className={level === 0 ? 'active' : ''} onClick={() => setLevel(0)} data-testid="les-level-0">
                {t('les.allLevels')}
              </button>
              {LEVELS.map((lv) => (
                <button key={lv} className={level === lv ? 'active' : ''} onClick={() => setLevel(lv)} data-testid={`les-level-${lv}`}>
                  {lv}
                </button>
              ))}
            </div>
          </div>
          {filtered.length === 0 && (
            <p className="muted" data-testid="les-no-results">
              {t('les.noResults')}
            </p>
          )}
          <div className="mode-grid" data-testid="les-list" data-count={filtered.length}>
            {filtered.map((l) => card(l))}
          </div>
        </section>
      )}
    </div>
  )
}
