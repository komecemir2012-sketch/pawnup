import { useEffect, useState } from 'react'
import type { AppInfo } from '@shared/api'
import { getPlayEngine } from '@/engine/engines'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { playSound } from '@/lib/sound'
import { BOARD_THEMES, PIECE_SETS, useSettings } from '@/store/settings'

const ANIM_OPTIONS = [
  { ms: 0, key: 'settings.animOff' },
  { ms: 120, key: 'settings.animFast' },
  { ms: 200, key: 'settings.animNormal' },
  { ms: 350, key: 'settings.animSlow' }
] as const

export function SettingsScreen(): React.JSX.Element {
  const t = useT()
  const s = useSettings()
  const [info, setInfo] = useState<AppInfo | null>(null)
  const [engineName, setEngineName] = useState<string>('…')

  useEffect(() => {
    void api().app.info().then(setInfo)
    const engine = getPlayEngine()
    void engine.ready.then(() => setEngineName(engine.name)).catch(() => setEngineName('—'))
  }, [])

  return (
    <div className="page narrow settings">
      <h1>{t('settings.title')}</h1>

      <section className="card">
        <h2>{t('settings.profile')}</h2>
        <label className="field">
          <span>{t('settings.playerName')}</span>
          <input value={s.playerName} maxLength={40} onChange={(e) => s.set('playerName', e.target.value)} data-testid="player-name" />
        </label>
        <div className="setting-row">
          <span>{t('settings.language')}</span>
          <div className="segmented small">
            <button className={s.language === 'tr' ? 'active' : ''} onClick={() => s.set('language', 'tr')} data-testid="lang-tr">
              Türkçe
            </button>
            <button className={s.language === 'en' ? 'active' : ''} onClick={() => s.set('language', 'en')} data-testid="lang-en">
              English
            </button>
          </div>
        </div>
      </section>

      <section className="card">
        <h2>{t('settings.appearance')}</h2>
        <div className="setting-row">
          <span>{t('settings.theme')}</span>
          <div className="segmented small">
            <button className={s.theme === 'dark' ? 'active' : ''} onClick={() => s.set('theme', 'dark')}>
              {t('settings.themeDark')}
            </button>
            <button className={s.theme === 'light' ? 'active' : ''} onClick={() => s.set('theme', 'light')} data-testid="theme-light">
              {t('settings.themeLight')}
            </button>
          </div>
        </div>
        <div className="setting-row">
          <span>{t('settings.boardTheme')}</span>
          <div className="swatches">
            {BOARD_THEMES.map((b) => (
              <button
                key={b}
                className={`swatch board-theme-${b} ${s.boardTheme === b ? 'selected' : ''}`}
                onClick={() => s.set('boardTheme', b)}
                title={t(`board.${b}`)}
                aria-label={t(`board.${b}`)}
              >
                <span />
                <span />
                <span />
                <span />
              </button>
            ))}
          </div>
        </div>
        <div className="setting-row">
          <span>{t('settings.pieceSet')}</span>
          <div className="row gap">
            {PIECE_SETS.map((p) => (
              <button key={p} className={`chip ${s.pieceSet === p ? 'selected' : ''}`} onClick={() => s.set('pieceSet', p)}>
                <span className="pc mini knight white" /> {p}
              </button>
            ))}
          </div>
        </div>
        <p className="muted small">{t('settings.morePhase7')}</p>
      </section>

      <section className="card">
        <h2>{t('settings.board')}</h2>
        <Toggle label={t('settings.coordinates')} value={s.showCoordinates} onChange={(v) => s.set('showCoordinates', v)} />
        <Toggle label={t('settings.legalMoves')} value={s.showLegalMoves} onChange={(v) => s.set('showLegalMoves', v)} />
        <Toggle label={t('settings.autoQueen')} value={s.autoQueen} onChange={(v) => s.set('autoQueen', v)} />
        <Toggle label={t('settings.premoves')} value={s.premoves} onChange={(v) => s.set('premoves', v)} />
        <div className="setting-row">
          <span>{t('settings.animation')}</span>
          <div className="segmented small">
            {ANIM_OPTIONS.map((o) => (
              <button key={o.ms} className={s.animationMs === o.ms ? 'active' : ''} onClick={() => s.set('animationMs', o.ms)}>
                {t(o.key)}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="card">
        <h2>{t('rev.title')}</h2>
        <div className="setting-row">
          <span>{t('settings.reviewDepth')}</span>
          <div className="segmented small">
            {(['fast', 'normal', 'deep'] as const).map((d) => (
              <button key={d} className={s.reviewDepth === d ? 'active' : ''} onClick={() => s.set('reviewDepth', d)} data-testid={`review-depth-${d}`}>
                {t(`rev.preset.${d}`)}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="card">
        <h2>{t('settings.sound')}</h2>
        <Toggle label={t('settings.soundOn')} value={s.sound} onChange={(v) => s.set('sound', v)} />
        <div className="setting-row">
          <span>{t('settings.volume')}</span>
          <div className="row gap">
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={s.volume}
              onChange={(e) => s.set('volume', Number(e.target.value))}
            />
            <button className="btn small" onClick={() => playSound('capture')}>
              {t('settings.testSound')}
            </button>
          </div>
        </div>
      </section>

      <section className="card">
        <h2>{t('settings.about')}</h2>
        <dl className="about">
          <dt>{t('settings.version')}</dt>
          <dd>Hamle {info?.version ?? '…'} · Electron {info?.electron ?? '…'}</dd>
          <dt>{t('settings.engine')}</dt>
          <dd>{engineName} (WASM, lite)</dd>
          <dt>{t('settings.dataFolder')}</dt>
          <dd className="mono">{info?.userDataPath ?? '…'}</dd>
          <dt>{t('settings.offlineStatus')}</dt>
          <dd data-testid="offline-status">
            {info && info.blockedRequests.length === 0
              ? `✓ ${t('settings.blockedNone')}`
              : info
                ? t('settings.blockedSome', { n: info.blockedRequests.length })
                : '…'}
          </dd>
        </dl>
        <p className="muted small">{t('settings.license')}</p>
      </section>
    </div>
  )
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }): React.JSX.Element {
  return (
    <label className="setting-row toggle-row">
      <span>{label}</span>
      <input type="checkbox" className="toggle" checked={value} onChange={(e) => onChange(e.target.checked)} />
    </label>
  )
}
