import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Chess } from 'chess.js'
import type { DrawShape } from 'chessground/draw'
import type { Key } from 'chessground/types'
import { LESSONS, LEVEL_INFO, lessonById } from '@shared/data/lessons'
import {
  applyQuizResult,
  checkMateMove,
  findMateMove,
  lessonKey,
  levelProgress,
  playSolution,
  QUIZ_PASS,
  stepFen,
  type Lesson,
  type LessonProgress,
  type LessonStep
} from '@shared/lessons'
import { Board } from '@/components/Board'
import { Icon } from '@/components/Icon'
import { useBoardSize } from '@/features/play/hooks'
import { destsOf, uciKeys } from '@/features/review/line'
import { localize, tx } from '@shared/i18n/content'
import { useLang, useLocalized, useT } from '@/i18n'
import { api } from '@/lib/api'
import { playSound } from '@/lib/sound'
import { loadLessonProgress } from './progress'
import { LESSON_PUZZLE_COUNT, LESSON_PUZZLE_THEME } from '@shared/coach'
import { themeName } from '@/features/puzzles/themes'

const REPLY_MS = 500
type Phase = 'steps' | 'quiz' | 'result'
type StepState = 'info' | 'todo' | 'wait' | 'wrong' | 'solved' | 'failed'

export function LessonScreen(): React.JSX.Element {
  const { id } = useParams()
  const t = useT()
  const lesson = useLocalized(lessonById(id ?? ''))
  if (!lesson) {
    return (
      <div className="page">
        <p className="muted">{t('les.notFound')}</p>
        <Link to="/lessons">{t('les.backToLessons')}</Link>
      </div>
    )
  }
  return <LessonPlayer key={lesson.id} lesson={lesson} />
}

interface Outcome {
  correct: number
  total: number
  progress: LessonProgress
  /** Bu sınavla yeni kazanılan seviye rozeti */
  badge: string | null
}

function LessonPlayer({ lesson }: { lesson: Lesson }): React.JSX.Element {
  const [phase, setPhase] = useState<Phase>('steps')
  const [index, setIndex] = useState(0)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const results = useRef<boolean[]>([])

  const startQuiz = (): void => {
    results.current = []
    setIndex(0)
    setPhase('quiz')
  }

  const finishQuiz = async (): Promise<void> => {
    const correct = results.current.filter(Boolean).length
    const total = lesson.quiz.length
    const before = await loadLessonProgress()
    const progress = applyQuizResult(before[lesson.id] ?? null, correct, total, Date.now())
    await api().store.set(lessonKey(lesson.id), progress)
    await api().activity.add('lesson', lesson.id, Math.round((correct / total) * 100))
    const wasComplete = levelProgress(LESSONS, before, lesson.level).complete
    const nowComplete = levelProgress(LESSONS, { ...before, [lesson.id]: progress }, lesson.level).complete
    setOutcome({ correct, total, progress, badge: !wasComplete && nowComplete ? LEVEL_INFO[lesson.level].badge : null })
    setPhase('result')
  }

  if (phase === 'result' && outcome) {
    return (
      <Result
        lesson={lesson}
        outcome={outcome}
        onRetry={startQuiz}
        onReview={() => {
          setIndex(0)
          setPhase('steps')
        }}
      />
    )
  }

  const list = phase === 'quiz' ? lesson.quiz : lesson.steps
  return (
    <StepView
      key={`${phase}-${index}`}
      lesson={lesson}
      steps={list}
      index={index}
      quiz={phase === 'quiz'}
      onPrev={phase === 'steps' && index > 0 ? () => setIndex(index - 1) : undefined}
      onSkip={phase === 'steps' ? startQuiz : undefined}
      onNext={(correct) => {
        if (phase === 'quiz') results.current[index] = correct
        if (index + 1 < list.length) setIndex(index + 1)
        else if (phase === 'steps') startQuiz()
        else void finishQuiz()
      }}
    />
  )
}

function applyUci(fen: string, uci: string): string {
  const c = new Chess(fen)
  c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
  return c.fen()
}

