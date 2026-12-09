import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Chess } from 'chess.js'
import type { DrawShape } from 'chessground/draw'
import type { Key } from 'chessground/types'
import { lineQuality, quizPositions, turnOf, type QuizPosition, type RepLine } from '@shared/repertoire'
import { Board } from '@/components/Board'
import { Icon } from '@/components/Icon'
import { useBoardSize } from '@/features/play/hooks'
import { destsOf, uciKeys } from '@/features/review/line'
import { tc, useT } from '@/i18n'
import { api } from '@/lib/api'
import { playSound } from '@/lib/sound'
import { numbered } from './explorerIndex'
import { deckOf, loadRep, type LoadedRep } from './repStore'
import { fmtSan } from '@/lib/notation'

type Mode = 'learn' | 'review' | 'quiz'
const REPLY_MS = 450
const QUIZ_COUNT = 10
const REVIEW_BATCH = 12

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * Repertuvar antrenmanı.
 *  - learn (ezber): her satır okla gösterilerek oynatılır, yorumlar okunur.
 *  - review (tekrar): vadesi gelen / yeni satırlar ipucusuz sorulur; sonuç SM-2 kartına yazılır.
 *  - quiz: rastgele pozisyonlarda "repertuvar hamlen ne?" sorulur.
 */
export function TrainScreen(): React.JSX.Element {
  const { id } = useParams()
  const repId = Number(id)
  const [params] = useSearchParams()
  const mode = (['learn', 'review', 'quiz'].includes(params.get('mode') ?? '') ? params.get('mode') : 'learn') as Mode
  const t = useT()
  const [data, setData] = useState<LoadedRep | null | undefined>(undefined)

  useEffect(() => {
    void loadRep(repId).then(setData)
  }, [repId])

  if (data === undefined) return <div className="page" />
  if (data === null) {
    return (
      <div className="page">
        <p className="muted">{t('op.notFound')}</p>
        <Link to="/openings">{t('nav.openings')}</Link>
      </div>
    )
  }
  return mode === 'quiz' ? <Quiz data={data} /> : <LineTrainer data={data} mode={mode} key={mode} />
}

function Head({ data, title, right }: { data: LoadedRep; title: string; right?: React.ReactNode }): React.JSX.Element {
  return (
    <div className="puzzle-head">
      <Link to={`/openings/rep/${data.rep.id}`} className="icon-btn" data-testid="train-back">
        <Icon name="prev" size={18} />
      </Link>
      <h2 className="grow">{title}</h2>
      {right}
    </div>
  )
}

