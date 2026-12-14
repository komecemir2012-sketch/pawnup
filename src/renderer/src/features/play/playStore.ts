import { create } from 'zustand'
import { Chess, DEFAULT_POSITION, type Move } from 'chess.js'
import { rateSingle } from '@shared/rating/glicko2'
import { scoreToCp } from '@shared/evaluation'
import { createClock, flaggedSide, onMoveMade, stopClock, timeLeft, type ClockState, type Side } from '@/chess/clock'
import { pgnDate, buildPgn } from '@/chess/pgn'
import {
  abortedOutcome,
  agreementOutcome,
  detectOutcome,
  resignOutcome,
  scoreFor,
  timeoutOutcome,
  type GameOutcome
} from '@/chess/rules'
import { pgnTimeControl, type TimeControl } from '@/chess/timeControls'
import { chooseBotMove, detectPhase } from '@/engine/botMove'
import { humanDelayMs } from '@/engine/calibration'
import { botAcceptsDraw, DRAW_OFFER_COOLDOWN_PLIES } from '@/engine/drawOffer'
import { getAnalysisEngine, getPlayEngine } from '@/engine/engines'
import { customBot, getPersonality, type BotPersonality } from '@/engine/personalities'
import { botName, getT, type TFunction } from '@/i18n'
import { APP_META } from '@shared/appMeta'
import { describeThreat, HINT_LIMIT, nullMoveFen } from '@shared/threat'
import { api } from '@/lib/api'
import { playSound, soundForMove } from '@/lib/sound'
import { useProfile } from '@/store/profile'
import { useSettings } from '@/store/settings'
import { toast } from '@/store/toast'

/**
 * Botların puanı sabittir ve kalibrasyon tablosundan gelen bir tahmindir; bu belirsizliği yansıtmak için
 * Glicko-2 hesabında rakip RD'si 60 alınır.
 */
export const BOT_RD = 60

export interface GameConfig {
  mode: 'bot' | 'friend'
  botId: string
  botElo: number
  colorChoice: Side | 'random'
  timeControl: TimeControl
  rated: boolean
  startFen: string | null
  /** Açılış antrenmanı: oyun bu hamleler (UCI) oynanmış olarak başlar */
  preMoves?: string[]
  whiteName: string
  blackName: string
  autoFlip: boolean
  /** Kör satranç: taşlar gizli (yalnızca antrenman) */
  blind?: boolean
}

export interface MoveRecord {
  san: string
  uci: string
  from: string
  to: string
  color: Side
  fenAfter: string
  flags: string
  captured?: string
  promotion?: string
}

type Status = 'idle' | 'playing' | 'over'

interface PlayState {
  status: Status
  config: GameConfig | null
  lastConfig: GameConfig | null
  userColor: Side
  bot: BotPersonality | null
  startFen: string
  moves: MoveRecord[]
  fen: string
  viewPly: number | null
  clock: ClockState | null
  outcome: GameOutcome | null
  botThinking: boolean
  hint: { from: string; to: string } | null
  hintLoading: boolean
  /** Bu oyunda kullanılan ipucu/tehdit hakkı (bot oyunlarında sınırlı) */
  hintsUsed: number
  /** Rakibin tehdidi (kırmızı ok) */
  threat: { from: string; to: string } | null
  evalBar: boolean
  orientation: 'white' | 'black'
  lastDrawOfferPly: number
  drawPending: boolean
  ratingChange: { before: number; after: number } | null
  savedGameId: number | null
  pgn: string
  lowTimeWarned: Record<Side, boolean>

  start(config: GameConfig): void
  userMove(from: string, to: string, promotion?: string): boolean
  undo(): void
  resign(): void
  offerDraw(): Promise<void>
  agreeDraw(): void
  showHint(): Promise<void>
  showThreat(): Promise<void>
  toggleEvalBar(): void
  flip(): void
  setViewPly(ply: number | null): void
  tick(): void
  rematch(): void
  reset(): void
}

let chess = new Chess()
/** Her yeni oyun / geri alma artırır; eski asenkron bot sonuçları bununla geçersiz kılınır. */
let token = 0

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
const toCg = (s: Side): 'white' | 'black' => (s === 'w' ? 'white' : 'black')

