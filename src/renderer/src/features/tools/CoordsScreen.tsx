import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { randomSquare } from '@shared/tools'
import { Icon } from '@/components/Icon'
import { useBoardSize } from '@/features/play/hooks'
import { useT } from '@/i18n'
import { playSound } from '@/lib/sound'
import { SquareGrid } from './SquareGrid'
import { loadToolBest, saveToolScore } from './toolStore'

const DURATION_S = 30
type State = 'idle' | 'running' | 'over'

/** Koordinat antrenörü: 30 saniyede adı verilen kareleri bul. */
export function CoordsScreen(): React.JSX.Element {
  const t = useT()
  const [orientation, setOrientation] = useState<'white' | 'black'>('white')
  const [showCoords, setShowCoords] = useState(false)
  const [state, setState] = useState<State>('idle')
  const [target, setTarget] = useState<string | null>(null)
  const [score, setScore] = useState(0)
  const [mistakes, setMistakes] = useState(0)
  const [left, setLeft] = useState(DURATION_S)
  const [flash, setFlash] = useState<Record<string, string>>({})
  const [best, setBest] = useState(0)
  const [record, setRecord] = useState(false)
  const endAt = useRef(0)
  const scoreRef = useRef(0)
  const toolId = `coords-${orientation}`

  useEffect(() => {
    void loadToolBest(toolId).then(setBest)
  }, [toolId])

  const finish = (): void => {
    setState('over')
    setTarget(null)
    playSound('gameEnd')
    void saveToolScore(toolId, scoreRef.current).then((r) => {
      setBest(r.best)
      setRecord(r.record)
    })
  }

  useEffect(() => {
    if (state !== 'running') return
    const id = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((endAt.current - Date.now()) / 1000))
      setLeft(remaining)
      if (remaining <= 0) finish()
    }, 200)
    return () => clearInterval(id)
  }, [state]) // eslint-disable-line react-hooks/exhaustive-deps

  const start = (): void => {
    scoreRef.current = 0
    setScore(0)
    setMistakes(0)
    setRecord(false)
    setLeft(DURATION_S)
    setFlash({})
    endAt.current = Date.now() + DURATION_S * 1000
    setTarget(randomSquare(Math.random))
    setState('running')
    playSound('gameStart')
  }

  const onSquare = (sq: string): void => {
    if (state !== 'running' || !target) return
    if (sq === target) {
      scoreRef.current++
      setScore(scoreRef.current)
      setFlash({ [sq]: 'good' })
      setTarget(randomSquare(Math.random, target))
      playSound('move')
    } else {
      setMistakes((m) => m + 1)
      setFlash({ [sq]: 'bad' })
      playSound('error')
    }
  }

  const [colRef, size] = useBoardSize(0, 40)

  return (
    <div
      className="play-screen tool-screen"
      data-testid="coords-screen"
      data-state={state}
      data-target={target ?? ''}
      data-score={score}
      data-mistakes={mistakes}
      data-best={best}
    >
      <div className="board-column" ref={colRef}>
        <SquareGrid size={size} orientation={orientation} coords={showCoords} marks={flash} onSquare={onSquare} />
      </div>
      <aside className="side-panel">
        <div className="panel lesson-panel">
          <div className="puzzle-head">
            <Link to="/tools" className="icon-btn" data-testid="tool-back">
              <Icon name="prev" size={18} />
            </Link>
            <h2 className="grow">{t('tool.coords')}</h2>
            <span className="badge" data-testid="coords-best">
              {t('tool.best', { n: best })}
            </span>
          </div>
          <div className="panel-body">
            {state === 'running' ? (
              <>
                <div className="muted small">{t('coord.find')}</div>
                <div className="big-target" data-testid="coords-target">
                  {target}
                </div>
                <div className="row between">
                  <strong>
                    {t('tool.score')}: {score}
                  </strong>
                  <span className="muted">{t('tool.mistakes', { n: mistakes })}</span>
                  <span className={`badge ${left <= 5 ? 'rated' : ''}`}>{t('tool.timeLeft', { n: left })}</span>
                </div>
                <button className="btn" onClick={finish} data-testid="coords-finish">
                  {t('tool.finish')}
                </button>
              </>
            ) : (
              <>
                {state === 'over' ? (
                  <div className={`status-box ${record ? 'ok' : ''}`} data-testid="coords-result">
                    {t('coord.result', { n: score })} {record ? t('tool.newRecord') : ''}
                  </div>
                ) : (
                  <p className="muted">{t('coord.idle')}</p>
                )}
                <div className="segmented">
                  <button className={orientation === 'white' ? 'active' : ''} onClick={() => setOrientation('white')} data-testid="coords-white">
                    {t('coord.asWhite')}
                  </button>
                  <button className={orientation === 'black' ? 'active' : ''} onClick={() => setOrientation('black')} data-testid="coords-black">
                    {t('coord.asBlack')}
                  </button>
                </div>
                <label className="check-row">
                  <input type="checkbox" checked={showCoords} onChange={(e) => setShowCoords(e.target.checked)} data-testid="coords-show" />
                  <span>{t('coord.showCoords')}</span>
                </label>
                <button className="btn primary big" onClick={start} data-testid="coords-start">
                  <Icon name="play" size={18} /> {state === 'over' ? t('tool.again') : t('tool.start')}
                </button>
              </>
            )}
          </div>
        </div>
      </aside>
    </div>
  )
}
