import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { COURSE_GROUPS as COURSE_GROUPS_TR, OPENING_COURSES as OPENING_COURSES_TR, searchCourses, type CourseGroup, type OpeningCourse } from '@shared/data/courses'
import { Icon } from '@/components/Icon'
import { useLang, useLocalized, useT, type TKey } from '@/i18n'
import { addPack } from './repStore'

type ColorFilter = 'all' | 'w' | 'b'

/**
 * Açılış kütüphanesi: arama + renk/grup süzgeci + kurs kartları. "Öğren" kursu (gerekirse) repertuvara
 * ekler ve doğrudan öğrenme moduna götürür.
 * `owned`: kurs kimliği → kullanıcının o kurstan oluşturduğu repertuvarın kimliği.
 */
export function CourseLibrary({ owned, ready }: { owned: Map<string, number>; ready: boolean }): React.JSX.Element {
  const t = useT()
  const nav = useNavigate()
  const lang = useLang()
  const OPENING_COURSES = useLocalized(OPENING_COURSES_TR)
  const COURSE_GROUPS = useLocalized(COURSE_GROUPS_TR)
  const [query, setQuery] = useState('')
  const [color, setColor] = useState<ColorFilter>('all')
  const [group, setGroup] = useState<CourseGroup | 'all'>('all')
  const [busy, setBusy] = useState<string | null>(null)

  const results = useMemo(() => {
    // Türkçe adla da aranabilsin: iki listedeki eşleşmeler birleştirilir
    const hit = new Set([...searchCourses(OPENING_COURSES_TR, query), ...searchCourses(OPENING_COURSES, query)].map((c) => c.id))
    let list = OPENING_COURSES.filter((c) => hit.has(c.id))
    if (color !== 'all') list = list.filter((c) => c.color === color)
    if (group !== 'all') list = list.filter((c) => c.group === group)
    return list
  }, [query, color, group, OPENING_COURSES])

  const filtering = query.trim() !== '' || color !== 'all' || group !== 'all'

  const learn = async (c: OpeningCourse): Promise<void> => {
    if (busy) return
    let id = owned.get(c.id) ?? null
    if (id == null) {
      setBusy(c.id)
      try {
        id = await addPack(c.id)
      } finally {
        setBusy(null)
      }
    }
    if (id != null) nav(`/openings/rep/${id}/train?mode=learn`)
  }

  const card = (c: OpeningCourse): React.JSX.Element => {
    const repId = owned.get(c.id)
    return (
      <div key={c.id} className="card pack-card course-card" data-testid={`course-${c.id}`}>
        <div className="row gap">
          <span className={`color-dot ${c.color}`} title={c.color === 'w' ? t('play.white') : t('play.black')} />
          <strong className="grow">{c.name}</strong>
          <span className="chip tiny mono">{c.eco}</span>
        </div>
        {(lang === 'tr' || c.en !== c.name) && <div className="muted tiny-text">{c.en}</div>}
        <p className="muted small">{c.desc}</p>
        <div className="row between gap">
          <span className="muted small">
            {t(`op.level.${c.level}` as TKey)} · {t('op.packLines', { n: c.lines.length })}
            {repId != null && <> · ✓ {t('op.courseOwned')}</>}
          </span>
          <div className="row gap">
            {repId != null && (
              <button className="btn small" onClick={() => nav(`/openings/rep/${repId}`)} data-testid={`course-open-${c.id}`}>
                {t('op.courseOpen')}
              </button>
            )}
            <button
              className="btn small primary"
              disabled={!ready || busy !== null}
              onClick={() => void learn(c)}
              data-testid={`course-learn-${c.id}`}
            >
              {t('op.courseLearn')}
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <section data-testid="course-library">
      <h2 className="section-title">{t('op.library')}</h2>
      <p className="muted small">{t('op.libraryHelp', { n: OPENING_COURSES.length })}</p>
      <div className="course-filters">
        <label className="search-box">
          <Icon name="analysis" size={18} />
          <input
            className="input"
            type="search"
            value={query}
            placeholder={t('op.search')}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setQuery('')
            }}
            data-testid="op-search"
          />
        </label>
        <div className="segmented small">
          {(['all', 'w', 'b'] as const).map((c) => (
            <button key={c} className={color === c ? 'active' : ''} onClick={() => setColor(c)} data-testid={`op-color-${c}`}>
              {t(c === 'all' ? 'op.filterAll' : c === 'w' ? 'op.filterWhite' : 'op.filterBlack')}
            </button>
          ))}
        </div>
      </div>
      <div className="row gap wrap course-groups">
        <button className={`chip small-chip${group === 'all' ? ' selected' : ''}`} onClick={() => setGroup('all')} data-testid="op-group-all">
          {t('op.allGroups')}
        </button>
        {COURSE_GROUPS.map((g) => (
          <button
            key={g.id}
            className={`chip small-chip${group === g.id ? ' selected' : ''}`}
            onClick={() => setGroup(g.id)}
            data-testid={`op-group-${g.id}`}
          >
            {g.name}
          </button>
        ))}
      </div>

      {filtering && (
        <p className="muted small" data-testid="op-results" data-count={results.length}>
          {t('op.results', { n: results.length })}
        </p>
      )}
      {results.length === 0 && (
        <div className="card center" data-testid="op-no-results">
          <p className="muted">{t('op.libNoResults')}</p>
        </div>
      )}

      {filtering ? (
        <div className="mode-grid">{results.map(card)}</div>
      ) : (
        COURSE_GROUPS.map((g) => {
          const list = results.filter((c) => c.group === g.id)
          return (
            <div key={g.id} className="course-group">
              <h3 className="course-group-title">
                {g.name} <span className="muted small">({list.length})</span>
              </h3>
              <div className="mode-grid">{list.map(card)}</div>
            </div>
          )
        })
      )}
    </section>
  )
}
