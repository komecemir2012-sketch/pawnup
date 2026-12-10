import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { KNIGHT_CHOICES, makeKnightTask, type KnightTask } from '@shared/tools'
import { Icon } from '@/components/Icon'
import { useBoardSize } from '@/features/play/hooks'
import { useT } from '@/i18n'
import { playSound } from '@/lib/sound'
import { SquareGrid } from './SquareGrid'
import { loadToolBest, saveToolScore } from './toolStore'

const ROUNDS = 10
const TOOL_ID = 'vision-knight'

/** "At kaç hamlede gider?": boş tahtada at mesafesi (tahtalı ya da tahtasız). */
export function KnightScreen(): React.JSX.Element {
  const t = useT()
  const [blind, setBlind] = useState(false)
  const [round, setRound] = useState(0)
  const [score, setScore] = useState(0)
  const [task, setTask] = useState<KnightTask>(() => makeKnightTask(Math.random))
  const [picked, setPicked] = useState<number | null>(null)
  const [done, setDone] = useState(false)
  const [best, setBest] = useState(0)
  const [record, setRecord] = useState(false)

  useEffect(() => {
    void loadToolBest(TOOL_ID).then(setBest)
  }, [])

  const restart = (b: boolean = blind): void => {
    setBlind(b)
    setRound(0)
    setScore(0)
    setPicked(null)
    setDone(false)
    setRecord(false)
    setTask(makeKnightTask(Math.random))
  }

  const correct = picked === task.answer

  const pick = (n: number): void => {
    if (picked !== null || done) return
    setPicked(n)
    if (n === task.answer) {
      setScore((s) => s + 1)
      playSound('move')
    } else playSound('error')
  }

  const next = (): void => {
    if (round + 1 >= ROUNDS) {
      setDone(true)
      playSound('gameEnd')
      void saveToolScore(TOOL_ID, score).then((r) => {
        setBest(r.best)
        setRecord(r.record)
      })
      return
    }
    setRound(round + 1)
    setPicked(null)
    setTask(makeKnightTask(Math.random))
  }

  const [colRef, size] = useBoardSize(0, 40)
  const showBoard = !blind || picked !== null

  const marks = useMemo<Record<string, string>>(() => {
    const m: Record<string, string> = { [task.to]: 'target' }
    if (picked !== null) for (const sq of task.path.slice(1, -1)) m[sq] = 'good'
    return m
  }, [task, picked])

  const pieces = useMemo<Record<string, string>>(() => ({ [task.from]: 'N' }), [task])

  const state = done ? 'done' : picked !== null ? 'answered' : 'ask'

  return (
    <div className="play-screen tool-screen" data-testid="knight-screen" data-state={state} data-answer={done ? '' : task.answer} data-round={round} data-score={score}>
      <div className="board-column" ref={colRef}>
        <div className={showBoard ? '' : 'blind-board'}>
          <SquareGrid size={size} pieces={showBoard ? pieces : {}} coords marks={showBoard ? marks : {}} />
        </div>
      </div>
      <aside className="side-panel">
        <div className="panel lesson-panel">
          <div className="puzzle-head">
            <Link to="/tools" className="icon-btn" data-testid="tool-back">
              <Icon name="prev" size={18} />
            </Link>
            <h2 className="grow">{t('tool.knight')}</h2>
            <span className="badge">{t('tool.best', { n: best })}</span>
          </div>
          <div className="panel-body">
            <div className="segmented">
              <button className={!blind ? 'active' : ''} onClick={() => restart(false)} data-testid="knight-board">
                {t('knight.board')}
              </button>
              <button className={blind ? 'active' : ''} onClick={() => restart(true)} data-testid="knight-blind">
                {t('knight.blind')}
              </button>
            </div>

            {done ? (
              <>
                <div className={`status-box ${record ? 'ok' : ''}`} data-testid="knight-result">
                  {t('vis.done', { n: score, total: ROUNDS })} {record ? t('tool.newRecord') : ''}
                </div>
                <button className="btn primary big" onClick={() => restart()} data-testid="knight-again">
                  <Icon name="repeat" size={18} /> {t('tool.again')}
                </button>
              </>
            ) : (
              <>
                <div className="row between muted small">
                  <span>{t('vis.round', { n: round + 1, total: ROUNDS })}</span>
                  <span>
                    {t('tool.score')}: {score}
                  </span>
                </div>
                <div className="big-target mid" data-testid="knight-squares">
                  {task.from} → {task.to}
                </div>
                <div className="lesson-text">
                  <p>
                    <strong>{t('knight.q', { from: task.from, to: task.to })}</strong>
                  </p>
                </div>
                <div className="choice-row">
                  {KNIGHT_CHOICES.map((n) => (
                    <button
                      key={n}
                      className={`btn big ${picked === n ? (correct ? 'primary' : 'danger') : ''} ${picked !== null && n === task.answer ? 'primary' : ''}`}
                      disabled={picked !== null}
                      onClick={() => pick(n)}
                      data-testid={`knight-${n}`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                {picked !== null && (
                  <>
                    <div className={`status-box ${correct ? 'ok' : 'bad'}`} data-testid="knight-status">
                      {correct ? t('vis.right') : t('knight.wrong', { n: task.answer })}
                      <br />
                      <span className="small">{t('knight.path', { path: task.path.join(' → ') })}</span>
                    </div>
                    <button className="btn primary big" onClick={next} data-testid="knight-next">
                      {t('vis.next')} <Icon name="next" size={18} />
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </aside>
    </div>
  )
}
