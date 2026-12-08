import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { MyPuzzle, MyPuzzleCounts } from '@shared/api'
import { Icon } from '@/components/Icon'
import { ClassBadge } from '@/features/review/ReviewParts'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { toast } from '@/store/toast'
import { PanelHead, PuzzleLayout, SolverStatus, formatWhen } from './PuzzleLayout'
import { useSolver, type SolverResult } from './useSolver'
import type { MoveClass } from '@shared/review'

/** Kendi oyunlarındaki hatalardan üretilen bulmacalar (aralıklı tekrar). */
export function MyPuzzlesScreen(): React.JSX.Element {
  const t = useT()
  const [puzzle, setPuzzle] = useState<MyPuzzle | null>(null)
  const [counts, setCounts] = useState<MyPuzzleCounts | null>(null)
  const [loading, setLoading] = useState(true)
  const [nextAt, setNextAt] = useState<number | null>(null)
  const done = useRef<number[]>([])

  const load = useCallback(async () => {
    setLoading(true)
    setNextAt(null)
    const [p, c] = await Promise.all([api().myPuzzles.next(done.current), api().myPuzzles.counts()])
    setPuzzle(p)
    setCounts(c)
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const onResult = useCallback(
    (r: SolverResult) => {
      if (!puzzle) return
      done.current.push(puzzle.dbId)
      void api()
        .myPuzzles.attempt(puzzle.dbId, r.success, r.timeMs, r.hints)
        .then((res) => setNextAt(res.dueAt))
        .catch((e: unknown) => toast(String(e), 'error'))
    },
    [puzzle]
  )
  const solver = useSolver(puzzle, { onWrong: 'retry', onResult })

  return (
    <PuzzleLayout solver={solver} testId="puzzle-mine">
      <PanelHead
        title={t('puz.mode.mine')}
        right={
          counts && (
            <span className="badge" data-testid="mine-due">
              {t('puz.reviewDue', { n: counts.due })}
            </span>
          )
        }
      />
      <div className="panel-body">
        {!loading && !puzzle && (
          <div className="review-empty" data-testid="mine-empty">
            <Icon name="check" size={32} />
            <p>{counts && counts.total > 0 ? t('puz.mineAllDone') : t('puz.mineEmpty')}</p>
            <Link className="btn" to="/library">
              {t('nav.library')}
            </Link>
          </div>
        )}
        {puzzle && (
          <>
            <div className="review-explain">
              <div className="row gap">
                <ClassBadge cls={puzzle.cls as MoveClass} size={22} />
                <span>
                  {t('puz.mineFrom', { white: puzzle.white, black: puzzle.black })}{' '}
                  <Link to={`/review/${puzzle.gameId}`} data-testid="mine-game-link">
                    {t('puz.mineOpenGame')}
                  </Link>
                </span>
              </div>
            </div>
            <SolverStatus solver={solver} rated={false} />
            {solver.phase === 'done' && (
              <>
                {nextAt && (
                  <p className="muted small" data-testid="mine-next-at">
                    {t('puz.review.nextAt', { when: formatWhen(nextAt, Date.now(), t) })}
                  </p>
                )}
                <button className="btn primary big" onClick={() => void load()} data-testid="puzzle-next">
                  {t('puz.next')} <Icon name="next" size={18} />
                </button>
              </>
            )}
          </>
        )}
      </div>
    </PuzzleLayout>
  )
}
