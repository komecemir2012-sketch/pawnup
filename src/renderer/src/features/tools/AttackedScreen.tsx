import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Chess } from 'chess.js'
import { MODEL_GAMES } from '@shared/data/modelGames'
import { attackTaskFromGames, boardFromFen, sameSquares, type AttackTask } from '@shared/tools'
import { Icon } from '@/components/Icon'
import { useBoardSize } from '@/features/play/hooks'
import { useT } from '@/i18n'
import { playSound } from '@/lib/sound'
import { SquareGrid } from './SquareGrid'
import { loadToolBest, saveToolScore } from './toolStore'

const ROUNDS = 10
const TOOL_ID = 'vision-attacked'

let sansCache: string[][] | null = null
function gameSans(): string[][] {
  if (!sansCache) {
    sansCache = MODEL_GAMES.map((g) => {
      const c = new Chess()
      c.loadPgn(g.pgn)
      return c.history()
    })
  }
  return sansCache
}

const SAFE: AttackTask = {
  fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
  color: 'w',
  answer: ['e4'],
  attackers: { e4: [] }
}
const newTask = (): AttackTask => attackTaskFromGames(gameSans(), Math.random) ?? SAFE

/** "Hangi taşlar saldırı altında?": sırası gelen tarafın, rakibin saldırdığı taşlarını bul. */
export function AttackedScreen(): React.JSX.Element {
  const t = useT()
  const [round, setRound] = useState(0)
  const [score, setScore] = useState(0)
  const [task, setTask] = useState<AttackTask>(newTask)
  const [sel, setSel] = useState<string[]>([])
  const [checked, setChecked] = useState(false)
  const [done, setDone] = useState(false)
  const [best, setBest] = useState(0)
  const [record, setRecord] = useState(false)

  useEffect(() => {
    void loadToolBest(TOOL_ID).then(setBest)
  }, [])

  const board = useMemo(() => boardFromFen(task.fen), [task])
  const correct = checked && sameSquares(sel, task.answer)

  const restart = (): void => {
    setRound(0)
    setScore(0)
    setSel([])
    setChecked(false)
    setDone(false)
    setRecord(false)
    setTask(newTask())
  }

  const toggle = (sq: string): void => {
    if (checked || done) return
    const p = board[sq]
    if (!p) return
    const mine = task.color === 'w' ? p === p.toUpperCase() : p === p.toLowerCase()
    if (!mine) return
    setSel((s) => (s.includes(sq) ? s.filter((x) => x !== sq) : [...s, sq]))
  }

  const check = (): void => {
    if (checked) return
    setChecked(true)
    if (sameSquares(sel, task.answer)) {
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
    setSel([])
    setChecked(false)
    setTask(newTask())
  }

  const marks = useMemo<Record<string, string>>(() => {
    const m: Record<string, string> = {}
    if (!checked) {
      for (const sq of sel) m[sq] = 'pick'
      return m
    }
    for (const sq of task.answer) m[sq] = sel.includes(sq) ? 'ok' : 'target'
    for (const sq of sel) if (!task.answer.includes(sq)) m[sq] = 'bad'
    return m
  }, [checked, sel, task])

  const [colRef, size] = useBoardSize(0, 40)
  const state = done ? 'done' : checked ? 'answered' : 'ask'

  return (
    <div
      className="play-screen tool-screen"
      data-testid="attacked-screen"
      data-state={state}
      data-answer={done ? '' : task.answer.join(',')}
      data-round={round}
      data-score={score}
    >
      <div className="board-column" ref={colRef}>
        <SquareGrid size={size} fen={task.fen} orientation={task.color === 'w' ? 'white' : 'black'} coords marks={marks} onSquare={toggle} />
      </div>
      <aside className="side-panel">
        <div className="panel lesson-panel">
          <div className="puzzle-head">
            <Link to="/tools" className="icon-btn" data-testid="tool-back">
              <Icon name="prev" size={18} />
            </Link>
            <h2 className="grow">{t('tool.attacked')}</h2>
            <span className="badge">{t('tool.best', { n: best })}</span>
          </div>
          <div className="panel-body">
            {done ? (
              <>
                <div className={`status-box ${record ? 'ok' : ''}`} data-testid="attacked-result">
                  {t('vis.done', { n: score, total: ROUNDS })} {record ? t('tool.newRecord') : ''}
                </div>
                <button className="btn primary big" onClick={restart} data-testid="attacked-again">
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
                <div className="lesson-text">
                  <p>
                    <strong>{t(task.color === 'w' ? 'att.qw' : 'att.qb')}</strong>
                  </p>
                </div>
                {!checked ? (
                  <>
                    <div className="muted small" data-testid="attacked-picked">
                      {sel.length ? t('att.picked', { n: sel.length }) : t('att.none')}
                    </div>
                    <button className="btn primary big" onClick={check} data-testid="attacked-check">
                      <Icon name="check" size={18} /> {t('att.check')}
                    </button>
                  </>
                ) : (
                  <>
                    <div className={`status-box ${correct ? 'ok' : 'bad'}`} data-testid="attacked-status">
                      {correct ? (task.answer.length ? t('att.right') : t('att.rightNone')) : t('att.wrong')}
                    </div>
                    {task.answer.length > 0 && (
                      <ul className="muted small mono attack-list" data-testid="attacked-why">
                        {task.answer.map((sq) => (
                          <li key={sq}>{t('att.by', { sq, list: (task.attackers[sq] ?? []).join(', ') })}</li>
                        ))}
                      </ul>
                    )}
                    <button className="btn primary big" onClick={next} data-testid="attacked-next">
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