function LineTrainer({ data, mode }: { data: LoadedRep; mode: 'learn' | 'review' }): React.JSX.Element {
  const t = useT()
  const { rep, tree } = data
  const color = rep.color

  const queue = useMemo<RepLine[]>(() => {
    if (mode === 'learn') return data.lines
    const now = Date.now()
    const due = data.lines.filter((l) => {
      const c = data.cards.get(l.key)
      return !c || c.dueAt <= now
    })
    return due.slice(0, REVIEW_BATCH)
  }, [data, mode])

  const [lineIdx, setLineIdx] = useState(0)
  const [ply, setPly] = useState(0)
  const [mistakes, setMistakes] = useState(0)
  const [hints, setHints] = useState(0)
  const [showArrow, setShowArrow] = useState(false)
  const [wrong, setWrong] = useState(false)
  const [done, setDone] = useState(false)
  const [results, setResults] = useState<boolean[]>([])
  const [boardKey, setBoardKey] = useState(0)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const line = queue[lineIdx] ?? null
  const fen = useMemo(() => {
    if (!line) return tree.nodes[tree.root].fen
    return ply === 0 ? tree.nodes[tree.root].fen : tree.nodes[line.nodeIds[ply - 1]].fen
  }, [line, ply, tree])
  const chess = useMemo(() => new Chess(fen), [fen])
  const userTurn = !!line && !done && ply < line.moves.length && turnOf(fen) === color
  const expected = line && ply < line.moves.length ? line.moves[ply] : null
  const lastNode = line && ply > 0 ? tree.nodes[line.nodeIds[ply - 1]] : null

  // rakip hamlesi otomatik oynanır; satır bitince sonuç kaydedilir
  useEffect(() => {
    if (!line || done) return
    if (ply >= line.moves.length) {
      setDone(true)
      const clean = mistakes === 0 && hints === 0
      setResults((r) => [...r, clean])
      const quality = mode === 'learn' ? (data.cards.has(line.key) ? null : 3) : lineQuality(mistakes, hints)
      if (quality !== null) void api().srs.review(deckOf(rep.id), line.key, quality)
      void api().activity.add('opening', `${rep.id}`, 1)
      playSound(clean ? 'gameStart' : 'move')
      return
    }
    if (turnOf(fen) !== color) {
      timer.current = setTimeout(() => {
        playSound('move')
        setPly((p) => p + 1)
      }, REPLY_MS)
      return () => {
        if (timer.current) clearTimeout(timer.current)
      }
    }
    return
  }, [line, ply, done, fen, color]) // eslint-disable-line react-hooks/exhaustive-deps

  const next = useCallback(() => {
    setLineIdx((i) => i + 1)
    setPly(0)
    setMistakes(0)
    setHints(0)
    setShowArrow(false)
    setWrong(false)
    setDone(false)
  }, [])

  const onMove = (from: Key, to: Key, promotion?: string): void => {
    if (!expected || !userTurn) return
    const uci = `${from}${to}${promotion ?? ''}`
    if (uci === expected) {
      playSound('move')
      setShowArrow(false)
      setWrong(false)
      setPly((p) => p + 1)
      return
    }
    playSound('error')
    setMistakes((m) => m + 1)
    setWrong(true)
    setShowArrow(true) // yanlıştan sonra doğru hamle gösterilir
    setBoardKey((k) => k + 1)
  }

  const shapes = useMemo<DrawShape[]>(() => {
    if (!expected || !userTurn) return []
    if (mode === 'learn' || showArrow) {
      const [orig, dest] = uciKeys(expected)
      return [{ orig, dest, brush: 'green' }]
    }
    return []
  }, [expected, userTurn, mode, showArrow])

  const dests = useMemo(() => (userTurn ? destsOf(fen) : new Map<Key, Key[]>()), [userTurn, fen])
  const [colRef, size] = useBoardSize(0, 40)
  const finished = lineIdx >= queue.length
  const cleanCount = results.filter(Boolean).length
  const title = mode === 'learn' ? t('op.learn') : t('op.review')

  return (
    <div
      className="play-screen train-screen"
      data-testid="rep-train"
      data-mode={mode}
      data-line={lineIdx}
      data-ply={ply}
      data-state={finished ? 'finished' : done ? 'done' : userTurn ? 'user' : 'wait'}
      data-expected={userTurn ? (expected ?? '') : ''}
    >
      <div className="board-column" ref={colRef}>
        <div className="board-stack" style={{ width: size }}>
          <Board
            key={boardKey}
            size={size}
            fen={fen}
            orientation={color === 'b' ? 'black' : 'white'}
            turnColor={chess.turn() === 'w' ? 'white' : 'black'}
            movableColor={userTurn ? (color === 'w' ? 'white' : 'black') : undefined}
            dests={dests}
            lastMove={lastNode ? uciKeys(lastNode.uci) : null}
            check={chess.inCheck()}
            autoShapes={shapes}
            onMove={onMove}
          />
        </div>
      </div>
      <aside className="side-panel">
        <div className="panel">
          <Head
            data={data}
            title={title}
            right={
              !finished && queue.length > 0 ? (
                <span className="badge" data-testid="train-count">
                  {lineIdx + 1}/{queue.length}
                </span>
              ) : null
            }
          />
          <div className="panel-body">
            {queue.length === 0 ? (
              <div className="run-over" data-testid="train-empty">
                <p className="muted">{t('op.reviewNone')}</p>
                <Link className="btn primary" to={`/openings/rep/${rep.id}/train?mode=learn`}>
                  {t('op.learn')}
                </Link>
              </div>
            ) : finished ? (
              <div className="run-over" data-testid="train-finished">
                <div className="game-over-title">{t('op.trainDone')}</div>
                <p>{t('op.trainResult', { n: cleanCount, total: queue.length })}</p>
                <Link className="btn primary big" to={`/openings/rep/${rep.id}`}>
                  {t('op.backToRep')}
                </Link>
              </div>
            ) : (
              line && (
                <>
                  <div className="muted small mono" data-testid="train-line">
                    {ply > 0 ? fmtSan(numbered(line.sans.slice(0, ply))) : '—'}
                  </div>
                  <div className={`status-box ${done ? 'ok' : wrong ? 'bad' : ''}`} data-testid="train-status">
                    {done
                      ? mistakes === 0
                        ? t('op.lineClean')
                        : t('op.lineMistakes', { n: mistakes })
                      : wrong
                        ? t('op.wrongMove')
                        : userTurn
                          ? mode === 'learn'
                            ? t('op.playArrow')
                            : t('op.yourMove')
                          : t('op.opponentMoves')}
                  </div>
                  {lastNode?.comment && (
                    <div className="review-explain" data-testid="train-comment">
                      <p className="small">{tc(lastNode.comment)}</p>
                    </div>
                  )}
                  {ply <= (color === 'b' ? 1 : 0) && tree.nodes[tree.root].comment && (
                    <div className="review-explain" data-testid="train-intro">
                      <p className="small">{tc(tree.nodes[tree.root].comment ?? '')}</p>
                    </div>
                  )}
                  {!done && userTurn && mode === 'review' && !showArrow && (
                    <button
                      className="btn"
                      onClick={() => {
                        setHints((h) => h + 1)
                        setShowArrow(true)
                      }}
                      data-testid="train-hint"
                    >
                      <Icon name="hint" size={18} /> {t('puz.hint')}
                    </button>
                  )}
                  {done && (
                    <button className="btn primary big" onClick={next} data-testid="train-next">
                      {lineIdx + 1 < queue.length ? t('op.nextLine') : t('rev.finish')} <Icon name="next" size={18} />
                    </button>
                  )}
                </>
              )
            )}
          </div>
        </div>
      </aside>
    </div>
  )
}

