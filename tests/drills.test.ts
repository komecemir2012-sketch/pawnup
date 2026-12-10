import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { MODEL_GAMES } from '../src/shared/data/modelGames'
import {
  ALL_SQUARES,
  attackedPieces,
  attackTaskFromGames,
  KNIGHT_CHOICES,
  knightDistance,
  knightMoves,
  knightPath,
  makeKnightTask,
  sameSquares
} from '../src/shared/tools'
import { seededRng } from './helpers/nodeEngine'

const games = MODEL_GAMES.map((g) => {
  const c = new Chess()
  c.loadPgn(g.pgn)
  return c.history()
})

describe('at kaç hamlede gider', () => {
  it('bilinen mesafeler', () => {
    expect(knightDistance('b1', 'c3')).toBe(1)
    expect(knightDistance('a1', 'b2')).toBe(4) // köşe istisnası
    expect(knightDistance('a1', 'h8')).toBe(6)
    expect(knightDistance('e4', 'e5')).toBe(3)
    expect(knightDistance('d4', 'd4')).toBe(0)
    expect(knightMoves('a1').sort()).toEqual(['b3', 'c2'])
    expect(knightMoves('e4')).toHaveLength(8)
  })

  it('yol her adımda geçerli bir at hamlesi ve mesafe simetrik', () => {
    for (const from of ALL_SQUARES) {
      for (const to of ALL_SQUARES) {
        const p = knightPath(from, to)
        expect(p[0]).toBe(from)
        expect(p[p.length - 1]).toBe(to)
        for (let i = 1; i < p.length; i++) expect(knightMoves(p[i - 1])).toContain(p[i])
        expect(p.length - 1).toBe(knightDistance(to, from))
        expect(p.length - 1).toBeLessThanOrEqual(6)
      }
    }
  })

  it('görevler seçeneklerin içinde ve tutarlı', () => {
    const rng = seededRng(3)
    const seen = new Set<number>()
    for (let i = 0; i < 300; i++) {
      const t = makeKnightTask(rng)
      expect(t.from).not.toBe(t.to)
      expect(KNIGHT_CHOICES).toContain(t.answer)
      expect(knightDistance(t.from, t.to)).toBe(t.answer)
      expect(t.path).toHaveLength(t.answer + 1)
      seen.add(t.answer)
    }
    for (const n of [1, 2, 3, 4, 5]) expect(seen.has(n)).toBe(true)
  })
})

describe('hangi taşlar saldırı altında', () => {
  it('basit pozisyon', () => {
    // Beyaz at e5'te, siyah piyon d6'da: at saldırı altında; f3 fili ise h5 vezirince
    const fen = '4k3/8/3p4/4N2q/8/5B2/8/4K3 w - - 0 1'
    const r = attackedPieces(fen, 'w')
    expect(r.squares).toEqual(['e5', 'f3'])
    expect(r.attackers.e5).toEqual(['d6', 'h5'])
    expect(r.attackers.f3).toEqual(['h5'])
    // siyah vezir de filce saldırı altında, şah değil
    expect(attackedPieces(fen, 'b').squares).toEqual(['h5'])
  })

  it('şah çekilmişse şah da sayılır', () => {
    const c = new Chess()
    for (const m of ['e4', 'f5', 'Qh5+']) c.move(m)
    expect(attackedPieces(c.fen(), 'b').squares).toContain('e8')
  })

  it('model oyunlardan üretilen görevler doğru', () => {
    const rng = seededRng(11)
    let empty = 0
    for (let i = 0; i < 200; i++) {
      const t = attackTaskFromGames(games, rng)
      expect(t).not.toBeNull()
      const c = new Chess(t!.fen)
      expect(c.turn()).toBe(t!.color)
      expect(c.isGameOver()).toBe(false)
      expect(t!.answer.length).toBeLessThanOrEqual(5)
      if (!t!.answer.length) empty++
      const them = t!.color === 'w' ? 'b' : 'w'
      for (const sq of t!.answer) {
        expect(c.get(sq as never)?.color).toBe(t!.color)
        expect(c.isAttacked(sq as never, them)).toBe(true)
      }
      // saldırılmayan hiçbir taş cevapta değil
      for (const row of c.board())
        for (const p of row) if (p && p.color === t!.color && !t!.answer.includes(p.square)) expect(c.isAttacked(p.square, them)).toBe(false)
    }
    expect(empty).toBeLessThan(80)
  })

  it('küme karşılaştırması sırasız', () => {
    expect(sameSquares(['e4', 'd5'], ['d5', 'e4'])).toBe(true)
    expect(sameSquares([], [])).toBe(true)
    expect(sameSquares(['e4'], ['e4', 'd5'])).toBe(false)
  })
})

describe('model oyun notları', () => {
  it('her oyunda not var; yarım hamleler geçerli aralıkta, sıralı ve tekil', () => {
    MODEL_GAMES.forEach((g, i) => {
      const len = games[i].length
      expect(g.notes?.length ?? 0, g.id).toBeGreaterThanOrEqual(5)
      let prev = -1
      for (const n of g.notes!) {
        expect(n.ply, g.id).toBeGreaterThanOrEqual(g.startPly)
        expect(n.ply, g.id).toBeLessThanOrEqual(len)
        expect(n.ply, g.id).toBeGreaterThan(prev)
        prev = n.ply
        expect(n.text.length, n.text).toBeLessThanOrEqual(140)
      }
      // son pozisyonun (mat ya da terk) bir notu var
      expect(g.notes![g.notes!.length - 1].ply, g.id).toBe(len)
    })
  })

  it('notlarda geçen kareler o pozisyonla tutarlı: "Mat" notu gerçekten mat pozisyonunda', () => {
    MODEL_GAMES.forEach((g, i) => {
      const last = g.notes![g.notes!.length - 1]
      const c = new Chess()
      for (const s of games[i].slice(0, last.ply)) c.move(s)
      if (/^Mat\b/.test(last.text)) expect(c.isCheckmate(), g.id).toBe(true)
      for (const n of g.notes!) {
        if (!/^(Çifte şah|Açarak şah|Şah!)/.test(n.text)) continue
        const d = new Chess()
        for (const s of games[i].slice(0, n.ply)) d.move(s)
        expect(d.inCheck(), `${g.id} ${n.ply}`).toBe(true)
      }
    })
  })
})
