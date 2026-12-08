/**
 * Açılış repertuvarı mantığı (Electron'dan bağımsız, testli).
 * Repertuvar = bir hamle ağacı (PGN ile saklanır) + kullanıcının rengi.
 *  - Satır (line): kökten bir yaprağa giden yol; aralıklı tekrar kartı satır başına tutulur.
 *  - Kullanıcı hamlesi: sırası kullanıcının renginde olan pozisyondan yapılan hamle.
 */
import { addMove, createTree, node, treeToPgn, type MoveNode, type MoveTree } from './moveTree'
import { parseMany } from './pgn'

export type RepColor = 'w' | 'b'

export interface RepLine {
  /** Kalıcı anahtar: UCI hamleler boşlukla (SRS kart kimliği) */
  key: string
  moves: string[]
  sans: string[]
  nodeIds: number[]
}

export const lineKey = (moves: string[]): string => moves.join(' ')

/** Pozisyonda sıra kimde (FEN'in 2. alanı). */
export const turnOf = (fen: string): RepColor => (fen.split(' ')[1] === 'b' ? 'b' : 'w')

/** Düğüme giden hamle kullanıcının mı? (hamleden ÖNCEKİ pozisyonda sıra kullanıcıdaysa) */
export function isUserMove(tree: MoveTree, n: MoveNode, color: RepColor): boolean {
  if (n.parent === null) return false
  return turnOf(tree.nodes[n.parent].fen) === color
}

/** Kökten tüm yapraklara giden satırlar (derinlik öncelikli, ana hat önce). */
export function repLines(tree: MoveTree): RepLine[] {
  const out: RepLine[] = []
  const walk = (id: number, moves: string[], sans: string[], ids: number[]): void => {
    const n = node(tree, id)
    if (n.children.length === 0) {
      if (moves.length > 0) out.push({ key: lineKey(moves), moves, sans, nodeIds: ids })
      return
    }
    for (const c of n.children) {
      const ch = tree.nodes[c]
      walk(c, [...moves, ch.uci], [...sans, ch.san], [...ids, c])
    }
  }
  walk(tree.root, [], [], [])
  return out
}

export interface QuizPosition {
  /** Sorunun sorulduğu pozisyonun düğümü (sıra kullanıcıda) */
  nodeId: number
  fen: string
  /** Kabul edilen cevaplar (repertuvardaki devamlar, UCI) */
  answers: string[]
  /** Buraya gelen hamleler (bağlam için) */
  path: string[]
}

/** Sırası kullanıcıda olan ve repertuvarda devamı bulunan tüm pozisyonlar. */
export function quizPositions(tree: MoveTree, color: RepColor): QuizPosition[] {
  const out: QuizPosition[] = []
  const walk = (id: number, path: string[]): void => {
    const n = node(tree, id)
    if (n.children.length > 0 && turnOf(n.fen) === color) {
      out.push({ nodeId: id, fen: n.fen, answers: n.children.map((c) => tree.nodes[c].uci), path })
    }
    for (const c of n.children) walk(c, [...path, tree.nodes[c].san])
  }
  walk(tree.root, [])
  return out
}

export type DeviationKind = 'me' | 'opponent' | 'end' | 'none'

export interface Deviation {
  kind: DeviationKind
  /** Sapmanın olduğu yarım hamle (0 tabanlı, oyunun hamle dizisinde); 'none' için oyun uzunluğu */
  ply: number
  /** Oynanan hamle (SAN) — 'none' ve 'end' için boş olabilir */
  played: string
  /** Repertuvarın beklediği/kapsadığı hamleler (SAN) */
  expected: string[]
  /** Repertuvarda kalınan son düğüm */
  nodeId: number
}

/**
 * Bir oyunun repertuvardan ayrıldığı nokta.
 *  - me: kullanıcı repertuvardaki hamleyi oynamadı
 *  - opponent: rakip repertuvarda olmayan bir hamle yaptı (hazırlık eksik)
 *  - end: repertuvar satırı bitti, oyun devam etti (normal)
 *  - none: oyun repertuvarın içinde bitti
 */
