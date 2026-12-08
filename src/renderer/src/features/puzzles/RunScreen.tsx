import { useCallback, useEffect, useRef, useState } from 'react'
import { RUN_CONFIG, type PuzzleRecord, type RunMode, type RunSaveResult } from '@shared/puzzles'
import { Icon } from '@/components/Icon'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { playSound } from '@/lib/sound'
import { toast } from '@/store/toast'
import { useNow } from '@/features/play/hooks'
import { formatClock } from '@/components/PlayerBar'
import { PanelHead, PuzzleLayout } from './PuzzleLayout'
import { usePuzzleMeta } from './puzzleStore'
import { useSolver, type SolverResult } from './useSolver'

type RunPhase = 'ready' | 'loading' | 'running' | 'over'
type EndReason = 'time' | 'strikes' | 'stopped'

interface RunItem {
  id: string
  rating: number
  success: boolean
}

const NEXT_DELAY_OK = 250
const NEXT_DELAY_FAIL = 900

/** Puzzle Rush (3/5 dk) ve Survival (süresiz, 3 hata). */
export function RunScreen({ mode }: { mode: RunMode }): React.JSX.Element {
  const t = useT()
  const cfg = RUN_CONFIG[mode]
  const bestRuns = usePuzzleMeta((s) => s.stats?.bestRuns)
  const refreshMeta = usePuzzleMeta((s) => s.refresh)

  const [phase, setPhase] = useState<RunPhase>('ready')
  const [queue, setQueue] = useState<PuzzleRecord[]>([])
  const [index, setIndex] = useState(0)
  const [items, setItems] = useState<RunItem[]>([])
  const [endsAt, setEndsAt] = useState<number | null>(null)
  const [endReason, setEndReason] = useState<EndReason | null>(null)
  const [saved, setSaved] = useState<RunSaveResult | null>(null)
  const startedAt = useRef(0)
  const fetching = useRef(false)

  useEffect(() => {
    void refreshMeta()
  }, [refreshMeta])

  const current = phase === 'running' ? (queue[index] ?? null) : null
  const score = items.filter((i) => i.success).length
  const strikes = items.length - score

  const end = useCallback(
    (reason: EndReason, finalItems: RunItem[]): void => {
      setPhase((p) => {
        if (p !== 'running') return p
        const s = finalItems.filter((i) => i.success).length
        void api()
          .puzzles.saveRun(mode, s, finalItems.length - s, performance.now() - startedAt.current)
          .then((r) => {
            setSaved(r)
            if (r.isRecord && s > 0) playSound('gameEnd')
            void refreshMeta()
          })
        return 'over'
      })
      setEndReason(reason)
      setEndsAt(null)
    },
    [mode, refreshMeta]
  )

  const onResult = useCallback(
    (r: SolverResult): void => {
      const p = queue[index]
      if (!p) return
      void api()
        .puzzles.attempt({ puzzleId: p.id, mode, success: r.success, timeMs: r.timeMs, hints: r.hints })
        .catch((e: unknown) => toast(String(e), 'error'))
    },
    [queue, index, mode]
  )

  const onFinished = useCallback(
    ({ success }: { success: boolean }): void => {
      const p = queue[index]
      if (!p) return
      const nextItems = [...items, { id: p.id, rating: p.rating, success }]
      setItems(nextItems)
      const fails = nextItems.filter((i) => !i.success).length
      if (fails >= cfg.strikes) {
        setTimeout(() => end('strikes', nextItems), NEXT_DELAY_FAIL)
        return
      }
      setTimeout(() => setIndex((i) => i + 1), success ? NEXT_DELAY_OK : NEXT_DELAY_FAIL)
    },
    [queue, index, items, cfg.strikes, end]
  )

  const solver = useSolver(current, { onWrong: 'end', onResult, onFinished })

  // kuyruk azalınca yenilerini getir
  useEffect(() => {
    if (phase !== 'running' || fetching.current || index < queue.length - 8) return
    fetching.current = true
    const last = queue[queue.length - 1]
    void api()
      .puzzles.ladder({
        start: (last?.rating ?? cfg.start) + cfg.step,
        step: cfg.step,
        count: cfg.batch,
        exclude: queue.map((p) => p.id)
      })
      .then((more) => setQueue((q) => [...q, ...more]))
      .finally(() => {
        fetching.current = false
      })
  }, [phase, index, queue, cfg])

  // kuyruk tükendiyse bitir
  useEffect(() => {
    if (phase === 'running' && queue.length > 0 && index >= queue.length && !fetching.current) end('stopped', items)
  }, [phase, index, queue.length, items, end])

  // saat
  const now = useNow(phase === 'running' && endsAt ? 200 : null)
  const remaining = endsAt ? Math.max(0, endsAt - now) : null
  useEffect(() => {
    if (phase === 'running' && remaining !== null && remaining <= 0) end('time', items)
  }, [phase, remaining, items, end])

  const start = async (): Promise<void> => {
    setPhase('loading')
    setItems([])
    setIndex(0)
    setSaved(null)
    setEndReason(null)
    const list = await api().puzzles.ladder({ start: cfg.start, step: cfg.step, count: cfg.batch })
    if (list.length === 0) {
      setPhase('ready')
      toast(t('puz.noMore'), 'error')
      return
    }
    setQueue(list)
    startedAt.current = performance.now()
    setEndsAt(cfg.timeMs ? performance.now() + cfg.timeMs : null)
    playSound('gameStart')
    setPhase('running')
  }

  const title = t(mode === 'rush3' ? 'puz.mode.rush3' : mode === 'rush5' ? 'puz.mode.rush5' : 'puz.mode.survival')
  const desc = t(mode === 'survival' ? 'puz.mode.survivalDesc' : 'puz.mode.rushDesc')
  const best = bestRuns?.[mode] ?? 0
  const missed = items.filter((i) => !i.success).length

  return (
    <PuzzleLayout solver={solver} testId={`run-${mode}`}>
      <PanelHead title={title} right={<span className="badge">{t('puz.best', { n: Math.max(best, saved?.best ?? 0) })}</span>} />
      <div className="panel-body">
        {phase === 'ready' || phase === 'loading' ? (
          <>
            <p className="muted">{desc}</p>
            <button
              className="btn primary big"
              onClick={() => void start()}
              disabled={phase === 'loading'}
              data-testid="run-start"
            >
              <Icon name="play" size={18} /> {t('puz.run.start')}
            </button>
          </>
        ) : (
          <>
            <div className="run-stats">
              <div className="run-stat">
                <span className="muted small">{t('puz.run.score')}</span>
                <strong data-testid="run-score">{score}</strong>
              </div>
              {cfg.timeMs && (
                <div className={`run-stat ${remaining !== null && remaining < 20_000 ? 'low' : ''}`}>
                  <span className="muted small">{t('puz.run.time')}</span>
                  <strong className="mono" data-testid="run-time">
                    {formatClock(remaining ?? 0)}
                  </strong>
                </div>
              )}
              <div className="run-stat">
                <span className="muted small">{t('puz.run.strikes')}</span>
                <span className="strikes" data-testid="run-strikes">
                  {Array.from({ length: cfg.strikes }, (_, i) => (
                    <span key={i} className={`strike ${i < strikes ? 'on' : ''}`}>
                      <Icon name="close" size={16} />
                    </span>
                  ))}
                </span>
              </div>
            </div>

            {phase === 'running' && (
              <>
                <div className={`status-box ${solver.feedback === 'wrong' ? 'bad' : solver.feedback === 'correct' ? 'ok' : ''}`} data-testid="puzzle-status">
                  {solver.feedback === 'wrong'
                    ? t('puz.wrongEnd')
                    : t(solver.setup?.userColor === 'b' ? 'puz.turnB' : 'puz.turnW')}
                </div>
                <button className="btn" onClick={() => end('stopped', items)} data-testid="run-stop">
                  {t('puz.run.stop')}
                </button>
              </>
            )}

            {phase === 'over' && (
              <div className="run-over" data-testid="run-over">
                <div className="game-over-title">{t('puz.run.result', { n: score })}</div>
                <div className="muted">
                  {endReason === 'time' ? t('puz.run.timeUp') : endReason === 'strikes' ? t('puz.run.threeStrikes') : ''}
                </div>
                {saved?.isRecord && score > 0 && (
                  <div className="badge rated" data-testid="run-record">
                    {t('puz.run.newRecord')}
                  </div>
                )}
                {missed > 0 && <p className="muted small">{t('puz.run.missed', { n: missed })}</p>}
                <button className="btn primary big" onClick={() => void start()} data-testid="run-again">
                  <Icon name="repeat" size={18} /> {t('puz.run.again')}
                </button>
              </div>
            )}

            {items.length > 0 && (
              <div className="chips-row run-items">
                {items.map((it, i) => (
                  <span key={`${it.id}-${i}`} className={`result-chip ${it.success ? 'win' : 'loss'}`} title={`#${it.id}`}>
                    {it.rating}
                  </span>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </PuzzleLayout>
  )
}
