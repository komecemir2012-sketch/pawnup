import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { DRILL_GROUPS as DRILL_GROUPS_TR, ENDGAME_DRILLS as ENDGAME_DRILLS_TR } from '@shared/data/endgames'
import { drillKey, type DrillProgress } from '@shared/endgame'
import { Icon } from '@/components/Icon'
import { useLocalized, useT } from '@/i18n'
import { api } from '@/lib/api'

/** Oyun sonu alıştırmaları listesi (gruplu), kayıtlı sonuçlarla. */
export function EndgamesHub(): React.JSX.Element {
  const t = useT()
  const ENDGAME_DRILLS = useLocalized(ENDGAME_DRILLS_TR)
  const DRILL_GROUPS = useLocalized(DRILL_GROUPS_TR)
  const nav = useNavigate()
  const [progress, setProgress] = useState<Record<string, DrillProgress | undefined> | null>(null)

  useEffect(() => {
    void api()
      .store.all('endgame:')
      .then((all) => {
        const out: Record<string, DrillProgress | undefined> = {}
        for (const d of ENDGAME_DRILLS) out[d.id] = all[drillKey(d.id)] as DrillProgress | undefined
        setProgress(out)
      })
  }, [])

  const p = progress ?? {}
  const solved = ENDGAME_DRILLS.filter((d) => (p[d.id]?.wins ?? 0) > 0).length

  return (
    <div className="page" data-testid="endgames-hub" data-ready={progress ? '1' : '0'} data-solved={solved} data-total={ENDGAME_DRILLS.length}>
      <header className="page-head">
        <div>
          <h1>{t('nav.endgames')}</h1>
          <p className="muted">{t('eg.subtitle')}</p>
        </div>
        <span className="badge">
          {solved}/{ENDGAME_DRILLS.length}
        </span>
      </header>
      {DRILL_GROUPS.map((g) => (
        <section key={g.id}>
          <h2 className="section-title">{g.name}</h2>
          <div className="mode-grid">
            {ENDGAME_DRILLS.filter((d) => d.group === g.id).map((d) => {
              const pr = p[d.id]
              const done = (pr?.wins ?? 0) > 0
              return (
                <button
                  key={d.id}
                  className={`card action lesson-card ${done ? 'done' : ''}`}
                  onClick={() => nav(`/endgames/${d.id}`)}
                  data-testid={`eg-${d.id}`}
                  data-done={done ? '1' : '0'}
                >
                  <span className="lesson-num">{done ? <Icon name="check" size={18} /> : d.level}</span>
                  <div className="grow">
                    <div className="action-title">{d.title}</div>
                    <div className="muted small">{d.desc}</div>
                    <div className="row gap small">
                      <span className={`chip tiny goal-${d.goal}`}>{d.goal === 'win' ? t('eg.goalWin') : t('eg.goalDraw')}</span>
                      <span className="muted">{d.side === 'w' ? t('eg.asWhite') : t('eg.asBlack')}</span>
                      {pr && <span className="muted">· {t('eg.attempts', { wins: pr.wins, attempts: pr.attempts })}</span>}
                      {pr?.best != null && <span className="muted">· {t('eg.best', { n: pr.best })}</span>}
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
