import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { LESSONS, LEVEL_INFO } from '../src/shared/data/lessons'
import {
  applyQuizResult,
  canMateIn,
  checkMateMove,
  isExercise,
  levelProgress,
  nextLesson,
  playSolution,
  validateLesson,
  type LessonProgress
} from '../src/shared/lessons'

describe('ders içeriği', () => {
  it('dört seviyenin her birinde en az 5 ders var, kimlikler benzersiz', () => {
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length)
    for (const level of [1, 2, 3, 4] as const) {
      expect(LESSONS.filter((l) => l.level === level).length, `seviye ${level}`).toBeGreaterThanOrEqual(5)
      expect(LEVEL_INFO[level].name.length).toBeGreaterThan(0)
    }
  })

  it('tüm FEN, hamle, mat ve seçenekler geçerli', () => {
    const errors = LESSONS.flatMap(validateLesson)
    expect(errors).toEqual([])
  })

  it('her derste en az iki etkileşimli adım ve 3 sınav sorusu var', () => {
    for (const l of LESSONS) {
      expect(l.steps.filter(isExercise).length, l.id).toBeGreaterThanOrEqual(2)
      expect(l.quiz.length, l.id).toBeGreaterThanOrEqual(3)
    }
  })

  it('hamle adımlarında sıra kullanıcının renginde başlıyor ve çözüm UCI üretilebiliyor', () => {
    for (const l of LESSONS) {
      for (const s of [...l.steps, ...l.quiz]) {
        if (s.type !== 'play') continue
        const sol = playSolution(s)
        expect(sol.uci.length).toBe(s.line.length)
        expect(sol.accept.length).toBe((s.accept ?? []).length)
      }
    }
  })
})

describe('mat arama', () => {
  it('1 ve 2 hamlede mat', () => {
    expect(canMateIn(new Chess('6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1'), 1)).toBe(true)
    expect(canMateIn(new Chess('6k1/8/8/8/8/8/R7/1R4K1 w - - 0 1'), 1)).toBe(false)
    expect(canMateIn(new Chess('6k1/8/8/8/8/8/R7/1R4K1 w - - 0 1'), 2)).toBe(true)
  })

  it('oynanan hamlenin denetimi: mat / devam / yanlış', () => {
    const fen = '6k1/8/8/8/8/8/R7/1R4K1 w - - 0 1'
    const ok = checkMateMove(fen, 'a2a7', 2)
    expect(ok.result).toBe('ok')
    expect(ok.reply).toBeTruthy()
    // rakip cevabından sonra tek hamlede mat olmalı
    expect(canMateIn(new Chess(ok.fen!), 1)).toBe(true)
    expect(checkMateMove(fen, 'b1b7', 2).result).toBe('ok') // diğer sıra da doğru
    expect(checkMateMove(fen, 'g1g2', 2).result).toBe('wrong')
    expect(checkMateMove('6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1', 'a1a8', 1).result).toBe('mate')
    expect(checkMateMove('6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1', 'a1a7', 1).result).toBe('wrong')
  })
})

describe('ilerleme', () => {
  it('sınav %70 ve üzeri → tamamlandı; en iyi sonuç saklanır', () => {
    let p: LessonProgress | null = null
    p = applyQuizResult(p, 1, 3, 100)
    expect(p).toMatchObject({ done: false, best: 33, attempts: 1 })
    p = applyQuizResult(p, 3, 3, 200)
    expect(p).toMatchObject({ done: true, best: 100, attempts: 2, at: 200 })
    p = applyQuizResult(p, 0, 3, 300)
    expect(p).toMatchObject({ done: true, best: 100, attempts: 3 })
    expect(applyQuizResult(null, 2, 3, 1).done).toBe(false) // %67 < %70
    expect(applyQuizResult(null, 3, 4, 1).done).toBe(true) // %75
  })

  it('rehberli yol ve seviye rozeti', () => {
    const progress: Record<string, LessonProgress> = {}
    expect(nextLesson(LESSONS, progress)?.id).toBe(LESSONS[0].id)
    for (const l of LESSONS.filter((x) => x.level === 1)) progress[l.id] = { done: true, best: 100, attempts: 1, at: 1 }
    expect(levelProgress(LESSONS, progress, 1).complete).toBe(true)
    expect(levelProgress(LESSONS, progress, 2)).toMatchObject({ done: 0, complete: false })
    expect(nextLesson(LESSONS, progress)?.level).toBe(2)
  })
})