function StepView({
  lesson,
  steps,
  index,
  quiz,
  onNext,
  onPrev,
  onSkip
}: {
  lesson: Lesson
  steps: readonly LessonStep[]
  index: number
  quiz: boolean
  onNext: (correct: boolean) => void
  onPrev?: () => void
  onSkip?: () => void
}): React.JSX.Element {
  const t = useT()
  const step = steps[index]
  const fen0 = useMemo(() => stepFen(steps, index), [steps, index])
  const sol = useMemo(() => (step.type === 'play' ? playSolution(step) : null), [step])

  const [fen, setFen] = useState(fen0)
  const [lastMove, setLastMove] = useState<string | null>(null)
  const [ply, setPly] = useState(0)
  const [remaining, setRemaining] = useState(step.type === 'mate' ? step.n : 0)
  const [state, setState] = useState<StepState>(step.type === 'info' ? 'info' : 'todo')
  const [showSolution, setShowSolution] = useState(false)
  const [showHint, setShowHint] = useState(false)
  const [picked, setPicked] = useState<number | null>(null)
  const [wrongPicks, setWrongPicks] = useState<number[]>([])
  const [boardKey, setBoardKey] = useState(0)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    []
  )

  const chess = useMemo(() => new Chess(fen), [fen])
  const active = state === 'todo' || state === 'wrong'
  const boardStep = step.type === 'play' || step.type === 'mate'
  const canMove = boardStep && active

  /** Sıradaki doğru hamle (çözüm oku ve testler için). */
  const expected = useMemo(() => {
    if (!boardStep || !(active || state === 'failed')) return null
    if (step.type === 'play') return sol!.uci[ply] ?? null
    return findMateMove(fen, remaining)
  }, [boardStep, active, state, step, sol, ply, fen, remaining])

  const fail = (): void => {
    playSound('error')
    if (quiz) {
      setState('failed')
      setShowSolution(true)
    } else {
      setState('wrong')
      setBoardKey((k) => k + 1)
    }
  }
  const solve = (): void => {
    playSound('gameStart')
    setState('solved')
    setShowSolution(false)
  }

  const onMove = (from: Key, to: Key, promotion?: string): void => {
    if (!canMove) return
    const uci = `${from}${to}${promotion ?? ''}`
    if (step.type === 'play' && sol) {
      const alt = ply === 0 && sol.accept.includes(uci)
      if (uci !== sol.uci[ply] && !alt) return fail()
      const after = applyUci(fen, uci)
      setFen(after)
      setLastMove(uci)
      if (alt || ply + 1 >= sol.uci.length) return solve()
      playSound('move')
      setState('wait')
      setShowSolution(false)
      const reply = sol.uci[ply + 1]
      timer.current = setTimeout(() => {
        setFen(applyUci(after, reply))
        setLastMove(reply)
        setPly(ply + 2)
        setState('todo')
        playSound('move')
      }, REPLY_MS)
      return
    }
    if (step.type === 'mate') {
      const res = checkMateMove(fen, uci, remaining)
      if (res.result === 'wrong') return fail()
      setFen(applyUci(fen, uci))
      setLastMove(uci)
      if (res.result === 'mate') return solve()
      playSound('move')
      setState('wait')
      setShowSolution(false)
      timer.current = setTimeout(() => {
        setFen(res.fen!)
        setLastMove(res.reply!)
        setRemaining(remaining - 1)
        setState('todo')
        playSound('move')
      }, REPLY_MS)
    }
  }

  const choose = (i: number): void => {
    if (step.type !== 'choice' || !active) return
    setPicked(i)
    if (i === step.answer) return solve()
    playSound('error')
    if (quiz) setState('failed')
    else {
      setWrongPicks((w) => [...w, i])
      setState('wrong')
    }
  }

  const shapes = useMemo<DrawShape[]>(() => {
    const out: DrawShape[] = []
    if (fen === fen0 && state !== 'failed') {
      for (const [a, b] of step.arrows ?? []) out.push({ orig: a as Key, dest: b as Key, brush: 'blue' })
      for (const sq of step.squares ?? []) out.push({ orig: sq as Key, brush: 'yellow' })
    }
    if (showSolution && expected) {
      const [orig, dest] = uciKeys(expected)
      out.push({ orig, dest, brush: 'green' })
    }
    return out
  }, [fen, fen0, state, step, showSolution, expected])

  const dests = useMemo(() => (canMove ? destsOf(fen) : new Map<Key, Key[]>()), [canMove, fen])
  const [colRef, size] = useBoardSize(0, 40)
  // tahta yalnızca kullanıcının siyahla oynadığı alıştırmalarda çevrilir; anlatım adımları hep beyazdan
  const orientation = boardStep && fen0.split(' ')[1] === 'b' ? 'black' : 'white'
  const finished = state === 'info' || state === 'solved' || state === 'failed'
  const last = index + 1 >= steps.length
  const hint = step.type === 'play' || step.type === 'mate' ? step.hint : undefined

  const statusText =
    state === 'solved'
      ? t('les.correct')
      : state === 'failed'
        ? t('les.wrongQuiz')
        : state === 'wrong'
          ? t('les.wrong')
          : state === 'wait'
            ? t('les.wait')
            : step.type === 'mate'
              ? t('les.mateIn', { n: remaining })
              : step.type === 'choice'
                ? t('les.choose')
                : t('les.yourMove')

  return (
    <div
      className="play-screen lesson-screen"
      data-testid="lesson-screen"
      data-phase={quiz ? 'quiz' : 'steps'}
      data-index={index}
      data-type={step.type}
      data-state={state}
      data-expected={canMove ? (expected ?? '') : ''}
      data-answer={step.type === 'choice' ? step.answer : ''}
    >
      <div className="board-column" ref={colRef}>
        <div className="board-stack" style={{ width: size }}>
          <Board
            key={boardKey}
            size={size}
            fen={fen}
            orientation={orientation}
            turnColor={chess.turn() === 'w' ? 'white' : 'black'}
            movableColor={canMove ? (chess.turn() === 'w' ? 'white' : 'black') : undefined}
            dests={dests}
            lastMove={lastMove ? uciKeys(lastMove) : null}
            check={chess.inCheck()}
            autoShapes={shapes}
            onMove={onMove}
          />
        </div>
      </div>
      <aside className="side-panel">
        <div className="panel lesson-panel">
          <div className="puzzle-head">
            <Link to="/lessons" className="icon-btn" data-testid="lesson-back">
              <Icon name="prev" size={18} />
            </Link>
            <h2 className="grow" title={lesson.title}>
              {lesson.title}
            </h2>
            <span className="badge" data-testid="lesson-count">
              {quiz ? t('les.quizStep', { n: index + 1, total: steps.length }) : t('les.step', { n: index + 1, total: steps.length })}
            </span>
          </div>
          <div className="progress thin">
            <div className="progress-fill" style={{ width: `${((index + (finished ? 1 : 0)) / steps.length) * 100}%` }} />
          </div>
          <div className="panel-body">
            {step.title && <h3 className="lesson-step-title">{step.title}</h3>}
            <div className="lesson-text" data-testid="lesson-text">
              {step.text.split('\n').map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>

            {step.type === 'choice' && (
              <div className="choice-list">
                {step.options.map((o, i) => {
                  const reveal = finished && i === step.answer
                  const bad = wrongPicks.includes(i) || (state === 'failed' && picked === i)
                  return (
                    <button
                      key={i}
                      className={`choice ${reveal ? 'right' : ''} ${bad ? 'wrong' : ''}`}
                      disabled={!active || wrongPicks.includes(i)}
                      onClick={() => choose(i)}
                      data-testid={`opt-${i}`}
                    >
                      <span className="choice-letter">{String.fromCharCode(65 + i)}</span>
                      <span>{o}</span>
                    </button>
                  )
                })}
              </div>
            )}

            {step.type !== 'info' && (
              <div className={`status-box ${state === 'solved' ? 'ok' : state === 'wrong' || state === 'failed' ? 'bad' : ''}`} data-testid="lesson-status">
                {statusText}
              </div>
            )}
            {step.type !== 'info' && (state === 'solved' || state === 'failed') && (
              <div className="review-explain" data-testid="lesson-success">
                <p className="small">{step.success}</p>
              </div>
            )}
            {showHint && hint && active && (
              <div className="hint-box" data-testid="lesson-hint-text">
                {hint}
              </div>
            )}

            <div className="row gap wrap">
              {onPrev && (
                <button className="btn" onClick={onPrev} data-testid="lesson-prev">
                  <Icon name="prev" size={18} /> {t('les.prev')}
                </button>
              )}
              {!quiz && boardStep && active && hint && !showHint && (
                <button className="btn" onClick={() => setShowHint(true)} data-testid="lesson-hint">
                  <Icon name="hint" size={18} /> {t('puz.hint')}
                </button>
              )}
              {!quiz && boardStep && active && !showSolution && (state === 'wrong' || showHint || !hint) && (
                <button className="btn" onClick={() => setShowSolution(true)} data-testid="lesson-solution">
                  {t('les.showSolution')}
                </button>
              )}
              <button className="btn primary grow" disabled={!finished} onClick={() => onNext(state === 'solved')} data-testid="lesson-next">
                {last && !quiz ? t('les.toQuiz') : t('les.next')} <Icon name="next" size={18} />
              </button>
            </div>
            {onSkip && (
              <button className="btn ghost small" onClick={onSkip} data-testid="lesson-skip">
                {t('les.skipToQuiz')}
              </button>
            )}
          </div>
        </div>
      </aside>
    </div>
  )
}

