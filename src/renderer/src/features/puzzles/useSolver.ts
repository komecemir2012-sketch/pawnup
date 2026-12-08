import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import type { DrawShape } from 'chessground/draw'
import type { Key } from 'chessground/types'
import { applyUci, checkMove, puzzleSetup, type PuzzleRecord, type PuzzleSetup } from '@shared/puzzles'
import { playSound, soundForMove } from '@/lib/sound'

export type SolverPhase = 'idle' | 'intro' | 'play' | 'busy' | 'done'
export type Feedback = 'correct' | 'wrong' | null

export interface SolverResult {
  success: boolean
  timeMs: number
  hints: number
}

export interface SolverOptions {
  /** Yanlış hamlede: 'retry' → konum geri alınır, denemeye devam; 'end' → bulmaca biter (rush/survival) */
  onWrong: 'retry' | 'end'
  /** Sonuç ilk kez belli olunca (ilk hata ya da hatasız çözüm) bir kez çağrılır → kayıt/puan */
  onResult(r: SolverResult): void
  /** Bulmaca tahtada tamamen bittiğinde (çözüldü, çözüm gösterildi ya da 'end' modunda hata) */
  onFinished?(r: { success: boolean }): void
}

export interface Solver {
  puzzle: PuzzleRecord | null
  setup: PuzzleSetup | null
  phase: SolverPhase
  /** Çözümde kaçıncı hamledeyiz (0 = kullanıcının ilk hamlesi bekleniyor) */
  step: number
  fen: string
  lastMove: [Key, Key] | null
  orientation: 'white' | 'black'
  turnColor: 'white' | 'black'
  movableColor: 'white' | 'black' | undefined
  dests: Map<Key, Key[]>
  check: boolean
  feedback: Feedback
  /** Kullanıcı en az bir kez hata yaptı ya da çözümü gördü */
  failed: boolean
  /** Bulmaca sonuna kadar oynandı */
  completed: boolean
  /** Çözüm kullanıcıya gösterildi */
  revealed: boolean
  hintLevel: number
  autoShapes: DrawShape[]
  onMove(from: Key, to: Key, promotion?: string): void
  hint(): void
  showSolution(): void
}

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const INTRO_MS = 600
const REPLY_MS = 400
const WRONG_FLASH_MS = 550
const SOLUTION_STEP_MS = 750

const toKey = (uci: string): [Key, Key] => [uci.slice(0, 2) as Key, uci.slice(2, 4) as Key]
const color = (c: 'w' | 'b'): 'white' | 'black' => (c === 'w' ? 'white' : 'black')

/**
 * Tek bir bulmacanın tahtadaki akışı.
 * 1. Başlangıç pozisyonu gösterilir, rakibin son hamlesi animasyonla oynanır.
 * 2. Kullanıcı hamlesi beklenenle karşılaştırılır (farklı ama mat eden hamle de doğru).
 * 3. Doğruysa rakibin cevabı otomatik oynanır; çözüm bitince "tamam".
 */
