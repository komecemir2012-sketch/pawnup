import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import {
  detectOutcome,
  hasMatingMaterial,
  isValidFen,
  materialInfo,
  resignOutcome,
  scoreFor,
  timeoutOutcome
} from '../src/renderer/src/chess/rules'
import { buildPgn, pgnFileName } from '../src/renderer/src/chess/pgn'
import { botAcceptsDraw } from '../src/renderer/src/engine/drawOffer'

describe('Oyun sonu kuralları', () => {
  it('çoban matı → siyah kazanır (aptal matı)', () => {
    const c = new Chess()
    for (const m of ['f3', 'e5', 'g4', 'Qh4#']) c.move(m)
    expect(detectOutcome(c)).toEqual({ result: '0-1', winner: 'b', termination: 'checkmate' })
  })

  it('pat, yetersiz materyal, üç tekrar', () => {
    expect(detectOutcome(new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'))?.termination).toBe('stalemate')
    expect(detectOutcome(new Chess('8/8/4k3/8/8/2K5/5N2/8 w - - 0 1'))?.termination).toBe('insufficient')
    const c = new Chess()
    for (let i = 0; i < 2; i++) for (const m of ['Nf3', 'Nf6', 'Ng1', 'Ng8']) c.move(m)
    expect(detectOutcome(c)?.termination).toBe('threefold')
  })

  it('süre aşımı: rakipte mat materyali yoksa beraberlik', () => {
    const kOnly = new Chess('8/8/4k3/8/8/2K5/8/7q w - - 0 1') // beyazda yalnız şah
    expect(hasMatingMaterial(kOnly, 'w')).toBe(false)
    expect(timeoutOutcome(kOnly, 'b').termination).toBe('timeoutVsInsufficient')
    expect(timeoutOutcome(kOnly, 'w')).toEqual({ result: '0-1', winner: 'b', termination: 'timeout' })
    const kn = new Chess('8/8/4k3/8/8/2K5/5N2/7q w - - 0 1')
    expect(hasMatingMaterial(kn, 'w')).toBe(false)
  })

  it('teslim ve skor', () => {
    const o = resignOutcome('w')
    expect(o.result).toBe('0-1')
    expect(scoreFor(o, 'b')).toBe(1)
    expect(scoreFor(o, 'w')).toBe(0)
  })

  it('materyal ve alınan taşlar', () => {
    const m = materialInfo('rnb1kbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR w KQkq - 0 1')
    expect(m.diff).toBe(9) // siyah vezir eksik
    expect(m.capturedByWhite).toEqual(['q'])
    expect(m.capturedByBlack).toEqual([])
  })

  it('FEN doğrulama', () => {
    expect(isValidFen('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1').ok).toBe(true)
    expect(isValidFen('bozuk fen').ok).toBe(false)
    expect(isValidFen('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')).toEqual({ ok: false, error: 'gameOver' })
  })
})

describe('PGN', () => {
  it('başlıklar ve sonuç PGN metnine yazılır', () => {
    const c = new Chess()
    for (const m of ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6', 'Qxf7#']) c.move(m)
    const pgn = buildPgn(c, { Event: 'Test', White: 'Oyuncu', Black: 'Bot', Result: '1-0', WhiteElo: null })
    expect(pgn).toContain('[White "Oyuncu"]')
    expect(pgn).not.toContain('WhiteElo')
    expect(pgn).toMatch(/4\. Qxf7# 1-0\s*$/)
    const back = new Chess()
    back.loadPgn(pgn)
    expect(back.isCheckmate()).toBe(true)
  })

  it('özel pozisyondan başlayan oyun FEN başlığı taşır', () => {
    const fen = '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1'
    const c = new Chess(fen)
    c.move('e4')
    const pgn = buildPgn(c, { Result: '*' })
    expect(pgn).toContain(`[FEN "${fen}"]`)
    expect(pgn).toContain('[SetUp "1"]')
  })

  it('dosya adı güvenli', () => {
    expect(pgnFileName('Çaylak Cem', 'Oyuncu/1', new Date(2026, 11, 8))).toBe('2026-12-08_Çaylak-Cem_vs_Oyuncu-1.pgn')
  })
})

describe('Beraberlik teklifi', () => {
  it('kural tablosu', () => {
    expect(botAcceptsDraw({ evalCp: -300, ply: 4, phase: 'opening' })).toBe(true)
    expect(botAcceptsDraw({ evalCp: 0, ply: 10, phase: 'opening' })).toBe(false)
    expect(botAcceptsDraw({ evalCp: 20, ply: 40, phase: 'endgame' })).toBe(true)
    expect(botAcceptsDraw({ evalCp: 20, ply: 40, phase: 'middlegame' })).toBe(false)
    expect(botAcceptsDraw({ evalCp: 10, ply: 70, phase: 'middlegame' })).toBe(true)
    expect(botAcceptsDraw({ evalCp: 200, ply: 90, phase: 'endgame' })).toBe(false)
  })
})
