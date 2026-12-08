import { describe, expect, it } from 'vitest'
import {
  DAILY_OFFSETS,
  checkMove,
  dailyTarget,
  localDateKey,
  motifThemes,
  previousDateKey,
  puzzleSetup,
  solutionSan,
  userMoveCount
} from '@shared/puzzles'
import { BACK_RANK, SCHOLAR } from './helpers/puzzleFixtures'

const rec = (p: { fen: string; moves: string }) => ({ fen: p.fen, moves: p.moves.split(' ') })

describe('bulmaca kurulumu ve çözüm', () => {
  it('ilk hamle rakibin hamlesidir; kullanıcı rengi ondan sonra sırası gelen taraftır', () => {
    const s = puzzleSetup(rec(SCHOLAR))
    expect(s.setupMove).toBe('g8f6')
    expect(s.userColor).toBe('w')
    expect(s.solution).toEqual(['h5f7'])
    expect(s.startFen.split(' ')[1]).toBe('w')
  })

  it('beklenen hamle doğru, başka hamle yanlış, yasa dışı hamle yanlış', () => {
    const s = puzzleSetup(rec(SCHOLAR))
    expect(checkMove(s.startFen, 'h5f7', 'h5f7')).toBe('correct')
    expect(checkMove(s.startFen, 'h5f7', 'c4f7')).toBe('wrong')
    expect(checkMove(s.startFen, 'h5f7', 'h5h8')).toBe('wrong')
  })

  it('farklı ama mat eden hamle de kabul edilir', () => {
    const fen = '6k1/5ppp/8/8/8/8/5PPP/R2R2K1 w - - 0 1'
    expect(checkMove(fen, 'd1d8', 'a1a8')).toBe('alt-mate')
    expect(checkMove(fen, 'd1d8', 'd1d7')).toBe('wrong')
  })

  it('çözüm SAN olarak hamle numaralarıyla yazılır', () => {
    expect(solutionSan(rec(SCHOLAR))).toBe('4. Qxf7#')
    expect(solutionSan(rec(BACK_RANK))).toBe('2. Rd8+ Rxd8 3. Rxd8#')
    expect(userMoveCount(rec(BACK_RANK))).toBe(2)
  })

  it('siyahın çözdüğü bulmacada numara "…" ile başlar', () => {
    // Beyaz 30. g3 oynar, siyah 30… Ve1+ ile şah çeker
    const fen = '4q1k1/5ppp/8/8/8/8/5PPP/6K1 w - - 0 30'
    expect(solutionSan({ fen, moves: ['g2g3', 'e8e1'] })).toBe('30… Qe1+')
  })

  it('motif temaları genel etiketleri ve gereksiz "mate"i ayıklar', () => {
    expect(motifThemes(['mate', 'mateIn2', 'short', 'backRankMate', 'endgame'])).toEqual(['mateIn2', 'backRankMate'])
    expect(motifThemes(['fork', 'advantage', 'middlegame'])).toEqual(['fork'])
  })
})

describe('günlük bulmaca', () => {
  it('pazartesiden pazara her gün zorlaşır', () => {
    // 2026-12-07 pazartesi
    const days = [7, 8, 9, 10, 11, 12, 13].map((d) => dailyTarget(new Date(2026, 11, d), 1200))
    for (let i = 1; i < days.length; i++) expect(days[i]).toBeGreaterThan(days[i - 1])
    expect(days[0]).toBe(1200 + DAILY_OFFSETS[1])
    expect(days[6]).toBe(1200 + DAILY_OFFSETS[0])
  })

  it('hedef puan 400-3200 aralığında kalır', () => {
    expect(dailyTarget(new Date(2026, 11, 7), 450)).toBe(400)
    expect(dailyTarget(new Date(2026, 11, 13), 3100)).toBe(3200)
  })

  it('tarih anahtarları', () => {
    expect(localDateKey(new Date(2026, 0, 5))).toBe('2026-01-05')
    expect(previousDateKey('2026-03-01')).toBe('2026-02-28')
    expect(previousDateKey('2026-01-01')).toBe('2025-12-31')
  })
})