export const isTraining = (s: { config: GameConfig | null }): boolean =>
  !!s.config && (s.config.mode === 'friend' || !s.config.rated)

export const usePlay = create<PlayState>((set, get) => {
  function applyMove(move: Move): void {
    const s = get()
    const now = performance.now()
    const rec: MoveRecord = {
      san: move.san,
      uci: move.lan,
      from: move.from,
      to: move.to,
      color: move.color,
      fenAfter: move.after,
      flags: move.flags,
      captured: move.captured,
      promotion: move.promotion
    }
    const clock = s.clock ? onMoveMade(s.clock, move.color, now) : null
    const flipTo =
      s.config?.mode === 'friend' && s.config.autoFlip ? toCg(chess.turn()) : s.orientation
    set({ moves: [...s.moves, rec], fen: chess.fen(), clock, hint: null, threat: null, viewPly: null, orientation: flipTo })
    playSound(soundForMove(move))

    const outcome = detectOutcome(chess)
    if (outcome) {
      void finish(outcome)
      return
    }
    if (s.config?.mode === 'bot' && chess.turn() !== s.userColor) void requestBotMove()
  }

  async function requestBotMove(): Promise<void> {
    const myToken = token
    const s = get()
    const bot = s.bot
    if (!bot || s.status !== 'playing') return
    const botSide = chess.turn()
    set({ botThinking: true })
    const clockInfo = s.clock
      ? { remainingMs: timeLeft(s.clock, botSide, performance.now()), incrementMs: s.clock.incrementMs }
      : null
    const history = s.startFen === DEFAULT_POSITION ? s.moves.map((m) => m.san) : null
    const fen = chess.fen()
    let uci: string
    try {
      const [res] = await Promise.all([
        chooseBotMove({ engine: getPlayEngine(), fen, history, personality: bot, clock: clockInfo }),
        sleep(humanDelayMs(Math.random, clockInfo, bot.delayScale ?? 1))
      ])
      uci = res.uci
    } catch (e) {
      console.error('[bot] hamle seçilemedi', e)
      if (myToken === token) toast(getT()('play.engineError', { msg: e instanceof Error ? e.message : String(e) }), 'error')
      const legal = new Chess(fen).moves({ verbose: true })
      if (legal.length === 0) return
      uci = legal[Math.floor(Math.random() * legal.length)].lan
    }
    if (myToken !== token || get().status !== 'playing' || chess.fen() !== fen) return
    set({ botThinking: false })
    let move: Move
    try {
      move = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    } catch (e) {
      console.error('[bot] geçersiz hamle', uci, e)
      return
    }
    applyMove(move)
  }

  async function finish(outcome: GameOutcome): Promise<void> {
    const s = get()
    if (s.status !== 'playing' || !s.config) return
    token++
    getPlayEngine().cancelAll()
    const clock = s.clock ? stopClock(s.clock, performance.now()) : null
    set({ status: 'over', outcome, clock, botThinking: false, hint: null, hintLoading: false, drawPending: false })
    // mat sesini hamle zaten çaldı
    if (outcome.termination !== 'checkmate') playSound('gameEnd')

    const t = getT()
    const cfg = s.config
    const userName = useSettings.getState().playerName || t('common.player')
    const bot = s.bot
    const white = cfg.mode === 'bot' ? (s.userColor === 'w' ? userName : botName(bot!, t)) : cfg.whiteName
    const black = cfg.mode === 'bot' ? (s.userColor === 'b' ? userName : botName(bot!, t)) : cfg.blackName
    const before = useProfile.getState().ratings.game
    const userElo = Math.round(before.rating)
    const startFen = s.startFen === DEFAULT_POSITION ? null : s.startFen
    // açılış verisi (645 KB) ayrı dosyada: oyun bitince yüklenir (1.3.3, ana JS küçülsün)
    const { detectOpening } = await import('@shared/openings')
    const opening = detectOpening(startFen, s.moves.map((m) => m.uci))
    const pgn = buildPgn(chess, {
      Event: pgnEvent(cfg, t),
      Site: APP_META.name,
      Date: pgnDate(),
      Round: '-',
      White: white,
      Black: black,
      Result: outcome.result,
      WhiteElo: cfg.mode === 'bot' ? (s.userColor === 'w' ? userElo : bot!.elo) : null,
      BlackElo: cfg.mode === 'bot' ? (s.userColor === 'b' ? userElo : bot!.elo) : null,
      TimeControl: pgnTimeControl(cfg.timeControl),
      Termination: t(`term.${outcome.termination}`),
      ECO: opening?.eco,
      Opening: opening?.name
    })
    set({ pgn })
    if (outcome.termination === 'aborted' || s.moves.length === 0) return

    let gameId: number | null = null
    try {
      gameId = await api().games.save({
        mode: cfg.mode,
        rated: cfg.mode === 'bot' && cfg.rated,
        white,
        black,
        userColor: cfg.mode === 'bot' ? s.userColor : null,
        botId: bot?.id ?? null,
        botElo: bot?.elo ?? null,
        timeControl: pgnTimeControl(cfg.timeControl),
        startFen,
        result: outcome.result,
        termination: outcome.termination,
        plies: s.moves.length,
        pgn,
        eco: opening?.eco ?? null,
        opening: opening?.name ?? null,
        event: pgnEvent(cfg, t),
        date: pgnDate()
      })
    } catch (e) {
      console.error('[oyun] kaydedilemedi', e)
    }

    if (cfg.mode === 'bot' && cfg.rated && bot && s.moves.length >= 2) {
      const next = rateSingle(before, { rating: bot.elo, rd: BOT_RD }, scoreFor(outcome, s.userColor))
      try {
        const saved = await api().ratings.save('game', next, next.rating - before.rating, gameId)
        useProfile.getState().setRating('game', saved)
        set({ ratingChange: { before: before.rating, after: saved.rating } })
      } catch (e) {
        console.error('[puan] kaydedilemedi', e)
      }
    }
    set({ savedGameId: gameId })
  }

  return {
    status: 'idle',
    config: null,
    lastConfig: null,
    userColor: 'w',
    bot: null,
    startFen: DEFAULT_POSITION,
    moves: [],
    fen: DEFAULT_POSITION,
    viewPly: null,
    clock: null,
    outcome: null,
    botThinking: false,
    hint: null,
    hintLoading: false,
    hintsUsed: 0,
    threat: null,
    evalBar: false,
    orientation: 'white',
    lastDrawOfferPly: -100,
    drawPending: false,
    ratingChange: null,
    savedGameId: null,
    pgn: '',
    lowTimeWarned: { w: false, b: false },

    start(config) {
      const startFen = config.startFen?.trim() || DEFAULT_POSITION
      chess = new Chess(startFen)
      const pre: MoveRecord[] = []
      for (const uci of config.preMoves ?? []) {
        try {
          const m = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
          pre.push({
            san: m.san,
            uci: m.lan,
            from: m.from,
            to: m.to,
            color: m.color,
            fenAfter: m.after,
            flags: m.flags,
            captured: m.captured,
            promotion: m.promotion
          })
        } catch {
          break
        }
      }
      token++
      getPlayEngine().cancelAll()
      const userColor: Side =
        config.mode === 'bot'
          ? config.colorChoice === 'random'
            ? Math.random() < 0.5
              ? 'w'
              : 'b'
            : config.colorChoice
          : 'w'
      const bot = config.mode === 'bot' ? (getPersonality(config.botId) ?? customBot(config.botElo)) : null
      const tc = config.timeControl
      const clock = tc.initialMs !== null ? createClock(tc.initialMs, tc.incrementMs) : null
      const orientation =
        config.mode === 'bot' ? toCg(userColor) : config.autoFlip ? toCg(chess.turn()) : 'white'
      set({
        status: 'playing',
        config,
        lastConfig: config,
        userColor,
        bot,
        startFen,
        moves: pre,
        fen: chess.fen(),
        viewPly: null,
        clock,
        outcome: null,
        botThinking: false,
        hint: null,
        hintLoading: false,
        hintsUsed: 0,
        threat: null,
        evalBar: false,
        orientation,
        lastDrawOfferPly: -100,
        drawPending: false,
        ratingChange: null,
        savedGameId: null,
        pgn: '',
        lowTimeWarned: { w: false, b: false }
      })
      void getPlayEngine().newGame()
      playSound('gameStart')
      if (bot && chess.turn() !== userColor) void requestBotMove()
    },

    userMove(from, to, promotion) {
      const s = get()
      if (s.status !== 'playing' || s.viewPly !== null) return false
      if (s.config?.mode === 'bot' && chess.turn() !== s.userColor) return false
      let move: Move
      try {
        move = chess.move({ from, to, promotion })
      } catch {
        playSound('error')
        set({ fen: chess.fen() })
        return false
      }
      applyMove(move)
      return true
    },

    undo() {
      const s = get()
      if (s.status !== 'playing' || !isTraining(s) || s.moves.length === 0) return
      token++
      getPlayEngine().cancelAll()
      let n = 0
      if (s.config?.mode === 'bot') {
        do {
          if (!chess.undo()) break
          n++
        } while (chess.turn() !== s.userColor)
      } else if (chess.undo()) {
        n = 1
      }
      const now = performance.now()
      const clock =
        s.clock && s.clock.running ? { ...stopClock(s.clock, now), running: chess.turn(), since: now } : s.clock
      const orientation =
        s.config?.mode === 'friend' && s.config.autoFlip ? toCg(chess.turn()) : s.orientation
      set({
        moves: s.moves.slice(0, s.moves.length - n),
        fen: chess.fen(),
        clock,
        botThinking: false,
        hint: null,
        threat: null,
        viewPly: null,
        orientation
      })
      if (s.config?.mode === 'bot' && chess.turn() !== s.userColor) void requestBotMove()
    },

    resign() {
      const s = get()
      if (s.status !== 'playing' || !s.config) return
      if (s.config.mode === 'bot' && s.moves.length < 2) {
        void finish(abortedOutcome())
        return
      }
      const resigner = s.config.mode === 'bot' ? s.userColor : chess.turn()
      void finish(resignOutcome(resigner))
    },

    async offerDraw() {
      const s = get()
      const t = getT()
      if (s.status !== 'playing' || s.config?.mode !== 'bot' || !s.bot || s.drawPending) return
      const since = s.moves.length - s.lastDrawOfferPly
      if (since < DRAW_OFFER_COOLDOWN_PLIES) {
        toast(t('play.drawCooldown', { n: DRAW_OFFER_COOLDOWN_PLIES - since }))
        return
      }
      set({ lastDrawOfferPly: s.moves.length, drawPending: true })
      const myToken = token
      const fen = chess.fen()
      const res = await getAnalysisEngine().search({ fen, depth: 14, movetime: 1000 })
      set({ drawPending: false })
      if (myToken !== token || get().status !== 'playing') return
      const line = res.lines[0]
      const cpStm = line?.score ? scoreToCp(line.score) : 0
      const botSide: Side = s.userColor === 'w' ? 'b' : 'w'
      const evalCp = new Chess(fen).turn() === botSide ? cpStm : -cpStm
      const ply = s.moves.length
      const accept = botAcceptsDraw({ evalCp, ply, phase: detectPhase(new Chess(fen), ply) })
      if (accept) {
        toast(t('play.drawAccepted', { name: botName(s.bot, t) }), 'success')
        void finish(agreementOutcome())
      } else {
        toast(t('play.drawDeclined', { name: botName(s.bot, t) }))
      }
    },

    agreeDraw() {
      const s = get()
      if (s.status !== 'playing' || s.config?.mode !== 'friend') return
      void finish(agreementOutcome())
    },

    async showHint() {
      const s = get()
      if (s.status !== 'playing' || !isTraining(s) || s.hintLoading) return
      if (s.config?.mode === 'bot' && chess.turn() !== s.userColor) return
      if (s.config?.mode === 'bot' && s.hintsUsed >= HINT_LIMIT) {
        toast(getT()('play.hintOut'))
        return
      }
      const fen = chess.fen()
      set({ hintLoading: true, hint: null, threat: null })
      const res = await getAnalysisEngine().search({ fen, depth: 18, movetime: 1500 })
      if (chess.fen() !== fen) {
        set({ hintLoading: false })
        return
      }
      if (!res.bestmove) toast(getT()('play.hintNone'))
      set({
        hintLoading: false,
        hintsUsed: get().hintsUsed + (res.bestmove && get().config?.mode === 'bot' ? 1 : 0),
        hint: res.bestmove ? { from: res.bestmove.slice(0, 2), to: res.bestmove.slice(2, 4) } : null
      })
    },

    async showThreat() {
      const s = get()
      if (s.status !== 'playing' || !isTraining(s) || s.hintLoading) return
      if (s.config?.mode === 'bot' && chess.turn() !== s.userColor) return
      if (s.config?.mode === 'bot' && s.hintsUsed >= HINT_LIMIT) {
        toast(getT()('play.hintOut'))
        return
      }
      const fen = chess.fen()
      const nf = nullMoveFen(fen)
      if (!nf) {
        toast(getT()('play.threatCheck'))
        return
      }
      set({ hintLoading: true, hint: null, threat: null })
      const res = await getAnalysisEngine().search({ fen: nf, depth: 14, movetime: 900 })
      if (chess.fen() !== fen) {
        set({ hintLoading: false })
        return
      }
      const th = res.bestmove ? describeThreat(nf, res.bestmove) : null
      if (!th) toast(getT()('play.threatNone'))
      set({
        hintLoading: false,
        hintsUsed: get().hintsUsed + (th && get().config?.mode === 'bot' ? 1 : 0),
        threat: th ? { from: th.from, to: th.to } : null
      })
    },

    toggleEvalBar() {
      const s = get()
      if (!isTraining(s) && s.status === 'playing') return
      set({ evalBar: !s.evalBar })
    },

    flip() {
      set((s) => ({ orientation: s.orientation === 'white' ? 'black' : 'white' }))
    },

    setViewPly(ply) {
      const n = get().moves.length
      if (ply === null || ply >= n) set({ viewPly: null })
      else set({ viewPly: Math.max(0, ply) })
    },

    tick() {
      const s = get()
      if (s.status !== 'playing' || !s.clock) return
      const now = performance.now()
      const flagged = flaggedSide(s.clock, now)
      if (flagged) {
        void finish(timeoutOutcome(chess, flagged))
        return
      }
      if (s.clock.initialMs >= 60_000) {
        const watch: Side[] = s.config?.mode === 'bot' ? [s.userColor] : ['w', 'b']
        for (const side of watch) {
          if (!s.lowTimeWarned[side] && s.clock.running === side && timeLeft(s.clock, side, now) < 10_000) {
            playSound('lowTime')
            set({ lowTimeWarned: { ...get().lowTimeWarned, [side]: true } })
          }
        }
      }
    },

    rematch() {
      const cfg = get().config
      if (!cfg) return
      const userColor = get().userColor
      get().start({
        ...cfg,
        colorChoice: cfg.mode === 'bot' ? (userColor === 'w' ? 'b' : 'w') : cfg.colorChoice,
        whiteName: cfg.mode === 'friend' ? cfg.blackName : cfg.whiteName,
        blackName: cfg.mode === 'friend' ? cfg.whiteName : cfg.blackName
      })
    },

    reset() {
      token++
      getPlayEngine().cancelAll()
      set({
        status: 'idle',
        config: null,
        moves: [],
        fen: get().lastConfig?.startFen || DEFAULT_POSITION,
        startFen: DEFAULT_POSITION,
        clock: null,
        outcome: null,
        botThinking: false,
        hint: null,
        viewPly: null,
        evalBar: false,
        ratingChange: null,
        pgn: ''
      })
    }
  }
})

/** Görüntülenen pozisyon (geçmişe bakılıyorsa o pozisyon). */
export function viewedFen(s: Pick<PlayState, 'viewPly' | 'moves' | 'fen' | 'startFen'>): string {
  if (s.viewPly === null) return s.fen
  if (s.viewPly === 0) return s.startFen
  return s.moves[s.viewPly - 1].fenAfter
}

export function viewedLastMove(s: Pick<PlayState, 'viewPly' | 'moves'>): [string, string] | null {
  const idx = s.viewPly === null ? s.moves.length : s.viewPly
  const m = s.moves[idx - 1]
  return m ? [m.from, m.to] : null
}

export const DEFAULT_FEN = DEFAULT_POSITION

function pgnEvent(cfg: { mode: string; rated?: boolean }, t: TFunction): string {
  const key = cfg.mode === 'bot' ? (cfg.rated ? 'pgn.event.rated' : 'pgn.event.training') : 'pgn.event.friend'
  return t(key, { app: APP_META.name })
}
