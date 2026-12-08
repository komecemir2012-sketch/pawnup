import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { GLOSSARY, searchGlossary } from '../src/shared/data/glossary'
import { MODEL_GAMES } from '../src/shared/data/modelGames'
import { mainlineUci, parsePgn } from '../src/shared/pgn'
import {
  ALL_SQUARES,
  boardFromFen,
  castlingFromFen,
  editorFen,
  EMPTY_FEN,
  followTaskFromGame,
  guessPercent,
  guessPoints,
  makeFollowTask,
  positionProblem,
  randomSquare,
  squareColor,
  START_FEN
} from '../src/shared/tools'
import { seededRng } from './helpers/nodeEngine'


function gameSans(pgn: string): string[] {
  const c = new Chess()
  c.loadPgn(pgn)
  return c.history()
}

describe('koordinat ve kare rengi', () => {
  it('64 kare; a1 koyu, h1 açık', () => {
    expect(ALL_SQUARES).toHaveLength(64)
    expect(new Set(ALL_SQUARES).size).toBe(64)
    expect(squareColor('a1')).toBe('dark')
    expect(squareColor('h1')).toBe('light')
    expect(squareColor('e4')).toBe('light')
    expect(squareColor('d4')).toBe('dark')
    expect(squareColor('h8')).toBe('dark')
    expect(ALL_SQUARES.filter((s) => squareColor(s) === 'dark')).toHaveLength(32)
  })

  it('rastgele kare bir öncekinden farklı', () => {
    const rng = seededRng(7)
    let prev: string | null = null
    for (let i = 0; i < 200; i++) {
      const sq = randomSquare(rng, prev)
      expect(ALL_SQUARES).toContain(sq)
      expect(sq).not.toBe(prev)
      prev = sq
    }
    expect(randomSquare(() => 0.9999999)).toBe('h8')
  })
})

describe('hamleleri kafanda oyna', () => {
  it('hareket eden ve türünün tek örneği olan taş sorulur', () => {
    const t = makeFollowTask(START_FEN, ['e4', 'e5', 'Qh5', 'Nc6'])!
    expect(t.piece).toEqual({ color: 'w', type: 'q' })
    expect(t.answer).toBe('h5')
    expect(t.fen).toBe(START_FEN)
    expect(new Chess(t.finalFen).get('h5')).toMatchObject({ type: 'q', color: 'w' })
  })

  it('rok: şahın yeni karesi; uygun taş yoksa ya da hamle yasadışıysa null', () => {
    const t = makeFollowTask('r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', ['O-O', 'd6'])!
    expect(t.piece).toEqual({ color: 'w', type: 'k' })
    expect(t.answer).toBe('g1')
    expect(makeFollowTask(START_FEN, ['e4', 'e5'])).toBeNull() // yalnızca piyonlar
    expect(makeFollowTask(START_FEN, ['Nf3', 'Nf6'])).toBeNull() // iki at var: belirsiz
    expect(makeFollowTask(START_FEN, ['e5'])).toBeNull()
  })

  it('alınan taş sorulmaz, iki kez oynayan taşın son karesi sorulur', () => {
    const t = makeFollowTask(START_FEN, ['e4', 'd5', 'exd5', 'Qxd5', 'Nc3', 'Qa5'])!
    expect(t.piece).toEqual({ color: 'b', type: 'q' })
    expect(t.answer).toBe('a5')
  })

  it('model oyunlardan her uzunlukta görev üretilebiliyor ve cevap doğru', () => {
    const rng = seededRng(42)
    let made = 0
    for (const g of MODEL_GAMES) {
      const sans = gameSans(g.pgn)
      for (const plies of [2, 4, 6]) {
        const t = followTaskFromGame(sans, plies, rng)
        if (!t) continue
        made++
        expect(t.sans).toHaveLength(plies)
        const c = new Chess(t.fen)
        for (const s of t.sans) c.move(s)
        expect(c.fen()).toBe(t.finalFen)
        expect(c.get(t.answer as never)).toMatchObject(t.piece)
      }
    }
    expect(made).toBeGreaterThanOrEqual(MODEL_GAMES.length * 2)
    expect(followTaskFromGame(['e4', 'e5'], 4, rng)).toBeNull()
  })
})

