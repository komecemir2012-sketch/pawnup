import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { PuzzleRecord } from '@shared/puzzles'
import { Icon } from '@/components/Icon'
import { formatClock } from '@/components/PlayerBar'
import { useNow } from '@/features/play/hooks'
import { PuzzleLayout } from '@/features/puzzles/PuzzleLayout'
import { useSolver } from '@/features/puzzles/useSolver'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { playSound } from '@/lib/sound'
import { useProfile } from '@/store/profile'
import { toast } from '@/store/toast'
import { loadToolBest, saveToolScore } from './toolStore'

const DURATION_MS = 60_000
const PENALTY_MS = 5_000
const BATCH = 8
const TOOL_ID = 'mate-race'

/** Seviyeye göre arka arkaya "tek hamlede mat" bulmacaları getirir (puan hedefi her seferinde biraz artar). */
async function fetchBatch(start: number, exclude: string[], n: number): Promise<PuzzleRecord[]> {
  const out: PuzzleRecord[] = []
  const ex = [...exclude]
  for (let i = 0; i < n; i++) {
    const p = await api().puzzles.next({ target: start + i * 40, theme: 'mateIn1', exclude: ex })
    if (!p) break
    out.push(p)
    ex.push(p.id)
  }
  return out
}

/** Mat yarışı: 60 saniyede olabildiğince çok tek hamlede mat; yanlış hamle 5 sn ceza. Puanı etkilemez. */
export function MateRaceScreen(): React.JSX.Element {
  const t = useT()
  const puzzleRating = useProfile((s) => s.ratings.puzzle.rating)
  const [phase, setPhase] = useState<'ready' | 'loading' | 'running' | 'over'>('ready')
  const [queue, setQueue] = useState<PuzzleRecord[]>([])
  const [index, setIndex] = useState(0)
  const [score, setScore] = useState(0)
  const [misses, setMisses] = useState(0)
  const [endsAt, setEndsAt] = useState(0)
  const [best, setBest] = useState(0)
  const [record, setRecord] = useState(false)
  const [penalty, setPenalty] = useState(false)
  const fetching = useRef(false)
  const scoreRef = useRef(0)

  useEffect(() => {
    void loadToolBest(TOOL_ID).then(setBest)
  }, [])

  const finish = useCallback((): void => {
    setPhase((p) => {
      if (p !== 'running') return p
      playSound('gameEnd')
      void saveToolScore(TOOL_ID, scoreRef.current).then((r) => {
        setBest(r.best)
        setRecord(r.record)
      })
      return 'over'
    })
  }, [])

  const current = phase === 'running' ? (queue[index] ?? null) : null
  const solver = useSolver(current, {
    onWrong: 'end',
    onResult: () => undefined,
    onFinished: ({ success }) => {
      if (success) {
        scoreRef.current += 1
        setScore(scoreRef.current)
      } else {
        setMisses((m) => m + 1)
        setEndsAt((e) => e - PENALTY_MS)
        setPenalty(true)
        setTimeout(() => setPenalty(false), 900)
      }
      setTimeout(() => setIndex((i) => i + 1), success ? 200 : 700)
    }
  })

  // kuyruk azalınca yenilerini getir
  useEffect(() => {
    if (phase !== 'running' || fetching.current || index < queue.length - 4) return
    fetching.current = true
    const last = queue[queue.length - 1]
    void fetchBatch((last?.rating ?? 800) + 40, queue.map((p) => p.id), BATCH)
      .then((more) => setQueue((q) => [...q, ...more]))
      .finally(() => {
        fetching.current = false
      })
  }, [phase, index, queue])

  const now = useNow(phase === 'running' ? 200 : null)
  const remaining = phase === 'running' ? Math.min(DURATION_MS, Math.max(0, endsAt - now)) : 0
  useEffect(() => {
    if (phase === 'running' && remaining <= 0) finish()
  }, [phase, remaining, finish])
  useEffect(() => {
    if (phase === 'running' && queue.length > 0 && index >= queue.length && !fetching.current) finish()
  }, [phase, index, queue.length, finish])

  const start = async (): Promise<void> => {
    setPhase('loading')
    // tek hamlede mat kolaydır: oyuncunun bulmaca puanının biraz altından başla
    const list = await fetchBatch(Math.max(600, Math.round(puzzleRating) - 300), [], BATCH)
    if (list.length === 0) {
      setPhase('ready')
      toast(t('mate.noData'), 'error')
      return
    }
    scoreRef.current = 0
    setScore(0)
    setMisses(0)
    setRecord(false)
    setQueue(list)
    setIndex(0)
    setEndsAt(performance.now() + DURATION_MS)
    playSound('gameStart')
    setPhase('running')
  }

  return (
    <PuzzleLayout solver={solver} testId="mate-race">
      <div className="puzzle-head">
        <Link to="/tools" className="icon-btn" data-testid="tool-back">
          <Icon name="prev" size={18} />
        </Link>
        <h2 className="grow">{t('tool.mate')}</h2>
        <span className="badge">{t('tool.best', { n: best })}</span>
      </div>
      <div className="panel-body">
        {phase === 'ready' || phase === 'loading' ? (
          <>
            <p className="muted">{t('mate.intro')}</p>
            <button className="btn primary big" disabled={phase === 'loading'} onClick={() => void start()} data-testid="mate-start">
              <Icon name="bolt" size={18} /> {t('mate.start')}
            </button>
          </>
        ) : (
          <>
            <div className="run-stats">
              <div className="run-stat">
                <span className="muted small">{t('mate.score')}</span>
                <strong data-testid="mate-score">{score}</strong>
              </div>
              <div className={`run-stat ${remaining < 15_000 && phase === 'running' ? 'low' : ''}`}>
                <span className="muted small">{t('mate.time')}</span>
                <strong className="mono" data-testid="mate-time">
                  {formatClock(remaining)}
                </strong>
              </div>
              <div className="run-stat">
                <span className="muted small">✕</span>
                <strong>{misses}</strong>
              </div>
            </div>
            {penalty && <div className="status-box bad">{t('mate.penalty')}</div>}
            {phase === 'over' && (
              <div className="run-over" data-testid="mate-over">
                <div className="game-over-title">{t('mate.result', { n: score })}</div>
                {record && <div className="badge rated">{t('tool.newRecord')}</div>}
                <button className="btn primary big" onClick={() => void start()} data-testid="mate-again">
                  <Icon name="repeat" size={18} /> {t('mate.again')}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </PuzzleLayout>
  )
}
