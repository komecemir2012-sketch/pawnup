import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Chess } from 'chess.js'
import { MODEL_GAMES } from '@shared/data/modelGames'
import { followTaskFromGame, randomSquare, squareColor, type FollowTask } from '@shared/tools'
import { Icon } from '@/components/Icon'
import { useBoardSize } from '@/features/play/hooks'
import { numbered } from '@/features/openings/explorerIndex'
import { useT, type TKey } from '@/i18n'
import { playSound } from '@/lib/sound'
import { SquareGrid } from './SquareGrid'
import { loadToolBest, saveToolScore } from './toolStore'
import { fmtSan } from '@/lib/notation'

type Mode = 'color' | 'follow'
const ROUNDS: Record<Mode, number> = { color: 10, follow: 5 }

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

function newFollowTask(plies: number): FollowTask {
  const games = gameSans()
  for (let i = 0; i < 50; i++) {
    const task = followTaskFromGame(games[Math.floor(Math.random() * games.length)], plies, Math.random)
    if (task) return task
  }
  // model oyunlarda her uzunluk için görev bulunduğu testte doğrulanır; yine de güvenli yedek
  return followTaskFromGame(games[0], 2, () => 0)!
}

/** Görüş ve hesap alıştırmaları: kare rengi (tahtasız) ve "hamleleri kafanda oyna". */
export function VisionScreen(): React.JSX.Element {
  const t = useT()
  const [mode, setMode] = useState<Mode>('color')
  const [plies, setPlies] = useState(4)
  const [round, setRound] = useState(0)
  const [score, setScore] = useState(0)
  const [square, setSquare] = useState(() => randomSquare(Math.random))
  const [task, setTask] = useState<FollowTask>(() => newFollowTask(4))
  const [picked, setPicked] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [best, setBest] = useState(0)
  const [record, setRecord] = useState(false)
  const toolId = `vision-${mode}`

  useEffect(() => {
    void loadToolBest(toolId).then(setBest)
  }, [toolId])

  const restart = (m: Mode = mode, p: number = plies): void => {
    setMode(m)
    setPlies(p)
    setRound(0)
    setScore(0)
    setPicked(null)
    setDone(false)
    setRecord(false)
    setSquare(randomSquare(Math.random))
    setTask(newFollowTask(p))
  }

  const answer = mode === 'color' ? squareColor(square) : task.answer
  const correct = picked !== null && picked === answer
  const total = ROUNDS[mode]

  const pick = (value: string): void => {
    if (picked !== null || done) return
    setPicked(value)
    if (value === answer) {
      setScore((s) => s + 1)
      playSound('move')
    } else playSound('error')
  }

  const next = (): void => {
    if (round + 1 >= total) {
      setDone(true)
      playSound('gameEnd')
      void saveToolScore(toolId, score).then((r) => {
        setBest(r.best)
        setRecord(r.record)
      })
      return
    }
    setRound(round + 1)
    setPicked(null)
    if (mode === 'color') setSquare(randomSquare(Math.random, square))
    else setTask(newFollowTask(plies))
  }

  const [colRef, size] = useBoardSize(0, 40)
  const startInfo = useMemo(() => {
    const p = task.fen.split(' ')
    return (Number(p[5]) - 1) * 2 + (p[1] === 'b' ? 1 : 0)
  }, [task])

  const marks = useMemo<Record<string, string>>(() => {
    if (picked === null) return {}
    if (mode === 'color') return { [square]: 'target' }
    return picked === answer ? { [answer]: 'good' } : { [picked]: 'bad', [answer]: 'good' }
  }, [picked, mode, square, answer])

  const state = done ? 'done' : picked !== null ? 'answered' : 'ask'
  const pieceKey = `vis.piece.${task.piece.color}${task.piece.type}` as TKey

  return (
    <div
      className="play-screen tool-screen"
      data-testid="vision-screen"
      data-mode={mode}
      data-state={state}
      data-answer={done ? '' : answer}
      data-round={round}
      data-score={score}
    >
      <div className="board-column" ref={colRef}>
        <div className={mode === 'color' && picked === null ? 'blind-board' : ''}>
          <SquareGrid
            size={size}
            fen={mode === 'follow' ? (picked !== null ? task.finalFen : task.fen) : undefined}
            coords={mode === 'follow'}
            marks={marks}
            onSquare={mode === 'follow' ? pick : undefined}
          />
        </div>
      </div>
      <aside className="side-panel">
        <div className="panel lesson-panel">
          <div className="puzzle-head">
            <Link to="/tools" className="icon-btn" data-testid="tool-back">
              <Icon name="prev" size={18} />
            </Link>
            <h2 className="grow">{t('tool.vision')}</h2>
            <span className="badge">{t('tool.best', { n: best })}</span>
          </div>
          <div className="panel-body">
            <div className="segmented">
              <button className={mode === 'color' ? 'active' : ''} onClick={() => restart('color')} data-testid="vision-color">
                {t('vis.color')}
              </button>
              <button className={mode === 'follow' ? 'active' : ''} onClick={() => restart('follow')} data-testid="vision-follow">
                {t('vis.follow')}
              </button>
            </div>
            {mode === 'follow' && (
              <div className="segmented small">
                {[2, 4, 6].map((n) => (
                  <button key={n} className={plies === n ? 'active' : ''} onClick={() => restart('follow', n)} data-testid={`vision-plies-${n}`}>
                    {t('vis.plies', { n })}
                  </button>
                ))}
              </div>
            )}

            {done ? (
              <>
                <div className={`status-box ${record ? 'ok' : ''}`} data-testid="vision-result">
                  {t('vis.done', { n: score, total })} {record ? t('tool.newRecord') : ''}
                </div>
                <button className="btn primary big" onClick={() => restart()} data-testid="vision-again">
                  <Icon name="repeat" size={18} /> {t('tool.again')}
                </button>
              </>
            ) : (
              <>
                <div className="row between muted small">
                  <span>{t('vis.round', { n: round + 1, total })}</span>
                  <span>
                    {t('tool.score')}: {score}
                  </span>
                </div>
                {mode === 'color' ? (
                  <>
                    <div className="muted small">{t('vis.colorQ')}</div>
                    <div className="big-target" data-testid="vision-square">
                      {square}
                    </div>
                    <div className="row gap">
                      <button className="btn big grow sq-light" disabled={picked !== null} onClick={() => pick('light')} data-testid="vision-light">
                        {t('vis.light')}
                      </button>
                      <button className="btn big grow sq-dark" disabled={picked !== null} onClick={() => pick('dark')} data-testid="vision-dark">
                        {t('vis.dark')}
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="muted small">{t('vis.followQ')}</div>
                    <div className="follow-moves mono" data-testid="vision-moves">
                      {fmtSan(numbered(task.sans, startInfo))}
                    </div>
                    <div className="lesson-text">
                      <p>
                        <strong>{t('vis.where', { piece: t(pieceKey) })}</strong>
                      </p>
                    </div>
                  </>
                )}
                {picked !== null && (
                  <>
                    <div className={`status-box ${correct ? 'ok' : 'bad'}`} data-testid="vision-status">
                      {correct ? t('vis.right') : t('vis.wrong', { sq: mode === 'color' ? (answer === 'light' ? t('vis.light') : t('vis.dark')) : answer })}
                    </div>
                    <button className="btn primary big" onClick={next} data-testid="vision-next">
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
