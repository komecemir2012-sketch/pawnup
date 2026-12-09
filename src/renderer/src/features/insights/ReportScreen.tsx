import { useNavigate } from 'react-router-dom'
import { weaknessReport, type Finding, type Strength } from '@shared/report'
import { Icon } from '@/components/Icon'
import { themeName } from '@/features/puzzles/themes'
import { useT, type TKey } from '@/i18n'
import { useSettings } from '@/store/settings'
import { useStats } from './statsData'

/** Zayıf yön raporu: öncelik sırasına dizilmiş bulgular, her biri için "Çalış" düğmesi. */
export function ReportScreen(): React.JSX.Element {
  const t = useT()
  const nav = useNavigate()
  const lang = useSettings((s) => s.language)
  const { data } = useStats()
  if (!data) return <div className="page" data-testid="report-screen" data-ready="0" />
  const rep = weaknessReport(data.raw)

  const phase = (p?: string): string => t(`rep.phase.${p ?? 'opening'}` as TKey)
  const color = (c?: 'w' | 'b'): string => t(c === 'b' ? 'rep.black' : 'rep.white')

  const title = (f: Finding): string => {
    switch (f.kind) {
      case 'theme':
        return t('rep.f.theme', { theme: themeName(f.theme ?? '', lang) })
      case 'phase':
        return t('rep.f.phase', { phase: phase(f.phase) })
      case 'color':
        return t('rep.f.color', { color: color(f.color) })
      case 'opening':
        return t('rep.f.opening', { opening: f.opening ?? '' })
      default:
        return t(`rep.f.${f.kind}` as TKey)
    }
  }
  const desc = (f: Finding): string =>
    t(`rep.f.${f.kind}Desc` as TKey, { v: f.value ?? 0, o: f.other ?? 0, n: f.count ?? 0 })

  const strength = (s: Strength): string => {
    switch (s.kind) {
      case 'theme':
        return t('rep.s.theme', { theme: themeName(s.theme ?? '', lang), v: s.value })
      case 'phase':
        return t('rep.s.phase', { phase: phase(s.phase), v: s.value })
      case 'opening':
        return t('rep.s.opening', { opening: s.opening ?? '', v: s.value })
      case 'color':
        return t('rep.s.color', { color: color(s.color), v: s.value })
    }
  }

  // ölçü çubuğu yalnızca yüzde değeri olan bulgularda
  const meter = (f: Finding): React.JSX.Element | null => {
    if (f.value === undefined || f.kind === 'unreviewed' || f.kind === 'due') return null
    const cls = f.value < 45 ? 'bad' : f.value < 65 ? 'mid' : ''
    return (
      <div className={`meter ${cls}`}>
        <div style={{ width: `${Math.max(3, Math.min(100, f.value))}%` }} />
      </div>
    )
  }

  return (
    <div className="page" data-testid="report-screen" data-ready="1" data-findings={rep.findings.length}>
      <header className="page-head">
        <div>
          <div className="eyebrow">{t('navg.progress')}</div>
          <h1>{t('rep.title')}</h1>
          <p className="muted">{t('rep.subtitle')}</p>
        </div>
        <button className="btn" onClick={() => nav('/insights')}>
          <Icon name="insights" size={16} /> {t('nav.insights')}
        </button>
      </header>

      <div className="report-summary">
        <div className="card">
          <div className="stat-label">{t('rep.basisGames')}</div>
          <div className="stat-value" data-testid="rep-games">{rep.basis.games}</div>
        </div>
        <div className="card">
          <div className="stat-label">{t('rep.basisReviewed')}</div>
          <div className="stat-value">{rep.basis.reviewed}</div>
        </div>
        <div className="card">
          <div className="stat-label">{t('rep.basisPuzzles')}</div>
          <div className="stat-value">{rep.basis.puzzles}</div>
        </div>
      </div>

      {!rep.enough && (
        <div className="card" style={{ marginBottom: 16 }} data-testid="rep-not-enough">
          <div className="row gap">
            <Icon name="alert" size={18} />
            <span className="muted">{t('rep.notEnough')}</span>
          </div>
        </div>
      )}

      <h2 className="section-title">{t('rep.findings')}</h2>
      {rep.findings.length === 0 ? (
        <p className="muted" data-testid="rep-none">{t('rep.none')}</p>
      ) : (
        <div data-testid="rep-findings">
          {rep.findings.map((f, i) => (
            <div key={`${f.kind}-${i}`} className={`card finding sev-${f.severity}`} data-testid={`finding-${f.kind}`}>
              <span className="sev" />
              <div>
                <div className="row gap">
                  <h3>{title(f)}</h3>
                  <span className="badge">{t(`rep.sev.${f.severity}` as TKey)}</span>
                </div>
                <p>{desc(f)}</p>
                {meter(f)}
              </div>
              <button className="btn primary small" onClick={() => nav(f.route)} data-testid={`finding-go-${i}`}>
                {t('rep.practice')}
              </button>
            </div>
          ))}
        </div>
      )}

      <h2 className="section-title" style={{ marginTop: 28 }}>{t('rep.strengths')}</h2>
      {rep.strengths.length === 0 ? (
        <p className="muted">{t('rep.noStrengths')}</p>
      ) : (
        <div data-testid="rep-strengths">
          {rep.strengths.map((s, i) => (
            <div key={`${s.kind}-${i}`} className="card finding good">
              <span className="sev" />
              <div className="row gap">
                <Icon name="check" size={16} />
                <strong>{strength(s)}</strong>
              </div>
              <span />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
