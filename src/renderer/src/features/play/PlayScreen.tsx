import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess, type Square } from 'chess.js'
import type { DrawShape } from 'chessground/draw'
import type { Key } from 'chessground/types'
import { Board } from '@/components/Board'
import { BotAvatar, UserAvatar } from '@/components/BotAvatar'
import { EvalBar } from '@/components/EvalBar'
import { PlayerBar } from '@/components/PlayerBar'
import { timeLeft } from '@/chess/clock'
import { materialInfo } from '@/chess/rules'
import { CUSTOM_BOT_ID, customBot, getPersonality } from '@/engine/personalities'
import { isProvisional } from '@shared/rating/glicko2'
import { Icon } from '@/components/Icon'
import { botName, useT } from '@/i18n'
import { useProfile } from '@/store/profile'
import { useSettings } from '@/store/settings'
import { GameOverModal } from './GameOverModal'
import { GamePanel } from './GamePanel'
import { useBoardSize, useLiveEval, useNow } from './hooks'
import { isTraining, usePlay, viewedFen, viewedLastMove } from './playStore'
import { SetupPanel } from './SetupPanel'
import { scrollToTop } from '@/lib/scroll'
import { useSetup } from './setupStore'

const EVAL_W = 26
const PEEKS = 3
const PEEK_MS = 2000

function destsOf(fen: string): Map<Key, Key[]> {
  const chess = new Chess(fen)
  const dests = new Map<Key, Key[]>()
  for (const m of chess.moves({ verbose: true })) {
    const list = dests.get(m.from as Key) ?? []
    list.push(m.to as Key)
    dests.set(m.from as Key, list)
  }
  return dests
}

