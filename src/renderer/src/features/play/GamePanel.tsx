import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Chess } from 'chess.js'
import { BotAvatar } from '@/components/BotAvatar'
import { Icon } from '@/components/Icon'
import { ConfirmDialog } from '@/components/Modal'
import { MoveList } from '@/components/MoveList'
import { tcLabel } from '@/chess/timeControls'
import { pgnFileName } from '@/chess/pgn'
import { botName, useLang, useT, type TFunction } from '@/i18n'
import { api } from '@/lib/api'
import { toast } from '@/store/toast'
import { HINT_LIMIT } from '@shared/threat'
import { isTraining, usePlay } from './playStore'
import type { GameOutcome } from '@/chess/rules'

export function resultTitle(t: TFunction, outcome: GameOutcome, mode: 'bot' | 'friend', userColor: 'w' | 'b'): string {
  if (outcome.termination === 'aborted') return t('result.aborted')
  if (outcome.winner === null) return t('result.draw')
  if (mode === 'bot') return outcome.winner === userColor ? t('result.win') : t('result.loss')
  return outcome.winner === 'w' ? t('result.whiteWins') : t('result.blackWins')
}

export async function savePgnToFile(pgn: string, white: string, black: string, t: TFunction): Promise<void> {
  try {
    const path = await api().files.saveText({ defaultName: pgnFileName(white, black), content: pgn })
    if (path) toast(t('play.saved', { path }), 'success', 5000)
  } catch (e) {
    toast(String(e), 'error')
  }
}

export async function copyPgn(pgn: string, t: TFunction): Promise<void> {
  await api().files.copyText(pgn)
  toast(t('play.copied'), 'success')
}

