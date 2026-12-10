import { describe, expect, it } from 'vitest'
import { coachFocus, coachNotes, forkTargets, linePin, LESSON_PUZZLE_THEME, MOTIF_TOPIC, TOPIC_TRAINING, type CoachInput } from '../src/shared/coach'
import { LESSONS } from '../src/shared/data/lessons'
import { Chess } from 'chess.js'
import type { EngineScore } from '../src/shared/evaluation'
import type { MoveClass, MoveReview, MistakeReason } from '../src/shared/review'

const cp = (v: number): EngineScore => ({ type: 'cp', value: v })

/** Elle kurulmuş inceleme kaydı (motor gerekmeden kuralları denetlemek için). */
function mk(fen: string, uci: string, o: { cls?: MoveClass; best?: string; reason?: MistakeReason; scoreAfter?: EngineScore; bestScore?: EngineScore; loss?: number; reply?: string[] }): CoachInput {
  const color = fen.split(' ')[1] as 'w' | 'b'
  const move: MoveReview = {
    ply: 1,
    san: '',
    uci,
    color,
    cls: o.cls ?? 'blunder',
    winBefore: 50,
    winAfter: 10,
    loss: o.loss ?? 40,
    accuracy: 20,
    scoreAfter: o.scoreAfter ?? cp(color === 'w' ? -500 : 500),
    best: o.best ?? null,
    bestSan: null,
    bestLine: [],
    bestPv: o.best ? [o.best] : [],
    bestScore: o.bestScore ?? cp(0),
    reason: o.reason
  }
  return { fenBefore: fen, uci, move, replyPv: o.reply ?? [] }
}