export function PlayScreen(): React.JSX.Element {
  const t = useT()
  const s = usePlay()
  const playerName = useSettings((st) => st.playerName)
  const premoves = useSettings((st) => st.premoves)
  const confirmMove = useSettings((st) => st.confirmMove)
  // hamle onayı: tahtada oynanan ama henüz kesinleşmemiş hamle
  const [pending, setPending] = useState<{ from: Square; to: Square; promotion?: string; fen: string } | null>(null)
  const gameRating = useProfile((st) => st.ratings.game)
  const setup = useSetup()
  const [modalOpen, setModalOpen] = useState(false)
  // kör satranç: taşlar gizli; oyun başına sınırlı "göz at"
  const blind = !!s.config?.blind && s.status === 'playing'
  // oyun başlayınca tahtanın tamamı görünsün (telefonda sayfa "Başla" düğmesinin olduğu altta kalıyordu)
  useEffect(() => {
    if (s.status === 'playing') scrollToTop()
  }, [s.status === 'playing'])
  const [peeks, setPeeks] = useState(PEEKS)
  const [peeking, setPeeking] = useState(false)
  useEffect(() => {
    setPeeks(PEEKS)
    setPeeking(false)
  }, [s.config])
  const peek = (): void => {
    if (peeks <= 0 || peeking) return
    setPeeks((n) => n - 1)
    setPeeking(true)
    setTimeout(() => setPeeking(false), PEEK_MS)
  }

  const evalOn = s.evalBar && s.status !== 'idle' && (isTraining(s) || s.status === 'over')
  const [colRef, size] = useBoardSize(evalOn ? EVAL_W + 6 : 0)

  // saat denetimi
  useEffect(() => {
    const id = setInterval(() => usePlay.getState().tick(), 100)
    return () => clearInterval(id)
  }, [])
  const now = useNow(s.status === 'playing' && s.clock ? 100 : null)

  // oyun bitince sonuç penceresi
  useEffect(() => {
    if (s.status === 'over') setModalOpen(true)
  }, [s.status])

  // pozisyon değişince (rakip hamlesi, geri alma, oyun sonu, eski hamleye bakma) bekleyen hamle düşer
  useEffect(() => {
    setPending(null)
  }, [s.fen, s.status, s.viewPly, confirmMove])

  const commitPending = (): void => {
    if (!pending) return
    const { from, to, promotion } = pending
    setPending(null)
    usePlay.getState().userMove(from, to, promotion)
  }
  const commitRef = useRef(commitPending)
  commitRef.current = commitPending
  const hasPending = pending !== null

  // klavye: ← → hamleler arasında, f tahtayı çevir; bekleyen hamlede Enter onaylar, Esc vazgeçer
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const target = e.target as HTMLElement
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      const st = usePlay.getState()
      if (st.status === 'idle') return
      if (hasPending && (e.key === 'Enter' || e.key === 'Escape')) {
        if (e.key === 'Enter') commitRef.current()
        else setPending(null)
        e.preventDefault()
        return
      }
      const cur = st.viewPly ?? st.moves.length
      if (e.key === 'ArrowLeft') st.setViewPly(cur - 1)
      else if (e.key === 'ArrowRight') st.setViewPly(cur + 1)
      else if (e.key === 'ArrowUp') st.setViewPly(0)
      else if (e.key === 'ArrowDown') st.setViewPly(null)
      else if (e.key === 'f') st.flip()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [hasPending])

  const fen = pending ? pending.fen : viewedFen(s)
  const viewChess = useMemo(() => new Chess(fen), [fen])
  const liveDests = useMemo(() => destsOf(s.fen), [s.fen])
  const lastMove = pending ? ([pending.from, pending.to] as [Key, Key]) : (viewedLastMove(s) as [Key, Key] | null)
  const score = useLiveEval(fen, evalOn)
  const material = useMemo(() => materialInfo(fen), [fen])

  const playing = s.status === 'playing'
  const cfg = s.config
  const liveTurn = new Chess(s.fen).turn()
  let movableColor: 'white' | 'black' | undefined
  if (playing && s.viewPly === null && cfg && !pending) {
    if (cfg.mode === 'friend') movableColor = liveTurn === 'w' ? 'white' : 'black'
    else movableColor = s.userColor === 'w' ? 'white' : 'black'
  }

  const onBoardMove = (from: Key, to: Key, promotion?: string): void => {
    if (!confirmMove) {
      s.userMove(from as Square, to as Square, promotion)
      return
    }
    try {
      const next = new Chess(s.fen)
      next.move({ from, to, promotion })
      setPending({ from: from as Square, to: to as Square, promotion, fen: next.fen() })
    } catch {
      setPending(null)
    }
  }

  const autoShapes = useMemo<DrawShape[]>(
    () => {
      if (s.viewPly !== null) return []
      const out: DrawShape[] = []
      if (s.hint) out.push({ orig: s.hint.from as Key, dest: s.hint.to as Key, brush: 'paleBlue' })
      if (s.threat) out.push({ orig: s.threat.from as Key, dest: s.threat.to as Key, brush: 'red' })
      return out
    },
    [s.hint, s.threat, s.viewPly]
  )

  // oyuncu çubukları
  const userRating = `${Math.round(gameRating.rating)}${isProvisional(gameRating) ? '?' : ''}`
  const previewBot =
    setup.botId === CUSTOM_BOT_ID ? customBot(setup.customElo) : (getPersonality(setup.botId) ?? customBot(setup.customElo))
  const bot = s.status === 'idle' ? previewBot : s.bot
  const mode = s.status === 'idle' ? setup.mode : (cfg?.mode ?? 'bot')
  const userSide = s.status === 'idle' ? (setup.colorChoice === 'b' ? 'b' : 'w') : s.userColor

  const sideInfo = (side: 'w' | 'b'): {
    name: string
    rating: string | number | null
    avatar: React.ReactNode
  } => {
    if (mode === 'bot' && bot) {
      if (side === userSide) return { name: playerName, rating: userRating, avatar: <UserAvatar name={playerName} /> }
      return { name: botName(bot, t), rating: bot.elo, avatar: <BotAvatar bot={bot} /> }
    }
    const name =
      side === 'w'
        ? (cfg?.whiteName ?? (setup.whiteName || playerName || t('play.defaultWhite')))
        : (cfg?.blackName ?? (setup.blackName || t('play.defaultBlack')))
    return { name, rating: null, avatar: <UserAvatar name={name} /> }
  }

  const topSide: 'w' | 'b' = s.orientation === 'white' ? 'b' : 'w'
  const bottomSide: 'w' | 'b' = topSide === 'w' ? 'b' : 'w'
  const bar = (side: 'w' | 'b', testId: string): React.JSX.Element => {
    const info = sideInfo(side)
    const thinking = playing && mode === 'bot' && side !== userSide && s.botThinking
    return (
      <PlayerBar
        testId={testId}
        name={info.name}
        rating={info.rating}
        avatar={info.avatar}
        captured={side === 'w' ? material.capturedByWhite : material.capturedByBlack}
        capturedColor={side === 'w' ? 'black' : 'white'}
        materialAdv={side === 'w' ? material.diff : -material.diff}
        clockMs={s.clock ? timeLeft(s.clock, side, now) : null}
        clockRunning={!!s.clock && s.clock.running === side}
        status={thinking ? <span className="thinking-dots" aria-label="thinking" /> : null}
      />
    )
  }

  return (
    <div className="play-screen" data-phase={s.status}>
      <div className="board-column" ref={colRef}>
        <div className="board-stack" style={{ width: size + (evalOn ? EVAL_W + 6 : 0) }}>
          {bar(topSide, 'bar-top')}
          <div className="board-row">
            {evalOn && <EvalBar score={score} orientation={s.orientation} height={size} />}
            <div className={blind ? `blind-pieces ${peeking ? 'peek' : ''}` : undefined} data-testid="board-wrap" data-blind={blind ? '1' : '0'}>
            <Board
              size={size}
              fen={fen}
              orientation={s.orientation}
              turnColor={viewChess.turn() === 'w' ? 'white' : 'black'}
              movableColor={movableColor}
              dests={liveDests}
              lastMove={lastMove}
              check={viewChess.inCheck()}
              onMove={onBoardMove}
              autoShapes={autoShapes}
              premovable={premoves && mode === 'bot' && !confirmMove}
              viewOnly={!playing}
            />
            </div>
            {pending && (
              <div className="confirm-bar" data-testid="confirm-bar">
                <button className="btn primary" onClick={commitPending} data-testid="confirm-move">
                  <Icon name="check" /> {t('play.confirmMove')}
                </button>
                <button className="btn" onClick={() => setPending(null)} data-testid="cancel-move">
                  {t('play.cancelMove')}
                </button>
              </div>
            )}
          </div>
          {bar(bottomSide, 'bar-bottom')}
          {blind && (
            <div className="blind-bar" data-testid="blind-bar">
              <Icon name="eyeOff" size={16} />
              <span className="grow">{t('play.blindOn')}</span>
              <button className="btn small" onClick={peek} disabled={peeks <= 0 || peeking} data-testid="peek">
                <Icon name="eye" size={14} /> {t('play.peek', { n: peeks })}
              </button>
            </div>
          )}
        </div>
      </div>
      <aside className="side-panel">{s.status === 'idle' ? <SetupPanel /> : <GamePanel />}</aside>
      {s.status === 'over' && modalOpen && <GameOverModal onClose={() => setModalOpen(false)} />}
    </div>
  )
}
