import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { searchGlossary } from '@shared/data/glossary'
import { Icon } from '@/components/Icon'
import { useLang, useT } from '@/i18n'

/** Satranç terimleri sözlüğü: Türkçe/İngilizce arama. */
export function GlossaryScreen(): React.JSX.Element {
  const t = useT()
  const lang = useLang()
  const [query, setQuery] = useState('')
  const items = useMemo(() => searchGlossary(query, lang), [query, lang])
  return (
    <div className="page" data-testid="glossary-screen" data-count={items.length}>
      <header className="page-head">
        <div>
          <h1>{t('tool.glossary')}</h1>
          <p className="muted">{t('gloss.count', { n: items.length })}</p>
        </div>
        <Link className="btn" to="/tools" data-testid="tool-back">
          <Icon name="prev" size={18} /> {t('tool.back')}
        </Link>
      </header>
      <input className="input" placeholder={t('gloss.search')} value={query} onChange={(e) => setQuery(e.target.value)} autoFocus data-testid="gloss-search" />
      {items.length === 0 && (
        <p className="muted" data-testid="gloss-empty">
          {t('gloss.empty')}
        </p>
      )}
      <dl className="glossary" data-testid="gloss-list">
        {items.map((g) => (
          <div key={g.term} className="gloss-item" data-testid="gloss-item">
            <dt>
              {g.term} {g.en !== g.term && <span className="muted small">· {g.en}</span>}
            </dt>
            <dd>{g.def}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