describe('koç yorumu (kurallar)', () => {
  it('arka sıra matı', () => {
    const n = coachNotes(mk('r5k1/5ppp/8/8/8/8/5PPP/3R2K1 b - - 0 1', 'a8a2', { reason: 'allowsMate', scoreAfter: { type: 'mate', value: 1 }, reply: ['d1d8'] }))
    expect(n[0]).toMatchObject({ motif: 'backRank', square: 'd8', mate: 1 })
  })

  it('çatala izin vermek (Ac7+ şah ve kale)', () => {
    const n = coachNotes(mk('r7/4k3/8/3N4/8/8/8/7K b - - 0 1', 'e7e8', { reply: ['d5c7', 'e8d7', 'c7a8'] }))
    expect(n[0]).toMatchObject({ motif: 'allowsFork', square: 'c7', by: 'n' })
    expect(n[0].targets?.sort()).toEqual(['a8', 'e8'])
  })

  it('taşı saldırı altındaki kareye götürmek', () => {
    const n = coachNotes(mk('4k3/8/8/3p4/8/8/8/4KQ2 w - - 0 1', 'f1c4', { reply: ['d5c4'] }))
    expect(n[0]).toMatchObject({ motif: 'movedIntoAttack', square: 'c4', piece: 'q' })
  })

  it('savunmayı kaldırmak (d5 sonrası e5 atı korumasız)', () => {
    const n = coachNotes(mk('4k3/2b5/8/4N3/3P4/8/8/4K3 w - - 0 1', 'd4d5', { reply: ['c7e5'] }))
    expect(n[0]).toMatchObject({ motif: 'removedDefender', square: 'e5', piece: 'n', by: 'p' })
  })

  it('taş kazanan almayı kaçırmak', () => {
    const n = coachNotes(mk('4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1', 'e1e2', { cls: 'mistake', best: 'd1d5' }))
    expect(n[0]).toMatchObject({ motif: 'missedCapture', square: 'd5', piece: 'q' })
  })

  it('f7 zayıflığı (Kızarmış Ciğer: 5...Axd5? 6.Axf7)', () => {
    const fen = 'r1bqkb1r/ppp2ppp/2n2n2/3Pp1N1/2B5/8/PPPP1PPP/RNBQK2R b KQkq - 0 5'
    const n = coachNotes(mk(fen, 'f6d5', { cls: 'mistake', reply: ['g5f7', 'e8f7', 'd1f3'] }))
    expect(n[0]).toMatchObject({ motif: 'weakF7', square: 'f7' })
  })

  it('iyi hamlede övgü: çatal', () => {
    const n = coachNotes(mk('r3k3/8/8/3N4/8/8/8/7K w - - 0 1', 'd5c7', { cls: 'best', best: 'd5c7' }))
    expect(n[0]).toMatchObject({ motif: 'playedFork', square: 'c7' })
  })

  it('erken vezir', () => {
    const n = coachNotes(mk('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'd1h5', { cls: 'inaccuracy', loss: 6 }))
    expect(n.map((x) => x.motif)).toContain('earlyQueen')
  })

  it('çatal ve açmaz yardımcıları', () => {
    expect(forkTargets(new Chess('r3k3/2N5/8/8/8/8/8/7K b - - 0 1'), 'c7').sort()).toEqual(['a8', 'e8'])
    expect(linePin(new Chess('4k3/4n3/8/8/8/8/8/4R2K b - - 0 1'), 'e1')).toEqual({ kind: 'pin', front: 'e7', back: 'e8' })
    expect(linePin(new Chess('8/8/8/3k4/8/8/7r/1B5K b - - 0 1'), 'b1')).toBeNull()
    expect(linePin(new Chess('8/8/8/3k4/8/8/8/1B3r1K b - - 0 1'), 'b1')).toBeNull()
    expect(linePin(new Chess('8/1k6/8/8/8/5r2/8/K6B b - - 0 1'), 'h1')).toEqual({ kind: 'pin', front: 'f3', back: 'b7' })
    expect(linePin(new Chess('7k/1n6/8/8/8/5r2/8/K6B b - - 0 1'), 'h1')).toBeNull()
    expect(linePin(new Chess('8/1k6/8/8/8/5q2/8/K6B b - - 0 1'), 'h1')).toEqual({ kind: 'pin', front: 'f3', back: 'b7' })
    expect(linePin(new Chess('8/1r6/8/8/4k3/8/8/K6B b - - 0 1'), 'h1')).toEqual({ kind: 'skewer', front: 'e4', back: 'b7' })
  })
})

describe('kişisel antrenman odağı', () => {
  it('en az 2 oyunda tekrarlanan konu öne çıkar', () => {
    const f = coachFocus([
      { id: 5, motifs: ['allowsFork', 'hangs'] },
      { id: 4, motifs: ['missedFork'] },
      { id: 3, motifs: ['allowsFork', 'allowsFork'] },
      { id: 2, motifs: ['hangs'] },
      { id: 1, motifs: [] },
      { id: 0, motifs: ['hangs', 'hangs', 'hangs'] }
    ])
    expect(f).toMatchObject({ source: 'games', topic: 'fork', games: 3, of: 5, count: 4, theme: 'fork', lesson: 'l2-catal', gameId: 5 })
  })

  it('oyun yoksa bulmaca istatistiği, o da yoksa boş', () => {
    expect(coachFocus([], [{ theme: 'pin', attempts: 10, solved: 3 }, { theme: 'fork', attempts: 10, solved: 9 }])).toEqual({ source: 'puzzles', theme: 'pin', rate: 30, attempts: 10 })
    expect(coachFocus([{ id: 1, motifs: ['hangs'] }])).toMatchObject({ source: 'none' })
  })

  it('her konu ve her ders için bulmaca teması tanımlı', () => {
    for (const l of LESSONS) expect(LESSON_PUZZLE_THEME[l.id], l.id).toBeTruthy()
    for (const t of Object.values(MOTIF_TOPIC)) if (t) expect(TOPIC_TRAINING[t]).toBeTruthy()
    for (const tt of Object.values(TOPIC_TRAINING)) expect(LESSONS.some((l) => l.id === tt.lesson), tt.lesson).toBe(true)
  })
})
