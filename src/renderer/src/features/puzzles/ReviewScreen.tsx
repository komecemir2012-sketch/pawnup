import { useCallback, useEffect, useRef, useState } from 'react'
import type { PuzzleAttemptResult, PuzzleRecord, ReviewCounts } from '@shared/puzzles'
import { Icon } from '@/components/Icon'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { toast } from '@/store/toast'
import { PanelHead, PuzzleExplanation, PuzzleLayout, SolverStatus, formatWhen } from './PuzzleLayout'
import { useSolver, type SolverResult } from './useSolver'

type Counts = ReviewCounts & { nextDueAt: number | null }

/** Tekrar kutusu: vadesi gelen yanlış bulmacalar SM-2 sırasıyla. */
export function ReviewScreen(): React.JSX.Element {
  const t = useT()
  const [puzzle, setPuzzle] = useState<PuzzleRecord | null>(null)
  const [counts, setCounts] = useState<Counts | null>(null)
  const [result, setResult] = useState<PuzzleAttemptResult | null>(null)
  const [finished, setFinished] = useState(false)
  const [reviewed, setReviewed] = useState(0)
  const shown = useRef<string[]>([])

  const loadNext = useCallback(async (): Promise<void> => {
    setResult(null)
    const [next, c] = await Promise.all([api().puzzles.reviewNext(shown.current), api().puzzles.reviewCounts()])
    setCounts(c)
    if (!next) {
      setPuzzle(null)
      setFinished(true)
      return
    }
    shown.current.push(next.id)
    setPuzzle(next)
  }, [])

  useEffect(() => {
    void loadNext()
  }, [loadNext])

  const onResult = useCallback(
    (r: SolverResult): void => {
      if (!puzzle) return
      void api()
        .puzzles.attempt({ puzzleId: puzzle.id, mode: 'review', success: r.success, timeMs: r.timeMs, hints: r.hints })
        .then((res) => {
          setResult(res)
          setReviewed((n) => n + 1)
        })
        .catch((e: unknown) => toast(String(e), 'error'))
    },
    [puzzle]
  )
  const solver = useSolver(puzzle, { onWrong: 'retry', onResult })
  const done = solver.phase === 'done'

  return (
    <PuzzleLayout solver={solver} testId="puzzle-review">
      <PanelHead
        title={t('puz.mode.review')}
        right={counts ? <span className="badge" data-testid="review-due">{counts.due}</span> : undefined}
      />
      <div className="panel-body">
        {counts && <p className="muted small">{t('puz.review.counts', { total: counts.total, learned: counts.learned })}</p>}

        {finished ? (
          <div className="review-empty" data-testid="review-empty">
            <div className="status-box ok">{reviewed > 0 ? t('puz.review.done') : t('puz.review.empty')}</div>
            {counts?.nextDueAt && (
              <p className="muted">{t('puz.review.nextAt', { when: formatWhen(counts.nextDueAt, Date.now(), t) })}</p>
            )}
            <p className="muted small">{t('puz.review.explain')}</p>
          </div>
        ) : (
          <SolverStatus solver={solver} rated={false} />
        )}

        {result?.card && (
          <p className="muted small" data-testid="review-next-at">
            {t('puz.nextReview', { when: formatWhen(result.card.dueAt, Date.now(), t) })}
          </p>
        )}
        {done && puzzle && <PuzzleExplanation puzzle={puzzle} />}
        {done && (
          <button className="btn primary big" onClick={() => void loadNext()} data-testid="puzzle-next" autoFocus>
            {t('puz.next')} <Icon name="next" size={18} />
          </button>
        )}
      </div>
    </PuzzleLayout>
  )
}