describe('tahta editörü', () => {
  it('FEN ↔ tahta dönüşümü', () => {
    const b = boardFromFen(START_FEN)
    expect(Object.keys(b)).toHaveLength(32)
    expect(b.e1).toBe('K')
    expect(b.d8).toBe('q')
    expect(editorFen(b, 'w', castlingFromFen(START_FEN))).toBe(START_FEN)
    expect(editorFen(boardFromFen(EMPTY_FEN), 'w', { K: true, Q: true, k: true, q: true })).toBe(EMPTY_FEN)
  })

  it('rok hakkı yalnızca şah ve kale yerindeyse yazılır', () => {
    const b = boardFromFen(START_FEN)
    delete b.h1
    expect(editorFen(b, 'b', { K: true, Q: true, k: true, q: false }).split(' ').slice(1, 3)).toEqual(['b', 'Qk'])
    delete b.e8
    b.e7 = 'k'
    expect(editorFen(b, 'w', { K: true, Q: true, k: true, q: true }).split(' ')[2]).toBe('Q')
  })

  it('oynanamaz pozisyonlar yakalanır', () => {
    expect(positionProblem(START_FEN)).toBeNull()
    expect(positionProblem(EMPTY_FEN)).toBe('over') // iki şah: yetersiz malzeme
    expect(positionProblem('8/8/8/8/8/8/8/4K3 w - - 0 1')).toBe('kings')
    expect(positionProblem('4k3/8/8/8/8/8/8/3KK3 w - - 0 1')).toBe('kings')
    expect(positionProblem('P3k3/8/8/8/8/8/8/4K3 w - - 0 1')).toBe('pawns')
    expect(positionProblem('4k3/8/8/8/8/8/8/4K2p w - - 0 1')).toBe('pawns')
    expect(positionProblem('4k3/4R3/8/8/8/8/8/4K3 w - - 0 1')).toBe('check') // sıra beyazda ama siyah şah altında
    expect(positionProblem('4k3/4R3/8/8/8/8/8/4K3 b - - 0 1')).toBeNull()
    expect(positionProblem('R3k3/7R/8/8/8/8/8/4K3 b - - 0 1')).toBe('over') // mat
    expect(positionProblem('saçma')).toBe('invalid')
    expect(positionProblem('4k3/8/8/8/8/8/3R4/4K3 w - - 0 1')).toBeNull()
  })
})

describe('hamle tahmini', () => {
  it('puanlama: tam isabet 3, iyi alternatif 1, diğerleri 0', () => {
    expect(guessPoints(true, null)).toBe(3)
    expect(guessPoints(false, 2)).toBe(1)
    expect(guessPoints(false, 6)).toBe(1)
    expect(guessPoints(false, 6.5)).toBe(0)
    expect(guessPoints(false, null)).toBe(0)
    expect(guessPercent(9, 6)).toBe(50)
    expect(guessPercent(0, 0)).toBe(0)
  })

  it('model oyunlar: kimlikler benzersiz, tüm hamleler yasal, mat iddiası doğru, başlangıç tahmin edilen tarafta', () => {
    expect(new Set(MODEL_GAMES.map((g) => g.id)).size).toBe(MODEL_GAMES.length)
    expect(MODEL_GAMES.length).toBeGreaterThanOrEqual(8)
    for (const g of MODEL_GAMES) {
      const { startFen, moves } = mainlineUci(parsePgn(g.pgn))
      const c = new Chess(startFen ?? undefined)
      for (const uci of moves) c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
      expect(c.isCheckmate(), g.id).toBe(g.mate)
      expect(moves.length, g.id).toBeGreaterThan(g.startPly + 3)
      expect(g.startPly % 2, g.id).toBe(g.side === 'w' ? 0 : 1)
      expect(g.year).toBeLessThan(1930)
      expect(g.intro.length).toBeGreaterThan(20)
    }
  })
})

describe('sözlük', () => {
  it('terimler benzersiz, alfabetik ve dolu', () => {
    expect(GLOSSARY.length).toBeGreaterThanOrEqual(50)
    expect(new Set(GLOSSARY.map((t) => t.term)).size).toBe(GLOSSARY.length)
    for (const t of GLOSSARY) {
      expect(t.term.trim().length).toBeGreaterThan(1)
      expect(t.en.trim().length).toBeGreaterThan(1)
      expect(t.def.trim().length).toBeGreaterThan(20)
    }
    const sorted = [...GLOSSARY].sort((a, b) => a.term.localeCompare(b.term, 'tr'))
    expect(GLOSSARY.map((t) => t.term)).toEqual(sorted.map((t) => t.term))
  })

  it('arama: Türkçe ve İngilizce, baştan eşleşenler önce', () => {
    expect(searchGlossary('')).toHaveLength(GLOSSARY.length)
    expect(searchGlossary('fork').map((t) => t.term)).toEqual(['Çatal', 'At çatalı'])
    expect(searchGlossary('ÇATAL')[0].term).toBe('Çatal')
    expect(searchGlossary('ışık hızı')).toEqual([])
    expect(searchGlossary('pat').map((t) => t.term)).toContain('Pat')
  })
})
