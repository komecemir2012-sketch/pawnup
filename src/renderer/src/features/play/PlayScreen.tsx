import { useEffect, useMemo, useState } from 'react'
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
import { useT } from '@/i18n'
import { useProfile } from '@/store/profile'
import { useSettings } from '@/store/settings'
import { GameOverModal } from './GameOverModal'
import { GamePanel } from './GamePanel'
import { useBoardSize, useLiveEval, useNow } from './hooks'
import { isTraining, usePlay, viewedFen, viewedLastMove } from './playStore'
import { SetupPanel } from './SetupPanel'
import { useSetup } from './setupStore'

const EVAL_W = 26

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
  const gameRating = useProfile((st) => st.ratings.game)
  const setup = useSetup()
  const [modalOpen, setModalOpen] = useState(false)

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

  // klavye: ← → hamleler arasında, f tahtayı çevir
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const target = e.target as HTMLElement
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      const st = usePlay.getState()
      if (st.status === 'idle') return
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
  }, [])

  const fen = viewedFen(s)
  const viewChess = useMemo(() => new Chess(fen), [fen])
  const liveDests = useMemo(() => destsOf(s.fen), [s.fen])
  const lastMove = viewedLastMove(s) as [Key, Key] | null
  const score = useLiveEval(fen, evalOn)
  const material = useMemo(() => materialInfo(fen), [fen])

  const playing = s.status === 'playing'
  const cfg = s.config
  const liveTurn = new Chess(s.fen).turn()
  let movableColor: 'white' | 'black' | undefined
  if (playing && s.viewPly === null && cfg) {
    if (cfg.mode === 'friend') movableColor = liveTurn === 'w' ? 'white' : 'black'
    else movableColor = s.userColor === 'w' ? 'white' : 'black'
  }

  const autoShapes = useMemo<DrawShape[]>(
    () => (s.hint && s.viewPly === null ? [{ orig: s.hint.from as Key, dest: s.hint.to as Key, brush: 'paleBlue' }] : []),
    [s.hint, s.viewPly]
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
      return { name: bot.name, rating: bot.elo, avatar: <BotAvatar bot={bot} /> }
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
    <div className="play-screen">
      <div className="board-column" ref={colRef}>
        <div className="board-stack" style={{ width: size + (evalOn ? EVAL_W + 6 : 0) }}>
          {bar(topSide, 'bar-top')}
          <div className="board-row">
            {evalOn && <EvalBar score={score} orientation={s.orientation} height={size} />}
            <Board
              size={size}
              fen={fen}
              orientation={s.orientation}
              turnColor={viewChess.turn() === 'w' ? 'white' : 'black'}
              movableColor={movableColor}
              dests={liveDests}
              lastMove={lastMove}
              check={viewChess.inCheck()}
              onMove={(from, to, promotion) => s.userMove(from as Square, to as Square, promotion)}
              autoShapes={autoShapes}
              premovable={premoves && mode === 'bot'}
              viewOnly={!playing}
            />
          </div>
          {bar(bottomSide, 'bar-bottom')}
        </div>
      </div>
      <aside className="side-panel">{s.status === 'idle' ? <SetupPanel /> : <GamePanel />}</aside>
      {s.status === 'over' && modalOpen && <GameOverModal onClose={() => setModalOpen(false)} />}
    </div>
  )
}