export function GamePanel(): React.JSX.Element {
  const t = useT()
  const nav = useNavigate()
  const lang = useLang()
  const s = usePlay()
  const [confirm, setConfirm] = useState<'resign' | 'draw' | null>(null)
  const cfg = s.config
  if (!cfg) return <div className="panel" />

  const playing = s.status === 'playing'
  const training = isTraining(s)
  const startChess = new Chess(s.startFen)
  const current = s.viewPly ?? s.moves.length
  const liveTurn = new Chess(s.fen).turn()
  const whiteName = cfg.mode === 'bot' ? '' : cfg.whiteName
  const blackName = cfg.mode === 'bot' ? '' : cfg.blackName

  let status: string
  if (s.status === 'over' && s.outcome) {
    status = `${resultTitle(t, s.outcome, cfg.mode, s.userColor)} — ${t(`term.${s.outcome.termination}`)}`
  } else if (cfg.mode === 'bot') {
    status = s.botThinking || liveTurn !== s.userColor ? t('play.botThinking', { name: s.bot ? botName(s.bot, t) : '' }) : t('play.yourTurn')
  } else {
    status = t('play.turnOf', { name: liveTurn === 'w' ? whiteName : blackName })
  }

  const pgnNames = (): [string, string] => {
    const m = /\[White "([^"]*)"\][\s\S]*\[Black "([^"]*)"\]/.exec(s.pgn)
    return m ? [m[1], m[2]] : ['white', 'black']
  }

  return (
    <div className="panel game-panel">
      <div className="game-head">
        {cfg.mode === 'bot' && s.bot ? (
          <>
            <BotAvatar bot={s.bot} size={44} />
            <div className="grow">
              <div className="game-head-title">
                {botName(s.bot, t)} <span className="muted">({s.bot.elo})</span>
              </div>
              <div className="muted small">{s.bot.note[lang]}</div>
            </div>
          </>
        ) : (
          <div className="grow">
            <div className="game-head-title">
              {whiteName} – {blackName}
            </div>
            <div className="muted small">{t('play.vsFriend')}</div>
          </div>
        )}
        <div className="badges">
          <span className={`badge ${training ? '' : 'rated'}`} data-testid="mode-badge">
            {cfg.mode === 'bot' ? (cfg.rated ? t('play.rated') : t('play.training')) : t('play.unrated')}
          </span>
          <span className="badge">
            <Icon name="clock" size={14} /> {cfg.timeControl.initialMs === null ? '∞' : tcLabel(cfg.timeControl)}
          </span>
        </div>
      </div>

      <MoveList
        moves={s.moves}
        current={current}
        startTurn={startChess.turn()}
        startMoveNumber={startChess.moveNumber()}
        onSelect={(ply) => s.setViewPly(ply)}
        emptyText={t('play.noMoves')}
      />

      <div className="nav-row">
        <button className="icon-btn" onClick={() => s.setViewPly(0)} title={t('play.firstMove')} disabled={current === 0}>
          <Icon name="first" />
        </button>
        <button className="icon-btn" onClick={() => s.setViewPly(current - 1)} title={t('play.prevMove')} disabled={current === 0}>
          <Icon name="prev" />
        </button>
        <button
          className="icon-btn"
          onClick={() => s.setViewPly(current + 1)}
          title={t('play.nextMove')}
          disabled={s.viewPly === null}
        >
          <Icon name="next" />
        </button>
        <button className="icon-btn" onClick={() => s.setViewPly(null)} title={t('play.lastMove')} disabled={s.viewPly === null}>
          <Icon name="last" />
        </button>
        <button className="icon-btn" onClick={() => s.flip()} title={t('play.flip')} data-testid="flip">
          <Icon name="flip" />
        </button>
      </div>

      <div className={`status-line ${s.status === 'over' ? 'over' : ''}`} data-testid="status-line">
        {s.viewPly !== null && playing ? (
          <button className="link" onClick={() => s.setViewPly(null)}>
            {t('play.viewing')} — {t('play.backToLive')}
          </button>
        ) : (
          status
        )}
      </div>

      {playing ? (
        <div className="action-grid">
          {training && (
            <button className="btn" onClick={() => s.undo()} disabled={s.moves.length === 0} data-testid="undo">
              <Icon name="undo" size={18} /> {t('play.undo')}
            </button>
          )}
          {training && cfg.mode === 'bot' && (
            <button className="btn" onClick={() => void s.showHint()} disabled={s.hintLoading || liveTurn !== s.userColor} data-testid="hint">
              <Icon name="hint" size={18} /> {t('play.hint')}
              <span className="hint-count" data-testid="hint-left">{t('play.hintLeft', { n: Math.max(0, HINT_LIMIT - s.hintsUsed) })}</span>
            </button>
          )}
          {training && cfg.mode === 'bot' && (
            <button className="btn" onClick={() => void s.showThreat()} disabled={s.hintLoading || liveTurn !== s.userColor} data-testid="threat">
              <Icon name="alert" size={18} /> {t('play.threat')}
            </button>
          )}
          {training && (
            <button className={`btn ${s.evalBar ? 'on' : ''}`} onClick={() => s.toggleEvalBar()} data-testid="evalbar-toggle">
              <Icon name="evalbar" size={18} /> {t('play.evalBar')}
            </button>
          )}
          {cfg.mode === 'bot' ? (
            <button className="btn" onClick={() => void s.offerDraw()} disabled={s.drawPending} data-testid="offer-draw">
              <Icon name="half" size={18} /> {t('play.offerDraw')}
            </button>
          ) : (
            <button className="btn" onClick={() => setConfirm('draw')} data-testid="agree-draw">
              <Icon name="half" size={18} /> {t('play.agreeDraw')}
            </button>
          )}
          <button className="btn danger-outline" onClick={() => setConfirm('resign')} data-testid="resign">
            <Icon name="flag" size={18} /> {t('play.resign')}
          </button>
        </div>
      ) : (
        <div className="action-grid">
          <button className="btn primary" onClick={() => s.rematch()} data-testid="rematch">
            <Icon name="repeat" size={18} /> {t('play.rematch')}
          </button>
          <button className="btn" onClick={() => s.reset()} data-testid="new-game">
            <Icon name="plus" size={18} /> {t('play.newGame')}
          </button>
          <button className="btn" disabled={s.savedGameId === null} onClick={() => s.savedGameId !== null && nav(`/review/${s.savedGameId}`)} data-testid="panel-review">
            <Icon name="analysis" size={18} /> {t('play.review')}
          </button>
          <button className={`btn ${s.evalBar ? 'on' : ''}`} onClick={() => s.toggleEvalBar()}>
            <Icon name="evalbar" size={18} /> {t('play.evalBar')}
          </button>
          <button className="btn" onClick={() => void savePgnToFile(s.pgn, ...pgnNames(), t)} disabled={!s.pgn} data-testid="save-pgn">
            <Icon name="download" size={18} /> {t('play.savePgn')}
          </button>
          <button className="btn" onClick={() => void copyPgn(s.pgn, t)} disabled={!s.pgn} data-testid="copy-pgn">
            <Icon name="copy" size={18} /> {t('play.copyPgn')}
          </button>
        </div>
      )}

      {confirm === 'resign' && (
        <ConfirmDialog
          text={t('play.confirmResign')}
          confirmLabel={t('play.resign')}
          cancelLabel={t('common.cancel')}
          danger
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            setConfirm(null)
            s.resign()
          }}
        />
      )}
      {confirm === 'draw' && (
        <ConfirmDialog
          text={t('play.confirmDraw')}
          confirmLabel={t('common.yes')}
          cancelLabel={t('common.cancel')}
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            setConfirm(null)
            s.agreeDraw()
          }}
        />
      )}
    </div>
  )
}
