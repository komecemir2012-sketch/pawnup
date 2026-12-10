import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Chess } from 'chess.js'
import type { Key } from 'chessground/types'
import { localize } from '@shared/i18n/content'
import { MODEL_GAMES, modelGameById, type ModelGame } from '@shared/data/modelGames'
import { winPercent } from '@shared/evaluation'
import { GUESS_EXACT, guessPercent, guessPoints } from '@shared/tools'
import { Board } from '@/components/Board'
import { Icon } from '@/components/Icon'
import { getAnalysisEngine } from '@/engine/engines'
import { useBoardSize } from '@/features/play/hooks'
import { numbered } from '@/features/openings/explorerIndex'
import { destsOf, lineOf, uciKeys } from '@/features/review/line'
import { useLang, useLocalized, useT } from '@/i18n'
import { api } from '@/lib/api'
import { playSound } from '@/lib/sound'
import { saveToolScore, toolKey } from './toolStore'
import { fmtSan } from '@/lib/notation'

const REPLY_MS = 550
const AUTO_MS = 700

/** Model oyun listesi. */
export function GuessHub(): React.JSX.Element {
  const t = useT()
  const lang = useLang()
  const nav = useNavigate()
  const [best, setBest] = useState<Record<string, unknown>>({})
  useEffect(() => {
    void api().store.all('tool:guess-').then(setBest)
  }, [])
  return (
    <div className="page" data-testid="guess-hub">
      <header className="page-head">
        <div>
          <h1>{t('tool.guess')}</h1>
          <p className="muted">{t('tool.guessDesc')}</p>
        </div>
        <Link className="btn" to="/tools" data-testid="tool-back">
          <Icon name="prev" size={18} /> {t('tool.back')}
        </Link>
      </header>
      <h2 className="section-title">{t('guess.pick')}</h2>
      <div className="mode-grid">
        {localize(MODEL_GAMES, lang).map((g) => {
          const b = (best[toolKey(`guess-${g.id}`)] as { best?: number } | undefined)?.best
          return (
            <button key={g.id} className="card action lesson-card" onClick={() => nav(`/tools/guess/${g.id}`)} data-testid={`guess-${g.id}`}>
              <span className={`color-dot ${g.side}`} />
              <div className="grow">
                <div className="action-title">{g.title}</div>
                <div className="muted small">
                  {g.white} – {g.black}
                </div>
                <div className="muted small">{t('guess.meta', { event: g.event, year: g.year })}</div>
              </div>
              {b !== undefined && <span className="badge">{t('guess.bestPct', { n: b })}</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function GuessScreen(): React.JSX.Element {
  const { id } = useParams()
  const t = useT()
  const game = useLocalized(modelGameById(id ?? ''))
  if (!game) {
    return (
      <div className="page">
        <p className="muted">{t('guess.notFound')}</p>
        <Link to="/tools/guess">{t('tool.back')}</Link>
      </div>
    )
  }
  return <GuessPlayer key={game.id} game={game} />
}

type Phase = 'guess' | 'checking' | 'shown' | 'opponent' | 'over'
interface Feedback {
  kind: 'exact' | 'good' | 'miss'
  san: string
}

/** Tahmin edilen hamlenin, oyundaki hamleye göre kaybettirdiği kazanma yüzdesi (hata olursa null). */
async function guessLoss(fen: string, guess: string, master: string): Promise<number | null> {
  const winAfter = async (uci: string): Promise<number> => {
    const c = new Chess(fen)
    c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    if (c.isCheckmate()) return 100
    if (c.isGameOver()) return 50
    const res = await getAnalysisEngine().search({ fen: c.fen(), depth: 10, movetime: 400 })
    const score = res.lines[0]?.score
    if (!score) throw new Error('skor yok')
    return 100 - winPercent(score)
  }
  try {
    const m = await winAfter(master)
    const g = await winAfter(guess)
    return m - g
  } catch {
    return null
  }
}

function GuessPlayer({ game }: { game: ModelGame }): React.JSX.Element {
  const t = useT()
  const line = useMemo(() => lineOf(game.pgn), [game.pgn])
  const total = useMemo(() => line.moves.filter((_, i) => i >= game.startPly && (i % 2 === 0) === (game.side === 'w')).length, [line, game])
  const [ply, setPly] = useState(game.startPly)
  const [phase, setPhase] = useState<Phase>('guess')
  const [points, setPoints] = useState(0)
  const [exact, setExact] = useState(0)
  const [good, setGood] = useState(0)
  const [guessed, setGuessed] = useState(0)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [boardKey, setBoardKey] = useState(0)
  const [result, setResult] = useState<{ pct: number; record: boolean } | null>(null)
  const alive = useRef(true)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pointsRef = useRef(0)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      if (timer.current) clearTimeout(timer.current)
      getAnalysisEngine().stop()
    }
  }, [])

  const noteAt = (n: number): string | undefined => game.notes?.find((x) => x.ply === n)?.text
  const note = noteAt(ply)
  const fen = line.fens[ply]
  const chess = useMemo(() => new Chess(fen), [fen])
  const sideName = game.side === 'w' ? t('play.white') : t('play.black')

  const finish = (): void => {
    setPhase('over')
    playSound('gameEnd')
    const pct = guessPercent(pointsRef.current, total)
    void saveToolScore(`guess-${game.id}`, pct).then((r) => alive.current && setResult({ pct, record: r.record }))
  }

  /** Ustanın hamlesi tahtada; ardından rakibin cevabı oynatılır. */
  const proceed = (afterPly: number): void => {
    if (afterPly >= line.moves.length) return finish()
    setPhase('opponent')
    timer.current = setTimeout(() => {
      if (!alive.current) return
      playSound('move')
      setPly(afterPly + 1)
      setFeedback(null)
      if (afterPly + 1 >= line.moves.length) finish()
      else setPhase('guess')
    }, REPLY_MS)
  }

  const award = (kind: Feedback['kind'], pts: number): void => {
    pointsRef.current += pts
    setPoints(pointsRef.current)
    setGuessed((n) => n + 1)
    if (kind === 'exact') setExact((n) => n + 1)
    if (kind === 'good') setGood((n) => n + 1)
    setFeedback({ kind, san: line.sans[ply] })
    setPly(ply + 1)
    setBoardKey((k) => k + 1)
  }

  const onMove = (from: Key, to: Key, promotion?: string): void => {
    if (phase !== 'guess') return
    const uci = `${from}${to}${promotion ?? ''}`
    const master = line.moves[ply]
    if (uci === master) {
      playSound('gameStart')
      award('exact', GUESS_EXACT)
      setPhase('shown')
      // hamlenin notu varsa okuması için bekle (Devam düğmesi); yoksa rakip kendiliğinden oynar
      if (!noteAt(ply + 1)) timer.current = setTimeout(() => alive.current && proceed(ply + 1), AUTO_MS)
      return
    }
    setPhase('checking')
    void guessLoss(fen, uci, master).then((loss) => {
      if (!alive.current) return
      const pts = guessPoints(false, loss)
      playSound(pts > 0 ? 'move' : 'error')
      award(pts > 0 ? 'good' : 'miss', pts)
      setPhase('shown')
    })
  }

  const dests = useMemo(() => (phase === 'guess' ? destsOf(fen) : new Map<Key, Key[]>()), [phase, fen])
  const [colRef, size] = useBoardSize(0, 40)
  const lastMove = ply > 0 ? uciKeys(line.moves[ply - 1]) : null
  const moveNo = Math.min(total, guessed + (phase === 'guess' || phase === 'checking' ? 1 : 0))

  return (
    <div
      className="play-screen tool-screen"
      data-testid="guess-screen"
      data-state={phase}
      data-ply={ply}
      data-expected={phase === 'guess' ? line.moves[ply] : ''}
      data-points={points}
      data-pct={result?.pct ?? ''}
    >
      <div className="board-column" ref={colRef}>
        <div className="board-stack" style={{ width: size }}>
          <Board
            key={boardKey}
            size={size}
            fen={fen}
            orientation={game.side === 'b' ? 'black' : 'white'}
            turnColor={chess.turn() === 'w' ? 'white' : 'black'}
            movableColor={phase === 'guess' ? (game.side === 'w' ? 'white' : 'black') : undefined}
            dests={dests}
            lastMove={lastMove}
            check={chess.inCheck()}
            onMove={onMove}
          />
        </div>
      </div>
      <aside className="side-panel">
        <div className="panel lesson-panel">
          <div className="puzzle-head">
            <Link to="/tools/guess" className="icon-btn" data-testid="tool-back">
              <Icon name="prev" size={18} />
            </Link>
            <h2 className="grow" title={game.title}>
              {game.title}
            </h2>
            <span className="badge" data-testid="guess-points">
              {t('guess.points', { n: points, max: total * GUESS_EXACT })}
            </span>
          </div>
          <div className="panel-body">
            <div className="lesson-text">
              <p>
                <strong>
                  {game.white} – {game.black}
                </strong>
                <br />
                <span className="muted small">{t('guess.meta', { event: game.event, year: game.year })}</span>
              </p>
              <p>{game.intro}</p>
            </div>
            <div className="muted small mono follow-moves" data-testid="guess-line">
              {ply > 0 ? fmtSan(numbered(line.sans.slice(0, ply))) : '—'}
            </div>

            {phase === 'over' ? (
              <>
                <div className="game-over-title">{t('guess.over')}</div>
                {note && (
                  <div className="note-box" data-testid="guess-note">
                    <span className="note-head">{t('guess.note')}</span>
                    {note}
                  </div>
                )}
                <div className={`status-box ${result?.record ? 'ok' : ''}`} data-testid="guess-result">
                  {t('guess.result', { pct: guessPercent(points, total), exact, good })} {result?.record ? t('tool.newRecord') : ''}
                </div>
                <Link className="btn primary big" to="/tools/guess" data-testid="guess-other">
                  {t('guess.other')}
                </Link>
              </>
            ) : (
              <>
                <div className="muted small">{t('guess.move', { n: moveNo, total })}</div>
                <div
                  className={`status-box ${feedback ? (feedback.kind === 'miss' ? 'bad' : 'ok') : ''}`}
                  data-testid="guess-status"
                  data-kind={feedback?.kind ?? ''}
                >
                  {phase === 'checking'
                    ? t('guess.checking')
                    : feedback
                      ? t(`guess.${feedback.kind}`, { san: fmtSan(feedback.san) })
                      : phase === 'opponent'
                        ? t('guess.opponent')
                        : t('guess.yourMove', { side: sideName })}
                </div>
                {note && phase !== 'checking' && (
                  <div className="note-box" data-testid="guess-note">
                    <span className="note-head">{t('guess.note')}</span>
                    {note}
                  </div>
                )}
                {phase === 'shown' && feedback && (feedback.kind !== 'exact' || note) && (
                  <button className="btn primary big" onClick={() => proceed(ply)} data-testid="guess-continue">
                    {t('guess.continue')} <Icon name="next" size={18} />
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </aside>
    </div>
  )
}
