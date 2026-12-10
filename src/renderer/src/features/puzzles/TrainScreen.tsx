import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import type { PuzzleAttemptResult, PuzzleRecord } from '@shared/puzzles'
import { Icon } from '@/components/Icon'
import { useLang, useT } from '@/i18n'
import { api } from '@/lib/api'
import { useProfile } from '@/store/profile'
import { toast } from '@/store/toast'
import { PanelHead, PuzzleExplanation, PuzzleLayout, RatingDelta, SolverStatus, formatWhen } from './PuzzleLayout'
import { openingName, themeName } from './themes'
import { useSolver, type SolverResult } from './useSolver'

type Difficulty = 'easier' | 'normal' | 'harder'
const DIFF_OFFSET: Record<Difficulty, number> = { easier: -300, normal: 0, harder: 300 }
const DIFF_KEY = 'hamle.puzzleDifficulty'

interface HistoryItem {
  id: string
  rating: number
  success: boolean
}

/** Dereceli bulmaca (/puzzles/rated) ve tema/açılış çalışması (/puzzles/train?theme=&opening=). */
export function TrainScreen(): React.JSX.Element {
  const t = useT()
  const lang = useLang()
  const [params] = useSearchParams()
  const theme = params.get('theme')
  const opening = params.get('opening')
  const mode = theme || opening ? 'theme' : 'rated'
  // Akıllı koç / ders köprüsü: belirli sayıda bulmacalık oturum (?session=6&lesson=l2-catal)
  const sessionTotal = Math.max(0, Math.min(30, Number(params.get('session')) || 0))
  const sessionLesson = params.get('lesson')
  const nav = useNavigate()
  const [extra, setExtra] = useState(0)

  const [puzzle, setPuzzle] = useState<PuzzleRecord | null>(null)
  const [empty, setEmpty] = useState(false)
  const [result, setResult] = useState<PuzzleAttemptResult | null>(null)
  const [history, setHistory] = useState<HistoryItem[]>([])
  const [diff, setDiff] = useState<Difficulty>(() => (localStorage.getItem(DIFF_KEY) as Difficulty) || 'normal')
  const shown = useRef<string[]>([])

  const loadNext = useCallback(async (): Promise<void> => {
    setResult(null)
    const rating = useProfile.getState().ratings.puzzle.rating
    const jitter = Math.round((Math.random() - 0.5) * 100)
    const next = await api().puzzles.next({
      target: rating + (mode === 'rated' ? DIFF_OFFSET[diff] : 0) + jitter,
      theme,
      opening,
      exclude: shown.current
    })
    if (!next) {
      setEmpty(true)
      setPuzzle(null)
      return
    }
    shown.current.push(next.id)
    setEmpty(false)
    setPuzzle(next)
  }, [mode, diff, theme, opening])

  useEffect(() => {
    shown.current = []
    setHistory([])
    void loadNext()
    // filtre değişince yeniden başla
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, opening])

  const onResult = useCallback(
    (r: SolverResult): void => {
      if (!puzzle) return
      const p = puzzle
      void api()
        .puzzles.attempt({ puzzleId: p.id, mode, success: r.success, timeMs: r.timeMs, hints: r.hints })
        .then((res) => {
          if (res.rating) useProfile.getState().setRating('puzzle', res.rating)
          setResult(res)
          setHistory((h) => [...h, { id: p.id, rating: p.rating, success: r.success && r.hints === 0 }])
        })
        .catch((e: unknown) => toast(String(e), 'error'))
    },
    [puzzle, mode]
  )

  const solver = useSolver(puzzle, { onWrong: 'retry', onResult })
  const rating = useProfile((s) => s.ratings.puzzle)

  const title =
    mode === 'rated'
      ? t('puz.mode.rated')
      : [theme ? themeName(theme, lang) : null, opening ? openingName(opening) : null].filter(Boolean).join(' · ')

  const changeDiff = (d: Difficulty): void => {
    setDiff(d)
    localStorage.setItem(DIFF_KEY, d)
  }

  const done = solver.phase === 'done'
  const sessionGoal = sessionTotal + extra
  const sessionOver = sessionTotal > 0 && history.length >= sessionGoal && done
  const sessionOk = history.filter((h) => h.success).length
  return (
    <PuzzleLayout solver={solver} testId="puzzle-train">
      <PanelHead
        title={title}
        right={
          <span className="badge rated" data-testid="train-rating">
            {Math.round(rating.rating)}
          </span>
        }
      />
      <div className="panel-body">
        {mode === 'rated' && (
          <div className="segmented small" role="group" aria-label={t('puz.difficulty')}>
            {(['easier', 'normal', 'harder'] as Difficulty[]).map((d) => (
              <button key={d} className={diff === d ? 'active' : ''} onClick={() => changeDiff(d)} data-testid={`diff-${d}`}>
                {t(`puz.diff.${d}`)}
              </button>
            ))}
          </div>
        )}

        {empty ? (
          <div className="status-box" data-testid="puzzle-empty">
            {t('puz.noMore')}
          </div>
        ) : (
          <SolverStatus solver={solver} rated />
        )}

        {result && result.rating && (
          <div className="rating-change" data-testid="puzzle-rating-change">
            <span className="muted">{t('puz.rating')}</span>
            <strong>{Math.round(result.rating.rating)}</strong>
            <RatingDelta delta={result.delta} />
          </div>
        )}
        {result?.card && (
          <p className="muted small">
            {result.card.intervalDays === 0 ? t('puz.addedToReview') : t('puz.nextReview', { when: formatWhen(result.card.dueAt, Date.now(), t) })}
          </p>
        )}

        {done && puzzle && <PuzzleExplanation puzzle={puzzle} />}

        {sessionTotal > 0 && (
          <div className="coach-session" data-testid="coach-session" data-done={sessionOver ? '1' : '0'}>
            <div className="row gap">
              <span className="badge">{t('coachSession.badge')}</span>
              <span className="muted small grow">{t('coachSession.progress', { done: Math.min(history.length, sessionGoal), total: sessionGoal })}</span>
            </div>
            <div className="progress">
              <div className="progress-fill" style={{ width: `${(Math.min(history.length, sessionGoal) / Math.max(1, sessionGoal)) * 100}%` }} />
            </div>
            {sessionOver && (
              <>
                <div className="status-box ok" data-testid="coach-session-done">
                  {t('coachSession.done', { ok: sessionOk, total: history.length })}
                </div>
                <div className="row gap wrap">
                  <button className="btn primary" onClick={() => nav('/')} data-testid="coach-session-home">
                    <Icon name="home" size={16} /> {t('coachSession.home')}
                  </button>
                  {sessionLesson && (
                    <button className="btn" onClick={() => nav(`/lessons/${sessionLesson}`)} data-testid="coach-session-lesson">
                      <Icon name="lessons" size={16} /> {t('coachSession.lesson')}
                    </button>
                  )}
                  <button
                    className="btn ghost"
                    onClick={() => {
                      setExtra((x) => x + 5)
                      void loadNext()
                    }}
                    data-testid="coach-session-more"
                  >
                    {t('coachSession.more')}
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {done && !sessionOver && (
          <button className="btn primary big" onClick={() => void loadNext()} data-testid="puzzle-next" autoFocus>
            {t('puz.next')} <Icon name="next" size={18} />
          </button>
        )}

        {history.length > 0 && (
          <div className="session-history">
            <div className="muted small">{t('puz.session')}</div>
            <div className="chips-row">
              {history.map((h) => (
                <span key={h.id} className={`result-chip ${h.success ? 'win' : 'loss'}`} title={`#${h.id}`}>
                  {h.rating}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </PuzzleLayout>
  )
}
