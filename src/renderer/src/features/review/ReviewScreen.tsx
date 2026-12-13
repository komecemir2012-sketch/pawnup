import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { WEB_LOCKED } from '@/lib/platform'
import { TasterCta } from '@/features/web/taster'
import { Chess } from 'chess.js'
import type { DrawShape } from 'chessground/draw'
import { formatScore } from '@shared/evaluation'
import { openingName } from '@shared/openings'
import {
  BAD_CLASSES,
  MOVE_CLASSES,
  moveLabel,
  reviewSummary,
  selfTestItems,
  type GamePhase,
  type MoveReview,
  type SummaryItem
} from '@shared/review'
import type { GameDetail } from '@shared/api'
import { Board } from '@/components/Board'
import { EvalBar } from '@/components/EvalBar'
import { Icon } from '@/components/Icon'
import type { ReviewPreset } from '@/engine/analyzeGame'
import { useBoardSize } from '@/features/play/hooks'
import { useLang, useT, type TFunction, type TKey } from '@/i18n'
import { api } from '@/lib/api'
import { toast } from '@/store/toast'
import { lineOf, moveInfo, uciKeys } from './line'
import { ClassBadge, classLabel, EvalGraph, ReviewMoveList, SquareBadge } from './ReviewParts'
import { userColorOf, useReviewQueue } from './reviewQueue'
import { fmtSan } from '@/lib/notation'
import { gameCoachNotes } from '@shared/coach'
import { CoachNotes } from './CoachNotes'
import { AskCoach } from './AskCoach'

const EVAL_W = 26
const NAME_H = 34

/** Özet maddesini çevirir (evre adları ve taş adları da çevrilir). */
export function summaryText(t: TFunction, item: SummaryItem): string {
  const params: Record<string, string | number> = { ...(item.params ?? {}) }
  for (const k of ['best', 'worst'] as const) {
    if (item.key === 'rev.sum.phases' && typeof params[k] === 'string') params[k] = t(`rev.phase.${params[k] as GamePhase}` as TKey)
  }
  if (typeof params.piece === 'string' && params.piece) params.piece = t(`piece.${params.piece}` as TKey)
  return t(item.key as TKey, params)
}

/** Tek hamlenin açıklaması: sınıf + en iyi hamle + neden. */
export function moveExplanation(t: TFunction, m: MoveReview, label: string): string[] {
  const out = [t(`rev.explain.${m.cls}` as TKey, { move: label })]
  if (BAD_CLASSES.has(m.cls) && m.bestSan) {
    out.push(
      summaryText(t, {
        key: `rev.why.${m.reason ?? 'positional'}`,
        params: { best: fmtSan(m.bestSan), piece: m.piece ?? '', mate: m.mateIn ?? 0, before: Math.round(m.winBefore), after: Math.round(m.winAfter) }
      })
    )
  }
  return out
}

