import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { DrawShape } from 'chessground/draw'
import type { Key } from 'chessground/types'
import { ENDGAME_DRILLS, drillById } from '@shared/data/endgames'
import {
  applyDrillResult,
  drillKey,
  judgeEval,
  judgePosition,
  replayDrill,
  type DrillProgress,
  type DrillVerdict,
  type EndgameDrill
} from '@shared/endgame'
import { Board } from '@/components/Board'
import { Icon } from '@/components/Icon'
import { getAnalysisEngine } from '@/engine/engines'
import { useBoardSize } from '@/features/play/hooks'
import { destsOf, uciKeys } from '@/features/review/line'
import { useLocalized, useT } from '@/i18n'
import { api } from '@/lib/api'
import { playSound, soundForMove } from '@/lib/sound'

const ENGINE_DEPTH = 14
const ENGINE_MS = 700
const MIN_REPLY_MS = 350

export function EndgameScreen(): React.JSX.Element {
  const { id } = useParams()
  const t = useT()
  const drill = useLocalized(drillById(id ?? ''))
  if (!drill) {
    return (
      <div className="page">
        <p className="muted">{t('eg.notFound')}</p>
        <Link to="/endgames">{t('eg.back')}</Link>
      </div>
    )
  }
  return <DrillPlayer key={drill.id} drill={drill} />
}

