import { Chess } from 'chess.js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { chooseBotMove } from '../src/renderer/src/engine/botMove'
import { customBot, getPersonality, PERSONALITIES } from '../src/renderer/src/engine/personalities'
import { UciEngine } from '../src/renderer/src/engine/UciEngine'
import { createNodeTransport, seededRng } from './helpers/nodeEngine'

/**
 * Gerçek Stockfish (uygulamaya gömülen aynı WASM dosyası) ile entegrasyon testi.
 * Motor Node alt sürecinde çalışır; uygulamada aynı UciEngine sınıfı Web Worker ile kullanılır.
 */
let engine: UciEngine

beforeAll(async () => {
  engine = new UciEngine(createNodeTransport())
  await engine.ready
})

afterAll(() => engine.dispose())

describe('Stockfish entegrasyonu', () => {
  it('el sıkışma ve seçenekler', () => {
    expect(engine.name).toMatch(/Stockfish/)
    expect(engine.optionRange('UCI_Elo')?.min).toBe(1320)
    expect(engine.hasOption('Skill Level')).toBe(true)
  })

  it('MultiPV ile arama ve bestmove', async () => {
    const res = await engine.search({ fen: new Chess().fen(), depth: 8, multipv: 3 })
    expect(res.bestmove).toMatch(/^[a-h][1-8][a-h][1-8]/)
    expect(res.lines.length).toBe(3)
    expect(res.depth).toBeGreaterThanOrEqual(8)
  })

  it('yeni arama eskisini keser (son istek kazanır)', async () => {
    const first = engine.search({ fen: new Chess().fen(), depth: 30 })
    const second = engine.search({ fen: new Chess().fen(), depth: 6 })
    const [a, b] = await Promise.all([first, second])
    expect(a.stopped).toBe(true)
    expect(b.stopped).toBe(false)
    expect(b.bestmove).toBeTruthy()
  })

  it('tam güçte birden mat bulunur', async () => {
    await engine.setOptions({ UCI_LimitStrength: false, 'Skill Level': 20 })
    const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 2 3'
    const res = await engine.search({ fen, depth: 6 })
    expect(res.bestmove).toBe('f3f7')
    expect(res.lines[0].score).toEqual({ type: 'mate', value: 1 })
  })

  it('3000 ELO bot (Makine) birden matı kaçırmaz', async () => {
    const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 2 3'
    const r = await chooseBotMove({ engine, fen, history: null, personality: getPersonality('makine')!, clock: null, rng: seededRng(1) })
    expect(r.san).toBe('Qxf7#')
  })

  it('her ELO seviyesinde ve her kişilikte yasal hamle üretir', async () => {
    const bots = [400, 800, 1200, 1600, 2400].map((e) => customBot(e)).concat(PERSONALITIES.slice(0, 6))
    const positions = [
      new Chess().fen(),
      'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQK2R b KQkq - 0 5',
      '8/5k2/8/3R4/8/2K5/8/8 w - - 0 60'
    ]
    const rng = seededRng(5)
    for (const bot of bots) {
      for (const fen of positions) {
        const r = await chooseBotMove({ engine, fen, history: null, personality: bot, clock: { remainingMs: 60_000, incrementMs: 0 }, rng })
        const legal = new Chess(fen).moves({ verbose: true }).map((m) => m.lan)
        expect(legal, `${bot.name} @ ${fen}`).toContain(r.uci)
      }
    }
  })

  it('kitaplı bot açılışta kitap hamlesi oynar', async () => {
    const ece = getPersonality('ece')!
    const r = await chooseBotMove({ engine, fen: new Chess().fen(), history: [], personality: ece, clock: null, rng: seededRng(2) })
    expect(r.source).toBe('book')
    expect(['e4', 'd4', 'c4', 'Nf3']).toContain(r.san)
  })

  it('tek yasal hamle varsa motor çağrılmadan oynanır', async () => {
    const fen = '7k/8/8/8/8/8/6q1/7K w - - 0 1' // beyaz şah yalnızca vezir alabilir
    const r = await chooseBotMove({ engine, fen, history: null, personality: customBot(1500), clock: null })
    expect(r.source).toBe('forced')
    expect(r.san).toBe('Kxg2')
  })
})
