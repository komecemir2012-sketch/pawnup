import { useEffect, useMemo } from 'react'
import { Chess, DEFAULT_POSITION } from 'chess.js'
import { BotAvatar } from '@/components/BotAvatar'
import { Icon } from '@/components/Icon'
import { isValidFen } from '@/chess/rules'
import { TIME_CONTROLS, tcLabel } from '@/chess/timeControls'
import { ELO_MAX, ELO_MIN, levelKey } from '@/engine/calibration'
import { CUSTOM_BOT_ID, customBot, getPersonality, PERSONALITIES } from '@/engine/personalities'
import { botName, useLang, useT } from '@/i18n'
import { useSettings } from '@/store/settings'
import { useOpeningStart } from '@/features/openings/playFrom'
import { usePlay } from './playStore'
import { useCloudUser } from '@/store/cloudUser'
import { draftToConfig, useSetup } from './setupStore'

export function SetupPanel(): React.JSX.Element {
  const t = useT()
  const lang = useLang()
  const d = useSetup()
  // Web misafiri: ilerleme tutulmaz → dereceli seçeneği ve puan değişimi yok (1.3.3)
  const guest = useCloudUser((s) => s.guest)
  useEffect(() => {
    if (guest && d.rated) d.update({ rated: false })
  }, [guest, d.rated])
  const playerName = useSettings((s) => s.playerName)
  const start = usePlay((s) => s.start)
  const opening = useOpeningStart((s) => s.pending)
  const openingFen = useMemo(() => {
    if (!opening) return null
    const c = new Chess()
    try {
      for (const u of opening.moves) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
    } catch {
      return null
    }
    return c.fen()
  }, [opening])

  const bot = d.botId === CUSTOM_BOT_ID ? customBot(d.customElo) : (getPersonality(d.botId) ?? PERSONALITIES[0])
  const fenCheck = useMemo(() => (d.fenEnabled && d.fen.trim() ? isValidFen(d.fen.trim()) : null), [d.fenEnabled, d.fen])
  const canStart = !(d.fenEnabled && d.fen.trim() && fenCheck && !fenCheck.ok)

  // tahtada önizleme: seçilen FEN ve renk
  useEffect(() => {
    const fen = openingFen ?? (fenCheck?.ok ? d.fen.trim() : DEFAULT_POSITION)
    const orientation = d.mode === 'bot' && d.colorChoice === 'b' ? 'black' : 'white'
    usePlay.setState({ fen, startFen: fen, orientation })
  }, [fenCheck, d.fen, d.mode, d.colorChoice, openingFen])

  const onStart = (): void => {
    if (!canStart) return
    const config = draftToConfig(d, { white: t('play.defaultWhite'), black: t('play.defaultBlack') })
    if (opening && openingFen) {
      // açılış antrenmanı: standart başlangıç + hazır hamleler, puansız
      useOpeningStart.getState().set(null)
      start({ ...config, startFen: null, preMoves: opening.moves, rated: false })
      return
    }
    start(config)
  }

  return (
    <div className="panel setup-panel">
      <div className="segmented" role="tablist">
        <button className={d.mode === 'bot' ? 'active' : ''} onClick={() => d.update({ mode: 'bot' })} data-testid="mode-bot">
          <Icon name="bot" size={18} /> {t('play.vsBot')}
        </button>
        <button className={d.mode === 'friend' ? 'active' : ''} onClick={() => d.update({ mode: 'friend' })} data-testid="mode-friend">
          <Icon name="users" size={18} /> {t('play.vsFriend')}
        </button>
      </div>

      <div className="panel-scroll">
        {opening && (
          <div className="opening-start" data-testid="opening-start">
            <Icon name="openings" size={18} />
            <span className="grow">
              {t('op.startFrom')}: <strong>{opening.name}</strong>
            </span>
            <button className="icon-btn" onClick={() => useOpeningStart.getState().set(null)} title={t('common.cancel')} data-testid="opening-start-clear">
              ✕
            </button>
          </div>
        )}
        {d.mode === 'bot' ? (
          <>
            <div className="bot-hero">
              <BotAvatar bot={bot} size={64} />
              <div>
                <div className="bot-hero-name" data-testid="bot-hero-name">
                  {botName(bot, t)}
                </div>
                <div className="bot-hero-tag">
                  {bot.elo} ELO · {t(levelKey(bot.elo))}
                </div>
                <p className="bot-hero-bio">{bot.note[lang]}</p>
              </div>
            </div>

            <div className="section-label">{t('play.chooseBot')}</div>
            <div className="bot-grid">
              {PERSONALITIES.map((p) => (
                <button
                  key={p.id}
                  className={`bot-tile ${d.botId === p.id ? 'selected' : ''}`}
                  onClick={() => d.update({ botId: p.id })}
                  title={`${botName(p, t)} · ${p.elo} ELO`}
                  data-testid={`bot-${p.id}`}
                >
                  <BotAvatar bot={p} size={40} />
                  <span className="bot-tile-elo">{p.elo}</span>
                </button>
              ))}
              <button
                className={`bot-tile custom ${d.botId === CUSTOM_BOT_ID ? 'selected' : ''}`}
                onClick={() => d.update({ botId: CUSTOM_BOT_ID })}
                title={t('play.customElo')}
                data-testid="bot-custom"
              >
                <span className="avatar custom-avatar">
                  <Icon name="settings" size={20} />
                </span>
                <span className="bot-tile-elo">ELO</span>
              </button>
            </div>

            {d.botId === CUSTOM_BOT_ID && (
              <div className="elo-slider">
                <div className="row between">
                  <span>{t('play.customElo')}</span>
                  <strong data-testid="elo-value">
                    {d.customElo} · {t(levelKey(d.customElo))}
                  </strong>
                </div>
                <input
                  type="range"
                  min={ELO_MIN}
                  max={ELO_MAX}
                  step={50}
                  value={d.customElo}
                  onChange={(e) => d.update({ customElo: Number(e.target.value) })}
                  data-testid="elo-slider"
                />
                <div className="row between muted small">
                  <span>{ELO_MIN}</span>
                  <span>{ELO_MAX}</span>
                </div>
              </div>
            )}

            <div className="section-label">{t('play.color')}</div>
            <div className="color-choice">
              {(['w', 'random', 'b'] as const).map((c) => (
                <button
                  key={c}
                  className={`color-btn ${c} ${d.colorChoice === c ? 'selected' : ''}`}
                  onClick={() => d.update({ colorChoice: c })}
                  title={t(c === 'w' ? 'play.white' : c === 'b' ? 'play.black' : 'play.random')}
                  data-testid={`color-${c}`}
                >
                  {c === 'random' ? (
                    <span className="king-random">
                      <span className="pc king white" />
                      <span className="pc king black" />
                    </span>
                  ) : (
                    <span className={`pc king ${c === 'w' ? 'white' : 'black'}`} />
                  )}
                  <span>{t(c === 'w' ? 'play.white' : c === 'b' ? 'play.black' : 'play.random')}</span>
                </button>
              ))}
            </div>

            {guest ? (
              <p className="hint-text" data-testid="guest-unrated">{t('play.guestUnrated')}</p>
            ) : (
              <>
            <div className="section-label">{t('play.mode')}</div>
            <div className="segmented small">
              <button className={d.rated ? 'active' : ''} onClick={() => d.update({ rated: true })} data-testid="rated">
                {t('play.rated')}
              </button>
              <button className={!d.rated ? 'active' : ''} onClick={() => d.update({ rated: false })} data-testid="training">
                {t('play.training')}
              </button>
            </div>
            <p className="hint-text">{d.rated ? t('play.ratedHelp') : t('play.trainingHelp')}</p>
              </>
            )}
            {!d.rated && (
              <>
                <label className="check">
                  <input type="checkbox" checked={d.blind} onChange={(e) => d.update({ blind: e.target.checked })} data-testid="blind" />
                  <span>{t('setup.blind')}</span>
                </label>
                <p className="hint-text">{t('setup.blindHint')}</p>
              </>
            )}
          </>
        ) : (
          <>
            <label className="field">
              <span>{t('play.whitePlayer')}</span>
              <input
                value={d.whiteName}
                placeholder={playerName || t('play.defaultWhite')}
                onChange={(e) => d.update({ whiteName: e.target.value })}
                maxLength={40}
              />
            </label>
            <label className="field">
              <span>{t('play.blackPlayer')}</span>
              <input
                value={d.blackName}
                placeholder={t('play.defaultBlack')}
                onChange={(e) => d.update({ blackName: e.target.value })}
                maxLength={40}
              />
            </label>
            <label className="check">
              <input type="checkbox" checked={d.autoFlip} onChange={(e) => d.update({ autoFlip: e.target.checked })} />
              <span>{t('play.autoFlip')}</span>
            </label>
          </>
        )}

        <div className="section-label">{t('play.timeControl')}</div>
        <div className="tc-grid">
          {TIME_CONTROLS.map((tc) => (
            <button
              key={tc.id}
              className={`chip ${d.tcId === tc.id ? 'selected' : ''}`}
              onClick={() => d.update({ tcId: tc.id })}
              data-testid={`tc-${tc.id}`}
            >
              {tc.initialMs === null ? t('play.untimed') : tcLabel(tc)}
            </button>
          ))}
          <button className={`chip ${d.tcId === 'custom' ? 'selected' : ''}`} onClick={() => d.update({ tcId: 'custom' })}>
            {t('play.custom')}
          </button>
        </div>
        {d.tcId === 'custom' && (
          <div className="row gap">
            <label className="field compact">
              <span>{t('play.minutes')}</span>
              <input
                type="number"
                min={0.25}
                max={180}
                step={0.25}
                value={d.customMinutes}
                onChange={(e) => d.update({ customMinutes: Number(e.target.value) || 1 })}
              />
            </label>
            <label className="field compact">
              <span>{t('play.increment')}</span>
              <input
                type="number"
                min={0}
                max={180}
                value={d.customIncrement}
                onChange={(e) => d.update({ customIncrement: Number(e.target.value) || 0 })}
              />
            </label>
          </div>
        )}

        <details className="fen-box" open={d.fenEnabled}>
          <summary
            onClick={(e) => {
              e.preventDefault()
              d.update({ fenEnabled: !d.fenEnabled })
            }}
          >
            {t('play.fromFen')}
          </summary>
          {d.fenEnabled && (
            <>
              <textarea
                rows={2}
                value={d.fen}
                placeholder={t('play.fenPlaceholder')}
                onChange={(e) => d.update({ fen: e.target.value })}
                spellCheck={false}
                data-testid="fen-input"
              />
              {fenCheck && (
                <div className={`fen-status ${fenCheck.ok ? 'ok' : 'bad'}`}>
                  {fenCheck.ok ? t('play.fenOk') : fenCheck.error === 'gameOver' ? t('play.fenGameOver') : t('play.fenInvalid')}
                </div>
              )}
              {d.mode === 'bot' && <p className="hint-text">{t('play.fenNoBook')}</p>}
            </>
          )}
        </details>
      </div>

      <button className="btn primary big" onClick={onStart} disabled={!canStart} data-testid="start-game">
        {d.mode === 'bot' ? t('play.start') : t('play.startFriend')}
      </button>
    </div>
  )
}
