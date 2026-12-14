import { HAS_PROFILES } from '@/lib/platform'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { AppInfo, BackupCounts } from '@shared/api'
import { ConfirmDialog } from '@/components/Modal'
import { formatSan } from '@/lib/notation'
import { pieceUrl } from '@/lib/pieceSets'
import { toast } from '@/store/toast'
import { getPlayEngine } from '@/engine/engines'
import { LANG_NAMES, SUPPORTED_LANGS, useT } from '@/i18n'
import { api } from '@/lib/api'
import { playSound } from '@/lib/sound'
import { BOARD_THEMES, PIECE_SETS, useSettings } from '@/store/settings'
import { APP_META } from '@shared/appMeta'
import { CloudBackupCard, FeedbackCard } from './CommunityCards'

/** Yeniden yüklemeden sonra gösterilecek bildirim (App okur) */
export const NOTICE_KEY = 'hamle.notice'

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

  const [counts, setCounts] = useState<BackupCounts | null>(null)
  const [ask, setAsk] = useState<'import' | 'reset' | null>(null)
  const [busy, setBusy] = useState(false)

  // veri değişince her şeyi baştan yüklemek en güvenlisi; bildirim yeniden açılışta gösterilir
  const reloadWith = (notice: string): void => {
    sessionStorage.setItem(NOTICE_KEY, notice)
    location.reload()
  }

  const doExport = async (): Promise<void> => {
    setBusy(true)
    const res = await api().backup.export()
    setBusy(false)
    if (res.ok) toast(t('data.exported', { path: res.path }), 'success', 6000)
    else if (res.reason !== 'canceled') toast(t(`data.err.${res.reason}`), 'error', 6000)
  }

  const doImport = async (): Promise<void> => {
    setAsk(null)
    setBusy(true)
    const res = await api().backup.import()
    setBusy(false)
    if (res.ok) reloadWith(t('data.restored', { games: res.counts.games }))
    else if (res.reason !== 'canceled') toast(t(`data.err.${res.reason}`), 'error', 6000)
  }

  const doReset = async (): Promise<void> => {
    setAsk(null)
    setBusy(true)
    await api().backup.reset()
    reloadWith(t('data.resetDone'))
  }

  useEffect(() => {
    void api().backup.counts().then(setCounts)
    void api().app.info().then(setInfo)
    const engine = getPlayEngine()
    void engine.ready.then(() => setEngineName(engine.name)).catch(() => setEngineName('—'))
  }, [])

  return (
    <div className="page narrow settings" data-testid="settings-screen" data-piece-set={s.pieceSet} data-board-theme={s.boardTheme}>
      <h1>{t('settings.title')}</h1>

      <section className="card">
        <h2>{t('settings.profile')}</h2>
        {HAS_PROFILES && (
        <div className="setting-row">
          <span>{t('settings.playerName')}</span>
          <Link className="btn small" to="/profile" data-testid="player-name">
            {s.playerName} · {t('profile.edit')}
          </Link>
        </div>
        )}
        <div className="setting-row">
          <span>{t('settings.language')}</span>
          <div className="segmented small">
            {SUPPORTED_LANGS.map((l) => (
              <button
                key={l}
                className={s.language === l ? 'active' : ''}
                onClick={() => s.set('language', l)}
                data-testid={`lang-${l}`}
                lang={l}
              >
                {LANG_NAMES[l]}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="card">
        <h2>{t('settings.appearance')}</h2>
        <div className="setting-row">
          <span>{t('settings.theme')}</span>
          <div className="segmented small">
            <button className={s.theme === 'dark' ? 'active' : ''} onClick={() => s.set('theme', 'dark')} data-testid="theme-dark">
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
                data-testid={`board-theme-${b}`}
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
          <div className="piece-sets">
            {PIECE_SETS.map((p) => (
              <button
                key={p}
                className={`piece-set ${s.pieceSet === p ? 'selected' : ''}`}
                onClick={() => s.set('pieceSet', p)}
                data-testid={`piece-set-${p}`}
              >
                <span className={`ps-preview board-theme-${s.boardTheme}`}>
                  <i style={{ backgroundImage: pieceUrl(p, 'knight', 'white', s.language) }} />
                  <i style={{ backgroundImage: pieceUrl(p, 'queen', 'black', s.language) }} />
                </span>
                <span>{t(`pieces.${p}`)}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="setting-row">
          <span>{t('settings.notation')}</span>
          <div className="segmented small">
            <button className={s.notation === 'letters' ? 'active' : ''} onClick={() => s.set('notation', 'letters')} data-testid="notation-letters">
              {t('settings.notationLetters', { example: formatSan('Nf3', s.language, 'letters') })}
            </button>
            <button className={s.notation === 'figurine' ? 'active' : ''} onClick={() => s.set('notation', 'figurine')} data-testid="notation-figurine">
              {t('settings.notationFigurine')}
            </button>
          </div>
        </div>
      </section>

      <section className="card">
        <h2>{t('settings.board')}</h2>
        <Toggle label={t('settings.coordinates')} value={s.showCoordinates} onChange={(v) => s.set('showCoordinates', v)} />
        <Toggle label={t('settings.legalMoves')} value={s.showLegalMoves} onChange={(v) => s.set('showLegalMoves', v)} />
        <Toggle label={t('settings.autoQueen')} value={s.autoQueen} onChange={(v) => s.set('autoQueen', v)} />
        <Toggle label={t('settings.premoves')} value={s.premoves} onChange={(v) => s.set('premoves', v)} />
        <Toggle label={t('settings.confirmMove')} value={s.confirmMove} onChange={(v) => s.set('confirmMove', v)} testId="confirm-move-toggle" />
        <Toggle label={t('settings.quickChat')} value={s.quickChat} onChange={(v) => s.set('quickChat', v)} testId="quick-chat-toggle" />
        <p className="muted small">{t('settings.confirmMoveHint')}</p>
        <div className="setting-row">
          <span>{t('settings.animation')}</span>
          <div className="segmented small">
            {ANIM_OPTIONS.map((o) => (
              <button key={o.ms} className={s.animationMs === o.ms ? 'active' : ''} onClick={() => s.set('animationMs', o.ms)} data-testid={`anim-${o.ms}`}>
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
        <Toggle label={t('settings.autoMyPuzzles')} value={s.autoMyPuzzles} onChange={(v) => s.set('autoMyPuzzles', v)} testId="auto-my-puzzles-toggle" />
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

      <section className="card" data-testid="data-section">
        <h2>{t('data.title')}</h2>
        <p className="muted small">{t('data.desc')}</p>
        {counts && (
          <p className="small" data-testid="data-counts" data-games={counts.games} data-attempts={counts.puzzleAttempts}>
            {t('data.counts', { games: counts.games, puzzles: counts.puzzleAttempts, cards: counts.cards, reps: counts.repertoires })}
          </p>
        )}
        <div className="row gap wrap">
          <button className="btn" onClick={() => void doExport()} disabled={busy} data-testid="backup-export">
            {t('data.export')}
          </button>
          <button className="btn" onClick={() => setAsk('import')} disabled={busy} data-testid="backup-import">
            {t('data.import')}
          </button>
          <button className="btn danger" onClick={() => setAsk('reset')} disabled={busy} data-testid="backup-reset">
            {t('data.reset')}
          </button>
        </div>
      </section>

      <CloudBackupCard />

      {ask === 'import' && (
        <ConfirmDialog
          text={t('data.importAsk')}
          confirmLabel={t('data.importGo')}
          cancelLabel={t('common.cancel')}
          onConfirm={() => void doImport()}
          onCancel={() => setAsk(null)}
        />
      )}
      {ask === 'reset' && (
        <ConfirmDialog
          text={t('data.resetAsk')}
          confirmLabel={t('data.resetGo')}
          cancelLabel={t('common.cancel')}
          onConfirm={() => void doReset()}
          onCancel={() => setAsk(null)}
          danger
        />
      )}

      <FeedbackCard version={info?.version ?? '…'} offline={info?.forcedOffline === true} />

      <section className="card">
        <h2>{t('settings.about')}</h2>
        <dl className="about">
          <dt>{t('settings.version')}</dt>
          <dd>{APP_META.name} {info?.version ?? '…'} · Electron {info?.electron ?? '…'}</dd>
          <dt>{t('settings.engine')}</dt>
          <dd>{engineName} (WASM, lite)</dd>
          <dt>{t('settings.dataFolder')}</dt>
          <dd className="mono">{info?.userDataPath ?? '…'}</dd>
        </dl>
        {info?.updates && <p className="muted small">{t('update.aboutNote')}</p>}
        <p className="muted small">{t('settings.license')}</p>
        <Link className="btn" to="/about" data-testid="open-about">
          {t('about.open')}
        </Link>
      </section>
    </div>
  )
}

function Toggle({
  label,
  value,
  onChange,
  testId
}: {
  label: string
  value: boolean
  onChange: (v: boolean) => void
  testId?: string
}): React.JSX.Element {
  return (
    <label className="setting-row toggle-row">
      <span>{label}</span>
      <input type="checkbox" className="toggle" checked={value} onChange={(e) => onChange(e.target.checked)} data-testid={testId} />
    </label>
  )
}
