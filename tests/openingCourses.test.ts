import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import { COURSE_GROUPS, OPENING_COURSES, courseById, searchCourses } from '../src/shared/data/courses'
import { packById } from '../src/shared/data/repertoirePacks'
import { openingAt } from '../src/shared/openings'
import { packTree, quizPositions, repLines, repertoireToPgn, treeFromPgn } from '../src/shared/repertoire'

/** Satırdaki her pozisyonun açılış adı (veritabanında adı olanlar) */
function namesAlong(line: string): string[] {
  const moves = line
    .replace(/\{[^}]*\}/g, ' ')
    .replace(/\d+\.(\.\.)?/g, ' ')
    .replace(/[?!]+/g, '')
    .split(/\s+/)
    .filter(Boolean)
  const chess = new Chess()
  const names: string[] = []
  for (const m of moves) {
    chess.move(m)
    const o = openingAt(chess.fen())
    if (o) names.push(o.name)
  }
  return names
}

describe('açılış kütüphanesi', () => {
  it('70’ten fazla kurs, benzersiz kimlikler, iki renk ve her grup dolu', () => {
    expect(OPENING_COURSES.length).toBeGreaterThanOrEqual(70)
    const ids = new Set(OPENING_COURSES.map((c) => c.id))
    expect(ids.size).toBe(OPENING_COURSES.length)
    expect(OPENING_COURSES.filter((c) => c.color === 'w').length).toBeGreaterThanOrEqual(30)
    expect(OPENING_COURSES.filter((c) => c.color === 'b').length).toBeGreaterThanOrEqual(30)
    for (const g of COURSE_GROUPS) expect(OPENING_COURSES.some((c) => c.group === g.id), g.id).toBe(true)
    // hazır paketlerle kimlik çakışması yok; packById kursları da bulur
    for (const c of OPENING_COURSES) expect(packById(c.id)?.name).toBe(c.name)
    expect(courseById('c-najdorf')?.color).toBe('b')
  })

  it('her satır yasal, en az 8 yarım hamle, en az 2 satır', () => {
    const broken: string[] = []
    for (const c of OPENING_COURSES) {
      try {
        packTree(c)
      } catch (e) {
        broken.push(`${c.id}: ${(e as Error).message}`)
      }
    }
    expect(broken).toEqual([])
    for (const c of OPENING_COURSES) {
      const tree = packTree(c) // yasadışı hamlede fırlatır
      const lines = repLines(tree)
      expect(lines.length, c.id).toBe(c.lines.length)
      expect(lines.length, c.id).toBeGreaterThanOrEqual(2)
      for (const l of lines) expect(l.moves.length, `${c.id}: ${l.sans.join(' ')}`).toBeGreaterThanOrEqual(8)
      expect(tree.nodes[tree.root].comment).toBe(c.intro)
      expect(c.name.length && c.desc.length && c.intro.length, c.id).toBeTruthy()
    }
  })

  it('öğrencinin her pozisyonunda TEK cevap var', () => {
    for (const c of OPENING_COURSES) {
      for (const q of quizPositions(packTree(c), c.color)) {
        expect(q.answers.length, `${c.id} @ ${q.path.join(' ')}`).toBe(1)
      }
    }
  })

  it('her kursun ilk satırı gerçekten o açılıştan geçiyor (açılış veritabanına göre)', () => {
    const bad: string[] = []
    for (const c of OPENING_COURSES) {
      const names = namesAlong(c.lines[0])
      if (!names.some((n) => n.includes(c.match))) bad.push(`${c.id}: "${c.match}" yok → ${names.slice(-3).join(' | ')}`)
    }
    expect(bad).toEqual([])
  })

  it('PGN olarak dışa aktarılıp geri okunabiliyor', () => {
    for (const c of OPENING_COURSES) {
      const tree = packTree(c)
      const back = treeFromPgn(repertoireToPgn(tree, c.name, c.color))
      expect(back.errors, c.id).toEqual([])
      expect(repLines(back.tree).map((l) => l.key).sort()).toEqual(repLines(tree).map((l) => l.key).sort())
    }
  })

  it('arama: Türkçe ad, İngilizce ad, ECO ve hamleler', () => {
    const ids = (q: string) => searchCourses(OPENING_COURSES, q).map((c) => c.id)
    expect(ids('najdorf')).toContain('c-najdorf')
    expect(ids('SİCİLYA')).toContain('c-dragon')
    expect(ids('sicilya')).toContain('c-dragon')
    expect(ids('ispanyol')).toContain('c-ruy-lopez')
    expect(ids('ruy lopez')).toContain('c-ruy-lopez')
    expect(ids('Grunfeld')).toContain('c-grunfeld')
    expect(ids('şah gambiti')).toContain('c-kings-gambit')
    expect(ids('C42')).toContain('c-petrov')
    expect(ids('1.e4 c6')).toContain('c-caro-kann')
    expect(ids('1. d4 Nf6 2. c4 e6 3. Nc3 Bb4')).toContain('c-nimzo')
    expect(ids('')).toHaveLength(OPENING_COURSES.length)
    expect(ids('zzzz yok böyle bir şey')).toEqual([])
  })
})
