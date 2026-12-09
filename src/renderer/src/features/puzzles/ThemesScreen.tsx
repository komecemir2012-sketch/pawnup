import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '@/components/Icon'
import { LOCALE, useLang, useT, type TKey } from '@/i18n'
import { NoPuzzleData, PanelHead } from './PuzzleLayout'
import { usePuzzleMeta } from './puzzleStore'
import { THEME_GROUPS, openingName, themeDesc, themeGroup, themeName, type ThemeGroup } from './themes'

const MAX_OPENINGS = 60

export function ThemesScreen(): React.JSX.Element {
  const t = useT()
  const lang = useLang()
  const nav = useNavigate()
  const { status, refresh } = usePuzzleMeta()
  const [theme, setTheme] = useState<string | null>(null)
  const [opening, setOpening] = useState<string | null>(null)
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (!status) void refresh()
  }, [status, refresh])

  const groups = useMemo(() => {
    const map = new Map<ThemeGroup, { name: string; count: number }[]>()
    for (const th of status?.themes ?? []) {
      const g = themeGroup(th.name)
      if (!map.has(g)) map.set(g, [])
      map.get(g)!.push(th)
    }
    for (const list of map.values()) list.sort((a, b) => themeName(a.name, lang).localeCompare(themeName(b.name, lang), lang))
    return map
  }, [status, lang])

  const openings = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = status?.openings ?? []
    return (q ? list.filter((o) => openingName(o.name).toLowerCase().includes(q)) : list).slice(0, MAX_OPENINGS)
  }, [status, query])

  if (status && !status.available) return <NoPuzzleData />

  const start = (): void => {
    const p = new URLSearchParams()
    if (theme) p.set('theme', theme)
    if (opening) p.set('opening', opening)
    nav(theme || opening ? `/puzzles/train?${p.toString()}` : '/puzzles/rated')
  }

  return (
    <div className="page themes-page" data-testid="themes-screen">
      <div className="themes-layout">
        <div className="themes-main">
          <PanelHead title={t('puz.mode.themes')} />
          {THEME_GROUPS.map((g) =>
            groups.get(g)?.length ? (
              <section key={g} className="theme-group">
                <h3>{t(`puz.themes.groups.${g}` as TKey)}</h3>
                <div className="theme-grid">
                  {groups.get(g)!.map((th) => (
                    <button
                      key={th.name}
                      className={`theme-card ${theme === th.name ? 'active' : ''}`}
                      onClick={() => setTheme(theme === th.name ? null : th.name)}
                      title={themeDesc(th.name, lang) ?? undefined}
                      data-testid={`theme-${th.name}`}
                    >
                      <strong>{themeName(th.name, lang)}</strong>
                      <span className="muted small">{th.count.toLocaleString(LOCALE[lang])}</span>
                    </button>
                  ))}
                </div>
              </section>
            ) : null
          )}
        </div>

        <aside className="card themes-side">
          <h3>{t('puz.themes.opening')}</h3>
          <input
            className="input"
            placeholder={t('puz.themes.searchOpening')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            data-testid="opening-search"
          />
          <div className="opening-list">
            <button className={`opening-item ${opening === null ? 'active' : ''}`} onClick={() => setOpening(null)}>
              <span className="grow">{t('puz.themes.anyOpening')}</span>
            </button>
            {openings.map((o) => (
              <button
                key={o.name}
                className={`opening-item ${opening === o.name ? 'active' : ''}`}
                onClick={() => setOpening(o.name)}
                data-testid={`opening-${o.name}`}
              >
                <span className="grow">{openingName(o.name)}</span>
                <span className="muted small">{o.count.toLocaleString(LOCALE[lang])}</span>
              </button>
            ))}
          </div>
          <div className="themes-selection">
            {theme ? (
              <>
                <strong>{themeName(theme, lang)}</strong>
                {themeDesc(theme, lang) && <p className="muted small">{themeDesc(theme, lang)}</p>}
              </>
            ) : (
              <p className="muted small">{t('puz.themes.noTheme')}</p>
            )}
            {opening && <p className="small">{openingName(opening)}</p>}
          </div>
          <button className="btn primary big" onClick={start} data-testid="themes-start">
            {t('puz.themes.start')} <Icon name="next" size={18} />
          </button>
        </aside>
      </div>
    </div>
  )
}