export function ReviewScreen(): React.JSX.Element {
  const { id } = useParams()
  const gameId = Number(id)
  const t = useT()
  const lang = useLang()
  const nav = useNavigate()
  const job = useReviewQueue((s) => s.jobs[gameId])
  const finished = useReviewQueue((s) => s.finished[gameId] ?? 0)
  const request = useReviewQueue((s) => s.request)
  const cancel = useReviewQueue((s) => s.cancel)

  const [game, setGame] = useState<GameDetail | null | undefined>(undefined)
  const [ply, setPly] = useState(0)
  const [orientation, setOrientation] = useState<'white' | 'black'>('white')
  const [preset, setPreset] = useState<ReviewPreset | null>(null)

  useEffect(() => {
    void api()
      .games.get(gameId)
      .then((g) => setGame(g))
      .catch(() => setGame(null))
  }, [gameId, finished])

  const line = useMemo(() => {
    if (!game) return null
    try {
      return lineOf(game.pgn)
    } catch {
      return null
    }
  }, [game])
  const review = game?.review ?? null
  const userColor = game ? userColorOf(game) : null
  const coach = useMemo(() => {
    if (!review || !line) return null
    try {
      return gameCoachNotes(review, line.moves)
    } catch {
      return null
    }
  }, [review, line])

  useEffect(() => {
    if (game) setOrientation(userColorOf(game) === 'b' ? 'black' : 'white')
  }, [game?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const n = line?.moves.length ?? 0
  const go = (p: number): void => setPly(Math.max(0, Math.min(n, p)))

  // ?ply=N (Koçum → "Örnek"): oyun yüklenince o hamleye git
  const [search] = useSearchParams()
  const startPly = Number(search.get('ply') ?? '')
  useEffect(() => {
    if (n > 0 && Number.isInteger(startPly) && startPly > 0) setPly(Math.min(n, startPly))
  }, [n, startPly])

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      if (e.key === 'ArrowLeft') setPly((p) => Math.max(0, p - 1))
      else if (e.key === 'ArrowRight') setPly((p) => Math.min(n, p + 1))
      else if (e.key === 'Home' || e.key === 'ArrowUp') setPly(0)
      else if (e.key === 'End' || e.key === 'ArrowDown') setPly(n)
      else if (e.key === 'f') setOrientation((o) => (o === 'white' ? 'black' : 'white'))
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [n])

  const [colRef, size] = useBoardSize(EVAL_W + 6, 2 * NAME_H + 28)
  const fen = line?.fens[ply] ?? new Chess().fen()
  const chess = useMemo(() => new Chess(fen), [fen])
  const current: MoveReview | null = review && ply > 0 ? (review.moves[ply - 1] ?? null) : null
  const lastMove = line && ply > 0 ? uciKeys(line.moves[ply - 1]) : null

  const shapes = useMemo<DrawShape[]>(() => {
    if (!current || !current.best || !BAD_CLASSES.has(current.cls)) return []
    const [orig, dest] = uciKeys(current.best)
    return [{ orig, dest, brush: 'green' }]
  }, [current])

  const selfTests = useMemo(
    () => (review && line ? selfTestItems(review, line.moves, userColor ?? null) : []),
    [review, line, userColor]
  )
  const summary = useMemo(() => (review ? reviewSummary(review, userColor) : []), [review, userColor])

  if (game === undefined) return <div className="page" />
  if (game === null || !line) {
    return (
      <div className="page narrow">
        <div className="card" data-testid="review-missing">
          <p>{t('rev.notFound')}</p>
          <Link to="/library">{t('nav.library')}</Link>
        </div>
      </div>
    )
  }

  const start = moveInfo(line.startFen)
  const nameBar = (side: 'w' | 'b'): React.JSX.Element => {
    const acc = review ? (side === 'w' ? review.white.accuracy : review.black.accuracy) : null
    return (
      <div className="review-name">
        <span className={`turn-dot ${side === 'w' ? 'white' : 'black'}`} />
        <strong className="grow">{side === 'w' ? game.white : game.black}</strong>
        {acc !== null && <span className="acc-chip">{acc.toFixed(1)}</span>}
      </div>
    )
  }
  const top: 'w' | 'b' = orientation === 'white' ? 'b' : 'w'
  const running = job && (job.status === 'running' || job.status === 'queued')
  const pct = job && job.total > 0 ? Math.round((job.done / job.total) * 100) : 0
  const openingLabel = review?.opening ?? (game.opening ? { eco: game.eco ?? '', name: game.opening } : null)

  return (
    <div className="play-screen review-screen" data-testid="review-screen" data-reviewed={review ? 'yes' : 'no'} data-ply={ply}>
      <div className="board-column" ref={colRef}>
        <div className="board-stack" style={{ width: size + EVAL_W + 6 }}>
          {nameBar(top)}
          <div className="board-row">
            <EvalBar score={review ? review.evals[ply] : null} orientation={orientation} height={size} />
            <div className="board-wrap" style={{ width: size, height: size }}>
              <Board
                size={size}
                fen={fen}
                orientation={orientation}
                turnColor={chess.turn() === 'w' ? 'white' : 'black'}
                lastMove={lastMove}
                check={chess.inCheck()}
                autoShapes={shapes}
                viewOnly
              />
              {current && lastMove && <SquareBadge square={lastMove[1]} cls={current.cls} boardSize={size} orientation={orientation} />}
            </div>
          </div>
          {nameBar(top === 'w' ? 'b' : 'w')}
        </div>
      </div>

      <aside className="side-panel">
        <div className="panel review-panel">
          <div className="puzzle-head">
            <Link to="/library" className="icon-btn" data-testid="review-back" title={t('nav.library')}>
              <Icon name="prev" />
            </Link>
            <h2 className="grow">{t('rev.title')}</h2>
            <button className="icon-btn" onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))} title={t('play.flip')}>
              <Icon name="flip" />
            </button>
          </div>

          <div className="panel-body">
            <div className="review-meta muted small">
              <span>
                {game.white} – {game.black} · <strong>{game.result}</strong>
              </span>
              {openingLabel && (
                <span data-testid="review-opening">
                  {openingLabel.eco} {openingName(openingLabel.name, lang)}
                </span>
              )}
            </div>

            {!review && (
              <div className="card review-start" data-testid="review-start-box">
                {running ? (
                  <>
                    <div className="row between">
                      <strong>{job.status === 'queued' ? t('rev.queued') : t('rev.analyzing')}</strong>
                      <span className="mono" data-testid="review-progress">
                        %{pct}
                      </span>
                    </div>
                    <div className="progress">
                      <div className="progress-fill" style={{ width: `${pct}%` }} />
                    </div>
                    <p className="muted small">{t('rev.backgroundNote')}</p>
                    <button className="btn small ghost" onClick={() => cancel(gameId)}>
                      {t('common.cancel')}
                    </button>
                  </>
                ) : (
                  <>
                    <p className="muted">{t('rev.intro')}</p>
                    <div className="segmented small">
                      {(['fast', 'normal', 'deep'] as ReviewPreset[]).map((p) => (
                        <button
                          key={p}
                          className={(preset ?? 'normal') === p ? 'active' : ''}
                          onClick={() => setPreset(p)}
                          data-testid={`review-preset-${p}`}
                        >
                          {t(`rev.preset.${p}` as TKey)}
                        </button>
                      ))}
                    </div>
                    <button className="btn primary big" onClick={() => request(gameId, preset ?? undefined)} data-testid="review-start">
                      <Icon name="analysis" size={18} /> {t('rev.start')}
                    </button>
                    {job?.status === 'error' && <p className="neg small">{t('rev.failed')}</p>}
                  </>
                )}
              </div>
            )}

            {review && (
              <>
                <div className="acc-row">
                  <div className="acc-card">
                    <span className="muted small">{game.white}</span>
                    <strong data-testid="acc-white">{review.white.accuracy.toFixed(1)}</strong>
                  </div>
                  <div className="acc-card dark">
                    <span className="muted small">{game.black}</span>
                    <strong data-testid="acc-black">{review.black.accuracy.toFixed(1)}</strong>
                  </div>
                </div>
                <div className="muted small center">{t('rev.accuracy')}</div>

                <EvalGraph evals={review.evals} moves={review.moves} current={ply} onSelect={go} />

                <div className="review-explain" data-testid="review-explain">
                  {current ? (
                    <>
                      <div className="row gap">
                        <ClassBadge cls={current.cls} size={24} />
                        <strong className="grow">{t(classLabel(current.cls))}</strong>
                        <span className="mono">{formatScore(current.scoreAfter)}</span>
                      </div>
                      {moveExplanation(t, current, moveLabel(review, current.ply)).map((s, i) => (
                        <p key={i} className="small">
                          {s}
                        </p>
                      ))}
                      {current.bestLine.length > 1 && BAD_CLASSES.has(current.cls) && (
                        <p className="muted small mono">
                          {t('rev.bestLine')}: {current.bestLine.join(' ')}
                        </p>
                      )}
                      <CoachNotes notes={coach?.[current.ply] ?? []} />
                      {line && line.fens[current.ply] && (
                        <AskCoach review={review} ply={current.ply} fenBefore={line.fens[current.ply]} uci={current.uci} />
                      )}
                    </>
                  ) : (
                    <p className="muted small">{t('rev.pickMove')}</p>
                  )}
                </div>

                <table className="class-table" data-testid="review-counts">
                  <tbody>
                    {MOVE_CLASSES.map((c) => (
                      <tr key={c} className={review.white.counts[c] + review.black.counts[c] === 0 ? 'zero' : ''}>
                        <td className="num" data-testid={`count-w-${c}`}>
                          {review.white.counts[c]}
                        </td>
                        <td>
                          <span className="row gap center-row">
                            <ClassBadge cls={c} size={18} /> {t(classLabel(c))}
                          </span>
                        </td>
                        <td className="num" data-testid={`count-b-${c}`}>
                          {review.black.counts[c]}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="review-summary" data-testid="review-summary">
                  <h3>{t('rev.summary')}</h3>
                  <ul>
                    {summary.map((s, i) => (
                      <li key={i}>{summaryText(t, s)}</li>
                    ))}
                  </ul>
                  {review.critical.length > 0 && (
                    <div className="chips-row">
                      <span className="muted small">{t('rev.critical')}:</span>
                      {review.critical.map((p) => (
                        <button key={p} className="chip" onClick={() => go(p + 1)} data-testid={`critical-${p}`}>
                          <ClassBadge cls={review.moves[p].cls} size={14} /> {moveLabel(review, p)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            <ReviewMoveList
              moves={review?.moves ?? null}
              sans={line.sans}
              current={ply}
              startTurn={start.turn}
              startMoveNumber={start.number}
              onSelect={go}
            />
          </div>

          <div className="nav-row">
            <button className="icon-btn" onClick={() => go(0)} disabled={ply === 0}>
              <Icon name="first" />
            </button>
            <button className="icon-btn" onClick={() => go(ply - 1)} disabled={ply === 0} data-testid="review-prev">
              <Icon name="prev" />
            </button>
            <button className="icon-btn" onClick={() => go(ply + 1)} disabled={ply === n} data-testid="review-next">
              <Icon name="next" />
            </button>
            <button className="icon-btn" onClick={() => go(n)} disabled={ply === n}>
              <Icon name="last" />
            </button>
          </div>

          <div className="action-grid">
            <button
              className="btn primary"
              disabled={!review || selfTests.length === 0}
              onClick={() => nav(`/review/${gameId}/test`)}
              data-testid="review-selftest"
            >
              <Icon name="target" size={18} /> {t('rev.selfTest', { n: selfTests.length })}
            </button>
            <button className="btn" onClick={() => nav(`/analysis?game=${gameId}&ply=${ply}`)} data-testid="review-open-analysis">
              <Icon name="analysis" size={18} /> {t('rev.openAnalysis')}
            </button>
            {review && (
              <button
                className="btn"
                disabled={!!running}
                onClick={() => {
                  request(gameId, 'deep')
                  toast(t('rev.reanalyzing'), 'info')
                }}
                data-testid="review-deep"
              >
                <Icon name="repeat" size={18} /> {t('rev.deeper')}
              </button>
            )}
            <button className="btn" onClick={() => void api().files.copyText(game.pgn).then(() => toast(t('play.copied'), 'success'))}>
              <Icon name="copy" size={18} /> {t('play.copyPgn')}
            </button>
          </div>
          {WEB_LOCKED && <TasterCta compact />}
        </div>
      </aside>
    </div>
  )
}
