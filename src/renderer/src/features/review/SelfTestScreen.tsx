import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { GameDetail } from '@shared/api'
import type { PuzzleRecord } from '@shared/puzzles'
import { moveLabel, selfTestItems, type SelfTestItem } from '@shared/review'
import { Icon } from '@/components/Icon'
import { SolverStatus, PuzzleLayout } from '@/features/puzzles/PuzzleLayout'
import { useSolver } from '@/features/puzzles/useSolver'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { lineOf } from './line'
import { ClassBadge, classLabel } from './ReviewParts'
import { userColorOf } from './reviewQueue'
import { fmtSan } from '@/lib/notation'

export function toPuzzle(id: string, it: Pick<SelfTestItem, 'fen' | 'moves' | 'alts'>): PuzzleRecord {
  return { id, fen: it.fen, moves: it.moves, alts: it.alts, rating: 0, rd: 0, popularity: 0, plays: 0, themes: [], openings: [] }
}

/** "Kendini test et": incelenen oyundaki hatalı anlarda doğru hamleyi bulma. */
export function SelfTestScreen(): React.JSX.Element {
  const { id } = useParams()
  const gameId = Number(id)
  const t = useT()
  const [game, setGame] = useState<GameDetail | null>(null)
  const [index, setIndex] = useState(0)
  const [results, setResults] = useState<boolean[]>([])

  useEffect(() => {
    void api().games.get(gameId).then(setGame)
  }, [gameId])

  const items = useMemo(() => {
    if (!game?.review) return []
    return selfTestItems(game.review, lineOf(game.pgn).moves, userColorOf(game))
  }, [game])
  const item = items[index] ?? null
  const puzzle = useMemo(() => (item ? toPuzzle(`t${gameId}-${item.ply}`, item) : null), [item, gameId])

  const solver = useSolver(puzzle, {
    onWrong: 'retry',
    onResult: (r) => setResults((prev) => (prev.length > index ? prev : [...prev, r.success]))
  })

  const finished = items.length > 0 && index >= items.length
  const correct = results.filter(Boolean).length
  const played = item && game?.review ? game.review.moves[item.ply] : null

  return (
    <PuzzleLayout solver={solver} testId="selftest">
      <div className="panel-head puzzle-head">
        <Link to={`/review/${gameId}`} className="icon-btn" data-testid="selftest-back">
          <Icon name="prev" size={18} />
        </Link>
        <h2 className="grow">{t('rev.selfTestTitle')}</h2>
        {items.length > 0 && !finished && (
          <span className="badge" data-testid="selftest-count">
            {index + 1}/{items.length}
          </span>
        )}
      </div>
      <div className="panel-body">
        {items.length === 0 && game && <p className="muted">{t('rev.selfTestNone')}</p>}
        {finished ? (
          <div className="run-over" data-testid="selftest-result">
            <div className="game-over-title">{t('rev.selfTestResult', { n: correct, total: items.length })}</div>
            <Link className="btn primary big" to={`/review/${gameId}`}>
              {t('rev.backToReview')}
            </Link>
          </div>
        ) : (
          item &&
          played &&
          game?.review && (
            <>
              <div className="review-explain">
                <div className="row gap">
                  <ClassBadge cls={played.cls} size={22} />
                  <span>
                    {t('rev.selfTestPrompt', { move: moveLabel(game.review, item.ply), cls: t(classLabel(played.cls)) })}
                  </span>
                </div>
              </div>
              <SolverStatus solver={solver} rated={false} />
              {solver.phase === 'done' && (
                <>
                  <p className="small" data-testid="selftest-answer">
                    {t('rev.selfTestAnswer', { best: played.bestSan ? fmtSan(played.bestSan) : '—', played: fmtSan(played.san) })}
                  </p>
                  <button className="btn primary big" onClick={() => setIndex((i) => i + 1)} data-testid="selftest-next">
                    {index + 1 < items.length ? t('rev.nextQuestion') : t('rev.finish')} <Icon name="next" size={18} />
                  </button>
                </>
              )}
            </>
          )
        )}
      </div>
    </PuzzleLayout>
  )
}
