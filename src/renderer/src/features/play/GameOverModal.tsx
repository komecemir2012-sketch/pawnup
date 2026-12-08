import { useNavigate } from 'react-router-dom'
import { Icon } from '@/components/Icon'
import { Modal } from '@/components/Modal'
import { useT } from '@/i18n'
import { resultTitle } from './GamePanel'
import { usePlay } from './playStore'

export function GameOverModal({ onClose }: { onClose: () => void }): React.JSX.Element | null {
  const t = useT()
  const s = usePlay()
  const nav = useNavigate()
  if (!s.outcome || !s.config) return null
  const title = resultTitle(t, s.outcome, s.config.mode, s.userColor)
  const won = s.config.mode === 'bot' && s.outcome.winner === s.userColor
  const delta = s.ratingChange ? Math.round(s.ratingChange.after) - Math.round(s.ratingChange.before) : null

  return (
    <Modal onClose={onClose} className={`game-over ${won ? 'won' : ''}`}>
      <div className="game-over-head" data-testid="game-over">
        <div className="game-over-title">{title}</div>
        <div className="game-over-reason">{t(`term.${s.outcome.termination}`)}</div>
      </div>
      {s.ratingChange && delta !== null && (
        <div className="rating-change">
          <span className="muted">{t('result.rating')}</span>
          <strong>{Math.round(s.ratingChange.after)}</strong>
          <span className={delta >= 0 ? 'pos' : 'neg'}>
            {delta >= 0 ? '+' : ''}
            {delta}
          </span>
        </div>
      )}
      {s.savedGameId !== null && <p className="muted small center">{t('result.savedToLibrary')}</p>}
      <div className="game-over-actions">
        <button
          className="btn primary big"
          disabled={s.savedGameId === null}
          onClick={() => {
            if (s.savedGameId === null) return
            onClose()
            nav(`/review/${s.savedGameId}`)
          }}
          data-testid="game-over-review"
        >
          <Icon name="analysis" size={18} /> {t('play.review')}
        </button>
        <div className="row gap">
          <button
            className="btn grow"
            data-testid="game-over-rematch"
            onClick={() => {
              onClose()
              s.rematch()
            }}
          >
            <Icon name="repeat" size={18} /> {t('play.rematch')}
          </button>
          <button
            className="btn grow"
            data-testid="game-over-new"
            onClick={() => {
              onClose()
              s.reset()
            }}
          >
            <Icon name="plus" size={18} /> {t('play.newGame')}
          </button>
        </div>
      </div>
    </Modal>
  )
}
