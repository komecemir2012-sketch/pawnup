import { Chess } from 'chess.js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { UciEngine } from '../src/renderer/src/engine/UciEngine'
import { DRILL_GROUPS, ENDGAME_DRILLS } from '../src/shared/data/endgames'
import {
  applyDrillResult,
  judgeEval,
  judgePosition,
  replayDrill,
  validateDrill,
  type DrillVerdict,
  type EndgameDrill
} from '../src/shared/endgame'
import { createNodeTransport } from './helpers/nodeEngine'

const drill = (id: string): EndgameDrill => ENDGAME_DRILLS.find((d) => d.id === id)!

describe('oyun sonu alıştırmaları: veri ve karar', () => {
  it('tüm alıştırmalar geçerli, kimlikler benzersiz, her grupta en az bir tane', () => {
    expect(ENDGAME_DRILLS.flatMap(validateDrill)).toEqual([])
    expect(new Set(ENDGAME_DRILLS.map((d) => d.id)).size).toBe(ENDGAME_DRILLS.length)
    for (const g of DRILL_GROUPS) expect(ENDGAME_DRILLS.some((d) => d.group === g.id), g.id).toBe(true)
    expect(ENDGAME_DRILLS.filter((d) => d.goal === 'draw').length).toBeGreaterThanOrEqual(3)
  })

  it('mat: kullanıcı mat ederse başarı, mat olursa başarısızlık', () => {
    const d = drill('eg-iki-kale')
    expect(judgePosition(d, new Chess('R3k3/7R/8/8/8/8/8/4K3 b - - 0 1'))).toEqual({ result: 'success', reason: 'mate' })
    expect(judgePosition({ ...d, side: 'b' }, new Chess('R3k3/7R/8/8/8/8/8/4K3 b - - 0 1'))).toEqual({ result: 'fail', reason: 'mated' })
    expect(judgePosition(d, new Chess(d.fen))).toBeNull()
  })

  it('beraberlik: kazanç hedefinde başarısızlık, savunma hedefinde başarı (pat, yetersiz malzeme)', () => {
    const stalemate = new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')
    expect(judgePosition(drill('eg-vezir'), stalemate)).toEqual({ result: 'fail', reason: 'drawn' })
    expect(judgePosition(drill('eg-piyon-berabere'), new Chess('4k3/8/4K3/8/8/8/8/8 w - - 0 1'))).toEqual({ result: 'success', reason: 'draw' })
  })

  it('üç kez tekrar hamle geçmişinden algılanır', () => {
    const d = drill('eg-kale')
    const loop = ['h1h2', 'e5e6', 'h2h1', 'e6e5']
    expect(judgePosition(d, replayDrill(d.fen, loop))).toBeNull()
    expect(judgePosition(d, replayDrill(d.fen, [...loop, ...loop]))).toEqual({ result: 'fail', reason: 'drawn' })
  })

  it('güvenli terfi: taş rakip cevabından sonra da duruyorsa başarı', () => {
    const d = drill('eg-piyon-kazan')
    // terfi edildi, sıra rakipte → henüz karar yok
    expect(judgePosition(d, new Chess('3kQ3/8/3K4/8/8/8/8/8 b - - 0 1'))).toBeNull()
    // rakip oynadı, vezir duruyor
    expect(judgePosition(d, new Chess('4Q3/2k5/3K4/8/8/8/8/8 w - - 1 2'))).toEqual({ result: 'success', reason: 'promoted' })
    // vezir alındı → yetersiz malzeme
    expect(judgePosition(d, new Chess('4k3/8/3K4/8/8/8/8/8 w - - 0 2'))).toEqual({ result: 'fail', reason: 'drawn' })
  })

  it('değerlendirmeye göre: dayanma süresi ve kayıp', () => {
    const d = drill('eg-philidor')
    expect(judgeEval(d, 3, { type: 'cp', value: 80 })).toBeNull()
    expect(judgeEval(d, 3, { type: 'cp', value: 650 })).toEqual({ result: 'fail', reason: 'lost' })
    expect(judgeEval(d, 3, { type: 'mate', value: 4 })).toEqual({ result: 'fail', reason: 'lost' })
    expect(judgeEval(d, d.hold!, { type: 'cp', value: 80 })).toEqual({ result: 'success', reason: 'held' })
    expect(judgeEval(d, d.hold!, { type: 'cp', value: 320 })).toEqual({ result: 'fail', reason: 'lost' })
    expect(judgeEval(drill('eg-kale'), 30, { type: 'cp', value: -900 })).toBeNull()
  })

  it('ilerleme kaydı: en az hamle ve deneme sayısı', () => {
    let p = applyDrillResult(null, false, 9, 1)
    expect(p).toEqual({ wins: 0, attempts: 1, best: null, at: 1 })
    p = applyDrillResult(p, true, 14, 2)
    p = applyDrillResult(p, true, 11, 3)
    p = applyDrillResult(p, true, 16, 4)
    expect(p).toEqual({ wins: 3, attempts: 4, best: 11, at: 4 })
  })
})

describe('oyun sonu alıştırmaları (gerçek motor, iki taraf da en iyi oyun)', () => {
  let engine: UciEngine
  beforeAll(async () => {
    engine = new UciEngine(createNodeTransport())
    await engine.ready
  })
  afterAll(() => engine.dispose())

  async function selfPlay(d: EndgameDrill, maxPlies: number): Promise<{ verdict: DrillVerdict | null; userMoves: number }> {
    const moves: string[] = []
    let userMoves = 0
    for (let ply = 0; ply <= maxPlies; ply++) {
      const chess = replayDrill(d.fen, moves)
      const v = judgePosition(d, chess)
      if (v) return { verdict: v, userMoves }
      const res = await engine.search({ fen: d.fen, moves, depth: 14, movetime: 800 })
      if (chess.turn() !== d.side) {
        const ev = res.lines[0]?.score ? judgeEval(d, userMoves, res.lines[0].score) : null
        if (ev) return { verdict: ev, userMoves }
      } else userMoves++
      if (!res.bestmove) break
      moves.push(res.bestmove)
    }
    return { verdict: null, userMoves }
  }

  for (const d of ENDGAME_DRILLS) {
    it(`${d.id}: hedefe ulaşılabiliyor`, async () => {
      const { verdict, userMoves } = await selfPlay(d, 120)
      expect(verdict, `${d.id} (${userMoves} hamle)`).not.toBeNull()
      expect(verdict!.result).toBe('success')
    }, 180_000)
  }
})