/** Stockfish'e (tam güç) karşı oyun sonu alıştırması: hedef kazanmak ya da berabere tutmak. */
function DrillPlayer({ drill }: { drill: EndgameDrill }): React.JSX.Element {
  const t = useT()
  const nav = useNavigate()
  const [moves, setMoves] = useState<string[]>([])
  const [verdict, setVerdict] = useState<DrillVerdict | null>(null)
  const [hint, setHint] = useState<string | null>(null)
  const [hints, setHints] = useState(0)
  const [hintBusy, setHintBusy] = useState(false)
  const [record, setRecord] = useState<DrillProgress | null>(null)
  const [boardKey, setBoardKey] = useState(0)
  /** Yeniden başlatma / ekrandan çıkışta eski motor cevaplarını yok saymak için */
  const run = useRef(0)

  const chess = useMemo(() => replayDrill(drill.fen, moves), [drill.fen, moves])
  const fen = chess.fen()
  const userTurn = !verdict && chess.turn() === drill.side
  const userMoves = useMemo(() => {
    const first = drill.fen.split(' ')[1] === drill.side ? 0 : 1
    return moves.filter((_, i) => i % 2 === first).length
  }, [moves, drill])

  useEffect(() => {
    void api()
      .store.get<DrillProgress>(drillKey(drill.id))
      .then(setRecord)
    return () => {
      run.current++
      getAnalysisEngine().stop()
    }
  }, [drill.id])

  const finish = useCallback(
    (v: DrillVerdict, moveCount: number) => {
      setVerdict(v)
      setHint(null)
      playSound(v.result === 'success' ? 'gameStart' : 'gameEnd')
      void (async () => {
        const prev = await api().store.get<DrillProgress>(drillKey(drill.id))
        const next = applyDrillResult(prev, v.result === 'success', moveCount, Date.now())
        await api().store.set(drillKey(drill.id), next)
        await api().activity.add('endgame', drill.id, v.result === 'success' ? 1 : 0)
        setRecord(next)
      })()
    },
    [drill.id]
  )

  // her hamleden sonra: karar ver ya da motorun cevabını oynat
  useEffect(() => {
    if (verdict) return
    const v = judgePosition(drill, chess)
    if (v) {
      finish(v, userMoves)
      return
    }
    if (chess.turn() === drill.side) return
    const token = ++run.current
    const started = performance.now()
    void getAnalysisEngine()
      .search({ fen: drill.fen, moves, depth: ENGINE_DEPTH, movetime: ENGINE_MS })
      .then(async (res) => {
        if (token !== run.current || res.stopped || !res.bestmove) return
        const score = res.lines[0]?.score
        const ev = score ? judgeEval(drill, userMoves, score) : null
        if (ev) {
          finish(ev, userMoves)
          return
        }
        const wait = MIN_REPLY_MS - (performance.now() - started)
        if (wait > 0) await new Promise((r) => setTimeout(r, wait))
        if (token !== run.current) return
        const m = replayDrill(drill.fen, moves).move({ from: res.bestmove.slice(0, 2), to: res.bestmove.slice(2, 4), promotion: res.bestmove[4] })
        playSound(soundForMove(m))
        setMoves([...moves, res.bestmove])
      })
  }, [moves, verdict]) // eslint-disable-line react-hooks/exhaustive-deps

  const onMove = (from: Key, to: Key, promotion?: string): void => {
    if (!userTurn) return
    const uci = `${from}${to}${promotion ?? ''}`
    try {
      const m = replayDrill(drill.fen, moves).move({ from, to, promotion })
      playSound(soundForMove(m))
    } catch {
      setBoardKey((k) => k + 1)
      return
    }
    setHint(null)
    setMoves([...moves, uci])
  }

  const askHint = (): void => {
    if (!userTurn || hintBusy) return
    const token = run.current
    setHintBusy(true)
    void getAnalysisEngine()
      .search({ fen: drill.fen, moves, depth: ENGINE_DEPTH, movetime: ENGINE_MS })
      .then((res) => {
        setHintBusy(false)
        if (token !== run.current || !res.bestmove) return
        setHint(res.bestmove)
        setHints((h) => h + 1)
      })
  }

  const restart = (): void => {
    run.current++
    getAnalysisEngine().stop()
    setMoves([])
    setVerdict(null)
    setHint(null)
    setHints(0)
    setHintBusy(false)
    setBoardKey((k) => k + 1)
  }

  const shapes = useMemo<DrawShape[]>(() => {
    if (!hint || !userTurn) return []
    const [orig, dest] = uciKeys(hint)
    return [{ orig, dest, brush: 'green' }]
  }, [hint, userTurn])
  const dests = useMemo(() => (userTurn ? destsOf(fen) : new Map<Key, Key[]>()), [userTurn, fen])
  const [colRef, size] = useBoardSize(0, 40)
  const lastMove = moves.length ? uciKeys(moves[moves.length - 1]) : null
  const idx = ENDGAME_DRILLS.findIndex((d) => d.id === drill.id)
  const next = ENDGAME_DRILLS[idx + 1] ?? null
  const state = verdict ? verdict.result : userTurn ? 'user' : 'engine'

  return (
    <div
      className="play-screen endgame-screen"
      data-testid="endgame-screen"
      data-state={state}
      data-reason={verdict?.reason ?? ''}
      data-fen={fen}
      data-moves={userMoves}
      data-hint={userTurn ? (hint ?? '') : ''}
    >
      <div className="board-column" ref={colRef}>
        <div className="board-stack" style={{ width: size }}>
          <Board
            key={boardKey}
            size={size}
            fen={fen}
            orientation={drill.side === 'b' ? 'black' : 'white'}
            turnColor={chess.turn() === 'w' ? 'white' : 'black'}
            movableColor={userTurn ? (drill.side === 'w' ? 'white' : 'black') : undefined}
            dests={dests}
            lastMove={lastMove}
            check={chess.inCheck()}
            autoShapes={shapes}
            onMove={onMove}
          />
        </div>
      </div>
      <aside className="side-panel">
        <div className="panel lesson-panel">
          <div className="puzzle-head">
            <Link to="/endgames" className="icon-btn" data-testid="eg-back">
              <Icon name="prev" size={18} />
            </Link>
            <h2 className="grow" title={drill.title}>
              {drill.title}
            </h2>
            <span className={`chip goal-${drill.goal}`} data-testid="eg-goal">
              {drill.goal === 'win' ? t('eg.goalWin') : t('eg.goalDraw')}
            </span>
          </div>
          <div className="panel-body">
            <div className="lesson-text">
              <p>
                <strong>{drill.side === 'w' ? t('eg.asWhite') : t('eg.asBlack')}.</strong> {drill.desc}
              </p>
            </div>
            <div className="review-explain">
              <strong className="small">{t('eg.tips')}</strong>
              <ul className="tips">
                {drill.tips.map((tip, i) => (
                  <li key={i} className="small">
                    {tip}
                  </li>
                ))}
              </ul>
            </div>

            <div className={`status-box ${verdict ? (verdict.result === 'success' ? 'ok' : 'bad') : ''}`} data-testid="eg-status">
              {verdict ? (
                <span>
                  {t(`eg.r.${verdict.reason}`)} {verdict.result === 'success' ? t('eg.inMoves', { n: userMoves }) : ''}
                </span>
              ) : userTurn ? (
                t('eg.yourTurn')
              ) : (
                t('eg.thinking')
              )}
            </div>

            <div className="row gap wrap muted small">
              <span data-testid="eg-moves">
                {drill.hold ? t('eg.movesHold', { n: userMoves, hold: drill.hold }) : t('eg.moves', { n: userMoves })}
              </span>
              {hints > 0 && <span>· {t('eg.hints', { n: hints })}</span>}
              {record && <span>· {t('eg.attempts', { wins: record.wins, attempts: record.attempts })}</span>}
              {record?.best != null && <span data-testid="eg-best">· {t('eg.best', { n: record.best })}</span>}
            </div>

            {verdict ? (
              <div className="row gap wrap">
                <button className={`btn ${verdict.result === 'success' ? '' : 'primary big'}`} onClick={restart} data-testid="eg-retry">
                  <Icon name="repeat" size={18} /> {t('eg.retry')}
                </button>
                {next && (
                  <button
                    className={`btn ${verdict.result === 'success' ? 'primary big' : ''}`}
                    onClick={() => nav(`/endgames/${next.id}`)}
                    data-testid="eg-next"
                  >
                    {t('eg.next')} <Icon name="next" size={18} />
                  </button>
                )}
                <Link className="btn" to="/endgames">
                  {t('eg.back')}
                </Link>
              </div>
            ) : (
              <div className="row gap wrap">
                <button className="btn" onClick={askHint} disabled={!userTurn || hintBusy} data-testid="eg-hint">
                  <Icon name="hint" size={18} /> {t('eg.hint')}
                </button>
                <button className="btn" onClick={restart} disabled={moves.length === 0} data-testid="eg-restart">
                  <Icon name="undo" size={18} /> {t('eg.restart')}
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  )
}
