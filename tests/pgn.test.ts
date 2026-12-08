import { describe, expect, it } from 'vitest'
import { addMove, createTree, deleteFrom, isMainline, mainline, pathTo, promote, treeToPgn } from '../src/shared/moveTree'
import { mainlineUci, parseMany, parsePgn, PgnError, splitPgn } from '../src/shared/pgn'

const MULTI = `[Event "Kulüp"]
[White "Ali"]
[Black "Ayşe"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bb5 1-0

[Event "Kulüp"]
[White "Ayşe"]
[Black "Ali"]
[Result "0-1"]

1. d4 d5 0-1
`

const RICH = `[Event "Analiz"]
[White "A"]
[Black "B"]
[Result "*"]

{Başlangıç yorumu} 1. e4 {merkez} e5 (1... c5 2. Nf3 (2. c3 d5) 2... d6) (1... e6) 2. Nf3! Nc6 $1 3. Bc4 Bc5?! *`

describe('PGN bölme', () => {
  it('çok oyunlu dosyayı böler', () => {
    const parts = splitPgn(MULTI)
    expect(parts).toHaveLength(2)
    expect(parts[1]).toContain('[White "Ayşe"]')
  })

  it('başlıksız tek oyun', () => {
    expect(splitPgn('1. e4 e5 2. Nf3 *')).toHaveLength(1)
  })

  it('parseMany bozuk oyunu atlar ve bildirir', () => {
    const r = parseMany(MULTI + '\n[Event "x"]\n\n1. e4 e5 2. Ke3 *\n')
    expect(r.games).toHaveLength(2)
    expect(r.errors).toHaveLength(1)
    expect(r.errors[0].message).toContain('Ke3')
  })
})

describe('PGN ayrıştırma', () => {
  it('başlıklar, ana hat, sonuç', () => {
    const g = parsePgn(splitPgn(MULTI)[0])
    expect(g.headers.White).toBe('Ali')
    expect(g.result).toBe('1-0')
    expect(mainlineUci(g).sans).toEqual(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'])
  })

  it('yorum, NAG ve iç içe varyasyonlar', () => {
    const g = parsePgn(RICH)
    const t = g.tree
    expect(t.nodes[t.root].comment).toBe('Başlangıç yorumu')
    const line = mainline(t)
    expect(line.map((n) => n.san)).toEqual(["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5"])
    expect(line[0].comment).toBe('merkez')
    expect(line[2].nags).toEqual([1])
    expect(line[3].nags).toEqual([1])
    expect(line[5].nags).toEqual([6])
    // e4 düğümünün 3 çocuğu: e5 (ana), c5, e6
    const e4 = t.nodes[line[0].id]
    expect(e4.children.map((id) => t.nodes[id].san)).toEqual(['e5', 'c5', 'e6'])
    const c5 = t.nodes[e4.children[1]]
    const nf3 = t.nodes[c5.children[0]]
    expect(nf3.children.map((id) => t.nodes[id].san)).toEqual(['d6'])
    const c5kids = c5.children.map((id) => t.nodes[id].san)
    expect(c5kids).toEqual(['Nf3', 'c3'])
  })

  it('dışa aktarma → tekrar okuma aynı ağacı verir', () => {
    const g = parsePgn(RICH)
    const out = treeToPgn(g.tree, g.headers, g.result)
    expect(out.replace(/\s+/g, ' ')).toContain('(1... c5 2. Nf3 (2. c3 d5) 2... d6)')
    const g2 = parsePgn(out)
    expect(mainline(g2.tree).map((n) => n.san)).toEqual(mainline(g.tree).map((n) => n.san))
    expect(Object.keys(g2.tree.nodes).length).toBe(Object.keys(g.tree.nodes).length)
    expect(mainline(g2.tree)[0].comment).toBe('merkez')
  })

  it('FEN başlığından başlar', () => {
    const g = parsePgn('[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1"]\n\n1. e4 Kd7 *')
    expect(mainlineUci(g)).toMatchObject({ moves: ['e2e4', 'e8d7'] })
    expect(treeToPgn(g.tree, {})).toContain('[FEN "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1"]')
  })

  it('geçersiz hamlede anlaşılır hata', () => {
    expect(() => parsePgn('1. e4 e5 2. Qh8 *')).toThrow(PgnError)
    expect(() => parsePgn('1. e4 e5 2. Qh8 *')).toThrow(/Qh8/)
  })

  it('"1.e4" bitişik numara ve "0-0" rok yazımı', () => {
    const g = parsePgn('1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.0-0 *')
    expect(mainlineUci(g).sans.at(-1)).toBe('O-O')
  })
})

describe('hamle ağacı', () => {
  it('aynı hamle tekrar eklenince yeni düğüm açılmaz; yasadışı hamle null', () => {
    const t = createTree()
    const a = addMove(t, t.root, 'e4')!
    const b = addMove(t, t.root, 'e2e4')!
    expect(b.id).toBe(a.id)
    expect(addMove(t, a.id, 'e4')).toBeNull()
  })

  it('varyasyonu ana hatta yükseltme ve silme', () => {
    const t = createTree()
    const e4 = addMove(t, t.root, 'e4')!
    const e5 = addMove(t, e4.id, 'e5')!
    const c5 = addMove(t, e4.id, 'c5')!
    const nf3 = addMove(t, c5.id, 'Nf3')!
    expect(isMainline(t, nf3.id)).toBe(false)
    promote(t, nf3.id)
    expect(isMainline(t, nf3.id)).toBe(true)
    expect(mainline(t).map((n) => n.san)).toEqual(['e4', 'c5', 'Nf3'])
    expect(pathTo(t, nf3.id).map((n) => n.ply)).toEqual([1, 2, 3])
    expect(deleteFrom(t, c5.id)).toBe(e4.id)
    expect(t.nodes[nf3.id]).toBeUndefined()
    expect(mainline(t).map((n) => n.san)).toEqual(['e4', 'e5'])
    expect(e5.id).toBeGreaterThan(0)
  })
})
