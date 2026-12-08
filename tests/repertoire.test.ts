import { describe, expect, it } from 'vitest'
import { REPERTOIRE_PACKS } from '../src/shared/data/repertoirePacks'
import { createTree, mainline } from '../src/shared/moveTree'
import { parsePgn } from '../src/shared/pgn'
import {
  addLine,
  findDeviation,
  isUserMove,
  lineQuality,
  mergeTree,
  packTree,
  quizPositions,
  repLines,
  repStats,
  repertoireToPgn,
  treeFromPgn
} from '../src/shared/repertoire'

describe('hazır repertuvar paketleri', () => {
  it('tüm satırlar yasal ve her paket en az 5 satır içeriyor', () => {
    expect(REPERTOIRE_PACKS.length).toBeGreaterThanOrEqual(4)
    for (const p of REPERTOIRE_PACKS) {
      const tree = packTree(p) // yasadışı hamlede fırlatır
      const lines = repLines(tree)
      expect(lines.length, p.id).toBe(p.lines.length)
      expect(lines.length, p.id).toBeGreaterThanOrEqual(5)
      for (const l of lines) expect(l.moves.length, `${p.id}: ${l.sans.join(' ')}`).toBeGreaterThanOrEqual(10)
      expect(tree.nodes[tree.root].comment).toBe(p.intro)
    }
  })

  it('kullanıcının her pozisyonunda TEK cevap var (repertuvar çelişkisiz)', () => {
    for (const p of REPERTOIRE_PACKS) {
      const tree = packTree(p)
      for (const q of quizPositions(tree, p.color)) {
        expect(q.answers.length, `${p.id} @ ${q.path.join(' ')}`).toBe(1)
      }
    }
  })

  it('paket PGN olarak dışa aktarılıp geri okunabiliyor', () => {
    for (const p of REPERTOIRE_PACKS) {
      const tree = packTree(p)
      const pgn = repertoireToPgn(tree, p.name, p.color)
      const back = treeFromPgn(pgn)
      expect(back.errors).toEqual([])
      expect(repLines(back.tree).map((l) => l.key).sort()).toEqual(repLines(tree).map((l) => l.key).sort())
    }
  })
})

describe('repertuvar mantığı', () => {
  const build = () => {
    const tree = createTree()
    addLine(tree, ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4'])
    addLine(tree, ['e2e4', 'c7c5', 'g1f3'])
    return tree
  }

  it('satırlar ve soru pozisyonları', () => {
    const tree = build()
    const lines = repLines(tree)
    expect(lines.map((l) => l.sans.join(' '))).toEqual(['e4 e5 Nf3 Nc6 Bc4', 'e4 c5 Nf3'])
    const qs = quizPositions(tree, 'w')
    // başlangıç, 1...e5 sonrası, 2...Ac6 sonrası, 1...c5 sonrası
    expect(qs).toHaveLength(4)
    expect(qs[0].answers).toEqual(['e2e4'])
    expect(quizPositions(tree, 'b').map((q) => q.answers.length)).toEqual([2, 1])
    expect(repStats(tree, 'w')).toEqual({ lines: 2, userMoves: 4, maxDepth: 5 })
    const e4 = mainline(tree)[0]
    expect(isUserMove(tree, e4, 'w')).toBe(true)
    expect(isUserMove(tree, e4, 'b')).toBe(false)
  })

  it('sapma: ben / rakip / satır sonu / yok', () => {
    const tree = build()
    expect(findDeviation(tree, 'w', ['d4'])).toMatchObject({ kind: 'me', ply: 0, played: 'd4', expected: ['e4'] })
    expect(findDeviation(tree, 'w', ['e4', 'e6', 'd4'])).toMatchObject({ kind: 'opponent', ply: 1, played: 'e6', expected: ['e5', 'c5'] })
    expect(findDeviation(tree, 'w', ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'])).toMatchObject({ kind: 'me', ply: 4, expected: ['Bc4'] })
    expect(findDeviation(tree, 'w', ['e4', 'c5', 'Nf3', 'd6'])).toMatchObject({ kind: 'end', ply: 3 })
    expect(findDeviation(tree, 'w', ['e4', 'c5'])).toMatchObject({ kind: 'none', ply: 2 })
    expect(findDeviation(tree, 'b', ['e4', 'e5', 'Nf3', 'd6'])).toMatchObject({ kind: 'me', ply: 3, expected: ['Nc6'] })
  })

  it('birleştirme ve PGN içe aktarma (varyantlı, çok oyunlu)', () => {
    const tree = build()
    const other = parsePgn('1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 (3... Nf6 4. d3) 4. c3 *').tree
    const added = mergeTree(tree, other)
    expect(added).toBe(4) // Bc5, c3, Nf6, d3
    expect(repLines(tree)).toHaveLength(3)
    const many = treeFromPgn('[Event "a"]\n\n1. d4 d5 2. c4 *\n\n[Event "b"]\n\n1. d4 Nf6 2. c4 *\n\n[Event "c"]\n[FEN "8/8/8/4k3/8/8/4P3/4K3 w - - 0 1"]\n[SetUp "1"]\n\n1. Kd2 *\n')
    expect(many.games).toBe(2)
    expect(many.errors).toHaveLength(1)
    expect(repLines(many.tree)).toHaveLength(2)
    expect(addLine(createTree(), ['e2e4', 'e2e4'])).toBeNull()
  })

  it('SM-2 kalitesi', () => {
    expect(lineQuality(0, 0)).toBe(5)
    expect(lineQuality(0, 1)).toBe(4)
    expect(lineQuality(1, 0)).toBe(3)
    expect(lineQuality(3, 0)).toBe(1)
  })
})