function Result({
  lesson,
  outcome,
  onRetry,
  onReview
}: {
  lesson: Lesson
  outcome: Outcome
  onRetry: () => void
  onReview: () => void
}): React.JSX.Element {
  const t = useT()
  const nav = useNavigate()
  const lang = useLang()
  const pct = Math.round((outcome.correct / outcome.total) * 100)
  const passed = outcome.correct / outcome.total >= QUIZ_PASS
  const idx = LESSONS.findIndex((l) => l.id === lesson.id)
  const next = localize(LESSONS[idx + 1] ?? null, lang)

  return (
    <div className="page narrow">
      <div
        className="card center lesson-result"
        data-testid="lesson-result"
        data-score={pct}
        data-passed={passed ? '1' : '0'}
        data-done={outcome.progress.done ? '1' : '0'}
      >
        <span className="badge">{t('les.result')}</span>
        <h1>{lesson.title}</h1>
        <div className={`result-score ${passed ? 'ok' : 'bad'}`}>%{pct}</div>
        <p>{t('les.score', { correct: outcome.correct, total: outcome.total, pct })}</p>
        <div className={`status-box ${passed ? 'ok' : 'warn'}`}>{passed ? t('les.passed') : t('les.failed')}</div>
        {outcome.badge && (
          <div className="level-badge earned" data-testid="lesson-badge-won">
            <span className="level-badge-icon">
              <Icon name="check" size={20} />
            </span>
            <strong>{t('les.badgeWon', { name: tx(outcome.badge, lang) })}</strong>
          </div>
        )}
        {LESSON_PUZZLE_THEME[lesson.id] && (
          <div className="lesson-bridge" data-testid="lesson-bridge">
            <span className="muted small">{t('les.puzzleBridgeHint', { theme: themeName(LESSON_PUZZLE_THEME[lesson.id], lang) })}</span>
            <button
              className={`btn ${passed ? 'primary big' : ''}`}
              onClick={() => nav(`/puzzles/train?theme=${LESSON_PUZZLE_THEME[lesson.id]}&session=${LESSON_PUZZLE_COUNT}&lesson=${lesson.id}`)}
              data-testid="res-puzzles"
            >
              <Icon name="puzzle" size={18} /> {t('les.puzzleBridge', { n: LESSON_PUZZLE_COUNT })}
            </button>
          </div>
        )}
        <div className="row gap wrap center">
          {passed && next && (
            <button className="btn" onClick={() => nav(`/lessons/${next.id}`)} data-testid="res-next">
              {t('les.nextLesson')} <Icon name="next" size={18} />
            </button>
          )}
          <button className={`btn ${passed ? '' : 'primary big'}`} onClick={onRetry} data-testid="res-retry">
            <Icon name="repeat" size={18} /> {t('les.retryQuiz')}
          </button>
          <button className="btn" onClick={onReview} data-testid="res-review">
            {t('les.reviewLesson')}
          </button>
          <Link className="btn" to="/lessons" data-testid="res-back">
            {t('les.backToLessons')}
          </Link>
        </div>
      </div>
    </div>
  )
}