export function useSolver(puzzle: PuzzleRecord | null, opts: SolverOptions): Solver {
  const optsRef = useRef(opts)
  optsRef.current = opts
  const setup = useMemo(() => (puzzle ? puzzleSetup(puzzle) : null), [puzzle])

  const [fen, setFen] = useState(START)
  const [lastMove, setLastMove] = useState<[Key, Key] | null>(null)
  const [phase, setPhase] = useState<SolverPhase>('idle')
  const [feedback, setFeedback] = useState<Feedback>(null)
  const [failed, setFailed] = useState(false)
  const [completed, setCompleted] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const [hintLevel, setHintLevel] = useState(0)

  const ply = useRef(0)
  const [step, setStep] = useState(0)
  const setPly = (n: number): void => {
    ply.current = n
    setStep(n)
  }
  const failedRef = useRef(false)
  const reported = useRef(false)
  const hintsRef = useRef(0)
  const startedAt = useRef(0)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const token = useRef(0)

  const later = (ms: number, fn: () => void): void => {
    const my = token.current
    timers.current.push(
      setTimeout(() => {
        if (my === token.current) fn()
      }, ms)
    )
  }
  const clearTimers = (): void => {
    timers.current.forEach(clearTimeout)
    timers.current = []
  }

  const report = useCallback((success: boolean): void => {
    if (reported.current) return
    reported.current = true
    optsRef.current.onResult({
      success,
      timeMs: Math.round(performance.now() - startedAt.current),
      hints: hintsRef.current
    })
  }, [])

  const markFailed = useCallback((): void => {
    if (failedRef.current) return
    failedRef.current = true
    setFailed(true)
    report(false)
  }, [report])

  const finish = useCallback((): void => {
    setPhase('done')
    setCompleted(true)
    const success = !failedRef.current
    if (success) report(true)
    optsRef.current.onFinished?.({ success })
  }, [report])

  // yeni bulmaca → sıfırla ve rakibin hamlesini oynat
  useEffect(() => {
    token.current++
    clearTimers()
    setPly(0)
    failedRef.current = false
    reported.current = false
    hintsRef.current = 0
    setFailed(false)
    setCompleted(false)
    setRevealed(false)
    setHintLevel(0)
    setFeedback(null)
    if (!setup) {
      setPhase('idle')
      return
    }
    setFen(setup.initialFen)
    setLastMove(null)
    setPhase('intro')
    later(INTRO_MS, () => {
      const chess = new Chess(setup.initialFen)
      const mv = applyUci(chess, setup.setupMove)
      playSound(soundForMove(mv))
      setFen(chess.fen())
      setLastMove(toKey(setup.setupMove))
      setPhase('play')
      startedAt.current = performance.now()
    })
    return clearTimers
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setup])

  const playOpponent = useCallback(
    (fromFen: string): void => {
      if (!setup) return
      const uci = setup.solution[ply.current]
      const chess = new Chess(fromFen)
      const mv = applyUci(chess, uci)
      playSound(soundForMove(mv))
      setPly(ply.current + 1)
      setFen(chess.fen())
      setLastMove(toKey(uci))
      if (ply.current >= setup.solution.length) finish()
      else setPhase('play')
    },
    [setup, finish]
  )

  const onMove = useCallback(
    (from: Key, to: Key, promotion?: string): void => {
      if (!setup || phase !== 'play') return
      const played = `${from}${to}${promotion ?? ''}`
      const expected = setup.solution[ply.current]
      let verdict = checkMove(fen, expected, played)
      // oyunlardan üretilen tek hamlelik sorularda motorun eşdeğer ikinci hamlesi de kabul
      if (verdict === 'wrong' && ply.current === 0 && setup.solution.length === 1 && puzzle?.alts?.includes(played)) {
        verdict = 'alt-mate'
      }
      const chess = new Chess(fen)
      let mv: ReturnType<typeof applyUci>
      try {
        mv = applyUci(chess, played)
      } catch {
        return
      }
      const before = fen
      setFen(chess.fen())
      setLastMove([from, to])

      if (verdict === 'wrong') {
        playSound('error')
        setFeedback('wrong')
        markFailed()
        if (optsRef.current.onWrong === 'end') {
          setPhase('done')
          setCompleted(true)
          optsRef.current.onFinished?.({ success: false })
          return
        }
        setPhase('busy')
        later(WRONG_FLASH_MS, () => {
          setFen(before)
          setLastMove(ply.current === 0 ? toKey(setup.setupMove) : toKey(setup.solution[ply.current - 1]))
          setPhase('play')
        })
        return
      }

      playSound(soundForMove(mv))
      setFeedback('correct')
      setHintLevel(0)
      setPly(ply.current + 1)
      if (verdict === 'alt-mate' || ply.current >= setup.solution.length) {
        finish()
        return
      }
      setPhase('busy')
      const after = chess.fen()
      later(REPLY_MS, () => playOpponent(after))
    },
    [setup, phase, fen, markFailed, finish, playOpponent, puzzle]
  )

  const hint = useCallback((): void => {
    if (phase !== 'play') return
    setHintLevel((h) => {
      const next = Math.min(3, h + 1)
      if (next > h) hintsRef.current++
      return next
    })
  }, [phase])

  const showSolution = useCallback((): void => {
    if (!setup || phase === 'done' || phase === 'intro' || phase === 'idle') return
    markFailed()
    setRevealed(true)
    token.current++
    clearTimers()
    setPhase('busy')
    setHintLevel(0)
    // yanlış hamle gösteriliyorsa önce geri al
    const chess = new Chess(setup.startFen)
    for (let i = 0; i < ply.current; i++) applyUci(chess, setup.solution[i])
    setFen(chess.fen())
    const nextStep = (): void => {
      if (ply.current >= setup.solution.length) {
        setPhase('done')
        setCompleted(true)
        optsRef.current.onFinished?.({ success: false })
        return
      }
      const uci = setup.solution[ply.current]
      const mv = applyUci(chess, uci)
      playSound(soundForMove(mv))
      setPly(ply.current + 1)
      setFen(chess.fen())
      setLastMove(toKey(uci))
      later(SOLUTION_STEP_MS, nextStep)
    }
    later(300, nextStep)
  }, [setup, phase, markFailed])

  const chess = useMemo(() => new Chess(fen), [fen])
  const dests = useMemo(() => {
    const map = new Map<Key, Key[]>()
    if (phase !== 'play') return map
    for (const m of chess.moves({ verbose: true })) {
      const list = map.get(m.from as Key) ?? []
      list.push(m.to as Key)
      map.set(m.from as Key, list)
    }
    return map
  }, [chess, phase])

  const autoShapes = useMemo<DrawShape[]>(() => {
    if (!setup || phase !== 'play' || hintLevel < 2) return []
    const [orig, dest] = toKey(setup.solution[ply.current])
    if (hintLevel === 2) return [{ orig, brush: 'green' }]
    return [{ orig, dest, brush: 'green' }]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setup, phase, hintLevel, fen])

  const userColor = setup ? color(setup.userColor) : 'white'
  return {
    puzzle,
    setup,
    phase,
    step,
    fen,
    lastMove,
    orientation: userColor,
    turnColor: color(chess.turn()),
    movableColor: phase === 'play' ? userColor : undefined,
    dests,
    check: chess.inCheck(),
    feedback,
    failed,
    completed,
    revealed,
    hintLevel,
    autoShapes,
    onMove,
    hint,
    showSolution
  }
}