export function findDeviation(tree: MoveTree, color: RepColor, sans: string[]): Deviation {
  let cur = node(tree, tree.root)
  for (let i = 0; i < sans.length; i++) {
    const san = sans[i]
    if (cur.children.length === 0) return { kind: 'end', ply: i, played: san, expected: [], nodeId: cur.id }
    const kids = cur.children.map((c) => tree.nodes[c])
    const next = kids.find((k) => k.san === san)
    if (!next) {
      return {
        kind: turnOf(cur.fen) === color ? 'me' : 'opponent',
        ply: i,
        played: san,
        expected: kids.map((k) => k.san),
        nodeId: cur.id
      }
    }
    cur = next
  }
  return { kind: 'none', ply: sans.length, played: '', expected: [], nodeId: cur.id }
}

/** `src` ağacındaki tüm hamleleri `dst` ağacına ekler (aynı başlangıç pozisyonu varsayılır). Eklenen hamle sayısı. */
export function mergeTree(dst: MoveTree, src: MoveTree): number {
  let added = 0
  const walk = (srcId: number, dstId: number): void => {
    const s = node(src, srcId)
    for (const c of s.children) {
      const sc = src.nodes[c]
      const before = dst.nextId
      const d = addMove(dst, dstId, sc.uci)
      if (!d) continue
      if (dst.nextId > before) added++
      if (sc.comment && !d.comment) d.comment = sc.comment
      walk(c, d.id)
    }
  }
  walk(src.root, dst.root)
  return added
}

/** Hamle dizisini (UCI) ağaca ekler; son düğümün kimliği (yasadışı hamlede null). */
export function addLine(tree: MoveTree, moves: string[]): number | null {
  let cur = tree.root
  for (const m of moves) {
    const n = addMove(tree, cur, m)
    if (!n) return null
    cur = n.id
  }
  return cur
}

/**
 * Bir veya birden çok oyunlu PGN metnini tek repertuvar ağacında birleştirir.
 * Standart başlangıç pozisyonu olmayan oyunlar atlanır.
 */
export function treeFromPgn(text: string): { tree: MoveTree; games: number; errors: string[] } {
  const { games, errors } = parseMany(text)
  const tree = createTree()
  const rootFen = tree.nodes[tree.root].fen
  let used = 0
  const errs = errors.map((e) => `${e.index + 1}. oyun: ${e.message}`)
  games.forEach((g, i) => {
    if (g.tree.nodes[g.tree.root].fen !== rootFen) {
      errs.push(`${i + 1}. oyun: başlangıç pozisyonu standart değil`)
      return
    }
    const rootComment = g.tree.nodes[g.tree.root].comment
    if (rootComment && !tree.nodes[tree.root].comment) tree.nodes[tree.root].comment = rootComment
    mergeTree(tree, g.tree)
    used++
  })
  return { tree, games: used, errors: errs }
}

export function repertoireToPgn(tree: MoveTree, name: string, color: RepColor): string {
  return treeToPgn(tree, { Event: name, White: color === 'w' ? 'Repertuvar' : '?', Black: color === 'b' ? 'Repertuvar' : '?' }, '*')
}

/** Ağaçtaki kullanıcı hamlesi sayısı ve satır sayısı (özet için). */
export function repStats(tree: MoveTree, color: RepColor): { lines: number; userMoves: number; maxDepth: number } {
  let userMoves = 0
  let maxDepth = 0
  for (const n of Object.values(tree.nodes)) {
    if (isUserMove(tree, n, color)) userMoves++
    maxDepth = Math.max(maxDepth, n.ply)
  }
  return { lines: repLines(tree).length, userMoves, maxDepth }
}

/** Satır eğitimi sonucu → SM-2 kalitesi: hatasız 5, bir hata 3, daha fazlası 1. */
export function lineQuality(mistakes: number, hints: number): 0 | 1 | 2 | 3 | 4 | 5 {
  if (mistakes === 0 && hints === 0) return 5
  if (mistakes === 0) return 4
  if (mistakes === 1) return 3
  return 1
}

/** Hazır paketin satırlarından repertuvar ağacı (yasadışı hamlede hata fırlatır). */
export function packTree(pack: { intro: string; lines: string[] }): MoveTree {
  const tree = createTree()
  tree.nodes[tree.root].comment = pack.intro
  pack.lines.forEach((line, i) => {
    const { games, errors } = parseMany(line)
    if (errors.length > 0 || games.length !== 1) throw new Error(`satır ${i + 1}: ${errors[0]?.message ?? 'ayrıştırılamadı'}`)
    mergeTree(tree, games[0].tree)
  })
  return tree
}