function Quiz({ data }: { data: LoadedRep }): React.JSX.Element {
  const t = useT()
  const { rep, tree } = data
  const questions = useMemo<QuizPosition[]>(() => {
    const all = quizPositions(tree, rep.color)
    // ilk hamle herkesçe bilinir; mümkünse daha derin pozisyonlar sorulur
    const deep = all.filter((q) => q.path.length >= 2)
    return shuffle(deep.length >= 4 ? deep : all).slice(0, QUIZ_COUNT)
  }, [tree, rep.color])
  const [idx, setIdx] = useState(0)
  const [answer, setAnswer] = useState<'right' | 'wrong' | null>(null)
  const [score, setScore] = useState(0)
  const [boardKey, setBoardKey] = useState(0)
  const [played, setPlayed] = useState<string | null>(null)

  const q = questions[idx] ?? null
  const fenShown = useMemo(() => {
    if (!q) return tree.nodes[tree.root].fen
    if (answer === 'right' && played) {
      const c = new Chess(q.fen)
      c.move({ from: played.slice(0, 2), to: played.slice(2, 4), promotion: played[4] })
      return c.fen()
    }
    return q.fen
  }, [q, answer, played, tree])
  const chess = useMemo(() => new Chess(fenShown), [fenShown])
  const dests = useMemo(() => (q && answer === null ? destsOf(q.fen) : new Map<Key, Key[]>()), [q, answer])
  const [colRef, size] = useBoardSize(0, 40)
  const finished = questions.length > 0 && idx >= questions.length

  useEffect(() => {
    if (finished) void api().activity.add('opening-quiz', `${rep.id}`, score)
  }, [finished]) // eslint-disable-line react-hooks/exhaustive-deps

  const onMove = (from: Key, to: Key, promotion?: string): void => {
    if (!q || answer !== null) return
    const uci = `${from}${to}${promotion ?? ''}`
    if (q.answers.includes(uci)) {
      playSound('gameStart')
      setPlayed(uci)
      setScore((s) => s + 1)
      setAnswer('right')
    } else {
      playSound('error')
      setAnswer('wrong')
      setBoardKey((k) => k + 1)
    }
  }

  const shapes = useMemo<DrawShape[]>(() => {
    if (!q || answer !== 'wrong') return []
    return q.answers.map((a) => {
      const [orig, dest] = uciKeys(a)
      return { orig, dest, brush: 'green' }
    })
  }, [q, answer])

  const answerSan = useMemo(() => {
    if (!q) return ''
    return q.answers
      .map((a) => {
        const c = new Chess(q.fen)
        return c.move({ from: a.slice(0, 2), to: a.slice(2, 4), promotion: a[4] }).san
      })
      .join(', ')
  }, [q])

  return (
    <div
      className="play-screen train-screen"
      data-testid="rep-quiz-screen"
      data-index={idx}
      data-state={finished ? 'finished' : (answer ?? 'ask')}
      data-answers={q ? q.answers.join(',') : ''}
    >
      <div className="board-column" ref={colRef}>
        <div className="board-stack" style={{ width: size }}>
          <Board
            key={boardKey}
            size={size}
            fen={fenShown}
            orientation={rep.color === 'b' ? 'black' : 'white'}
            turnColor={chess.turn() === 'w' ? 'white' : 'black'}
            movableColor={q && answer === null ? (rep.color === 'w' ? 'white' : 'black') : undefined}
            dests={dests}
            check={chess.inCheck()}
            autoShapes={shapes}
            onMove={onMove}
          />
        </div>
      </div>
      <aside className="side-panel">
        <div className="panel">
          <Head
            data={data}
            title={t('op.quiz')}
            right={
              !finished && questions.length > 0 ? (
                <span className="badge" data-testid="quiz-count">
                  {idx + 1}/{questions.length}
                </span>
              ) : null
            }
          />
          <div className="panel-body">
            {questions.length === 0 ? (
              <p className="muted">{t('op.quizNone')}</p>
            ) : finished ? (
              <div className="run-over" data-testid="quiz-finished">
                <div className="game-over-title">{t('op.quizDone')}</div>
                <p data-testid="quiz-score">{t('op.trainResult', { n: score, total: questions.length })}</p>
                <Link className="btn primary big" to={`/openings/rep/${rep.id}`}>
                  {t('op.backToRep')}
                </Link>
              </div>
            ) : (
              q && (
                <>
                  <div className="muted small mono">{q.path.length ? fmtSan(numbered(q.path)) : t('op.startPos')}</div>
                  <div className={`status-box ${answer === 'right' ? 'ok' : answer === 'wrong' ? 'bad' : ''}`} data-testid="quiz-status">
                    {answer === 'right' ? t('op.quizRight') : answer === 'wrong' ? t('op.quizWrong', { move: fmtSan(answerSan) }) : t('op.quizAsk')}
                  </div>
                  {answer !== null && (
                    <button
                      className="btn primary big"
                      onClick={() => {
                        setIdx((i) => i + 1)
                        setAnswer(null)
                        setPlayed(null)
                      }}
                      data-testid="quiz-next"
                    >
                      {idx + 1 < questions.length ? t('rev.nextQuestion') : t('rev.finish')} <Icon name="next" size={18} />
                    </button>
                  )}
                </>
              )
            )}
          </div>
        </div>
      </aside>
    </div>
  )
}
