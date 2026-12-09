import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { detectPhase, moveFeatures, pickMove, styleBonusCp, styleWindowCp } from '../src/renderer/src/engine/botMove'
import { strengthFor } from '../src/renderer/src/engine/calibration'
import { BOT_COLOR, NO_STYLE, PERSONALITIES, styleOf } from '../src/renderer/src/engine/personalities'
import { seededRng } from './helpers/nodeEngine'

const cands = [
  { uci: 'e2e4', cp: 40, bonus: 0 },
  { uci: 'd2d4', cp: 30, bonus: 0 },
  { uci: 'g1f3', cp: 25, bonus: 0 },
  { uci: 'f2f3', cp: -60, bonus: 0 },
  { uci: 'g2g4', cp: -900, bonus: 0 }
]

describe('Bot hamle seçimi', () => {
  it('hata olasılığı 0 ise motorun hamlesini oynar', () => {
    const r = pickMove({ bestmove: 'e2e4', candidates: cands, params: strengthFor(2500), styleWindowCp: 20, rng: Math.random })
    expect(r).toEqual({ uci: 'e2e4', source: 'engine' })
  })

  it('kontrollü hata maxLoss dışındaki adayları asla seçmez', () => {
    const params = { errorProb: 1, maxLossCp: 300, temperatureCp: 10_000 }
    const rng = seededRng(42)
    for (let i = 0; i < 500; i++) {
      const r = pickMove({ bestmove: 'e2e4', candidates: cands, params, styleWindowCp: 0, rng })!
      expect(r.uci).not.toBe('g2g4')
    }
  })

  it('düşük sıcaklıkta en iyi hamle baskın, yüksek sıcaklıkta dağılım geniş', () => {
    const count = (temp: number): number => {
      const rng = seededRng(3)
      let best = 0
      for (let i = 0; i < 1000; i++) {
        const r = pickMove({
          bestmove: 'e2e4',
          candidates: cands,
          params: { errorProb: 1, maxLossCp: 2000, temperatureCp: temp },
          styleWindowCp: 0,
          rng
        })!
        if (r.uci === 'e2e4') best++
      }
      return best
    }
    expect(count(1)).toBeGreaterThan(990) // en yakın aday 10 cp geride: exp(−10) ≈ 0
    expect(count(400)).toBeLessThan(500)
  })

  it('400 ELO bot 1500 ELO bottan çok daha sık en iyi hamleden sapar', () => {
    const deviations = (elo: number): number => {
      const p = strengthFor(elo)
      const rng = seededRng(11)
      let dev = 0
      for (let i = 0; i < 2000; i++) {
        const r = pickMove({ bestmove: 'e2e4', candidates: cands, params: p, styleWindowCp: 0, rng })!
        if (r.uci !== 'e2e4') dev++
      }
      return dev
    }
    expect(deviations(400)).toBeGreaterThan(deviations(1200))
    expect(deviations(1500)).toBe(0)
  })

  it('tarz bonusu yalnızca pencere içindeki adayları öne çıkarır', () => {
    const withBonus = cands.map((c) => ({ ...c, bonus: c.uci === 'g1f3' ? 30 : c.uci === 'g2g4' ? 5000 : 0 }))
    const r = pickMove({ bestmove: 'e2e4', candidates: withBonus, params: strengthFor(2000), styleWindowCp: 20, rng: Math.random })
    expect(r).toEqual({ uci: 'g1f3', source: 'style' })
  })

  it('pencere ELO yükseldikçe daralır', () => {
    expect(styleWindowCp(400)).toBeGreaterThan(styleWindowCp(2000))
    expect(styleWindowCp(3000)).toBe(20)
  })
})

describe('Hamle özellikleri ve tarz', () => {
  it('şah, yeme ve rok tespit edilir', () => {
    const chess = new Chess('r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 2 3')
    const mate = chess.moves({ verbose: true }).find((m) => m.san === 'Qxf7#')!
    const f = moveFeatures(chess, mate, 4)
    expect(f.check).toBe(true)
    expect(f.capture).toBe(true)
    expect(f.pawnCapture).toBe(true)
    expect(f.kingDistAfter).toBe(1)

    const c2 = new Chess('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1')
    const castle = c2.moves({ verbose: true }).find((m) => m.san === 'O-O')!
    expect(moveFeatures(c2, castle, 20).castle).toBe(true)
  })

  it('saldırgan bot şah çeken hamleyi, savunmacı bot rok yapmayı daha çok sever', () => {
    const chess = new Chess('r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 2 3')
    const mate = moveFeatures(chess, chess.moves({ verbose: true }).find((m) => m.san === 'Qxf7#')!, 4)
    const ali = styleOf(PERSONALITIES.find((p) => p.id === 'ali')!)
    expect(styleBonusCp(mate, ali)).toBeGreaterThan(styleBonusCp(mate, NO_STYLE))
    const c2 = new Chess('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1')
    const castle = moveFeatures(c2, c2.moves({ verbose: true }).find((m) => m.san === 'O-O')!, 20)
    const tuna = styleOf(PERSONALITIES.find((p) => p.id === 'tuna')!)
    expect(styleBonusCp(castle, tuna)).toBeGreaterThan(0)
  })

  it('oyun evresi tespiti', () => {
    expect(detectPhase(new Chess(), 0)).toBe('opening')
    expect(detectPhase(new Chess(), 30)).toBe('middlegame')
    expect(detectPhase(new Chess('8/5k2/8/3R4/8/2K5/8/8 w - - 0 60'), 100)).toBe('endgame')
  })

  it('15 seviyeli bot: sıralı seviye, artan ELO, nötr ad ve kısa tarz notu', () => {
    expect(PERSONALITIES.length).toBe(15)
    expect(new Set(PERSONALITIES.map((p) => p.id)).size).toBe(PERSONALITIES.length)
    PERSONALITIES.forEach((p, i) => {
      expect(p.level).toBe(i + 1)
      expect(p.name).toBe(`Seviye ${i + 1}`)
      expect(p.color).toBe(BOT_COLOR)
      expect(p.elo).toBeGreaterThanOrEqual(400)
      expect(p.elo).toBeLessThanOrEqual(3000)
      if (i > 0) expect(p.elo).toBeGreaterThan(PERSONALITIES[i - 1].elo)
      expect(p.note.tr.length).toBeGreaterThan(3)
      expect(p.note.tr.length).toBeLessThanOrEqual(45)
      expect(p.note.en.length).toBeGreaterThan(3)
    })
  })
})
