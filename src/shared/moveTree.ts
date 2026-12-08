/**
 * Varyasyon ağacı (analiz tahtası, PGN içe/dışa aktarma).
 * Her düğüm bir hamledir; kökte hamle yoktur (başlangıç pozisyonu). `children[0]` ana devamdır.
 * Düğümler düz bir nesnede tutulur → JSON'a çevrilebilir, React'te sürüm sayacıyla yeniden çizilir.
 */
import { Chess } from 'chess.js'

export interface MoveNode {
  id: number
  parent: number | null
  children: number[]
  san: string
  uci: string
  /** Hamleden sonraki pozisyon (kökte başlangıç FEN'i) */
  fen: string
  /** Kök 0, ilk hamle 1 … */
  ply: number
  comment?: string
  nags?: number[]
}

export interface MoveTree {
  nodes: Record<number, MoveNode>
  root: number
  nextId: number
}

export type MoveInput = string | { from: string; to: string; promotion?: string }

export const STANDARD_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

export function createTree(startFen: string = STANDARD_FEN): MoveTree {
  const fen = new Chess(startFen).fen() // doğrular
  return { nodes: { 0: { id: 0, parent: null, children: [], san: '', uci: '', fen, ply: 0 } }, root: 0, nextId: 1 }
}

export function node(tree: MoveTree, id: number): MoveNode {
  const n = tree.nodes[id]
  if (!n) throw new Error(`düğüm yok: ${id}`)
  return n
}

const toInput = (m: MoveInput): string | { from: string; to: string; promotion?: string } => {
  if (typeof m !== 'string') return m
  if (/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m)) return { from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }
  return m.replace(/0-0-0/g, 'O-O-O').replace(/0-0/g, 'O-O')
}

/**
 * Hamle ekler; aynı hamle zaten varsa var olan düğümü döndürür. Yasadışıysa null.
 * `asMain` → yeni hamle ana devam olur (ör. ana hat sonuna ekleme).
 */
export function addMove(tree: MoveTree, parentId: number, move: MoveInput, asMain = false): MoveNode | null {
  const parent = node(tree, parentId)
  const chess = new Chess(parent.fen)
  let mv
  try {
    mv = chess.move(toInput(move))
  } catch {
    return null
  }
  const uci = mv.from + mv.to + (mv.promotion ?? '')
  const existing = parent.children.map((id) => tree.nodes[id]).find((c) => c.uci === uci)
  if (existing) return existing
  const n: MoveNode = { id: tree.nextId++, parent: parentId, children: [], san: mv.san, uci, fen: chess.fen(), ply: parent.ply + 1 }
  tree.nodes[n.id] = n
  if (asMain) parent.children.unshift(n.id)
  else parent.children.push(n.id)
  return n
}

/** Kökten (hariç) düğüme kadar olan hamleler. */
export function pathTo(tree: MoveTree, id: number): MoveNode[] {
  const out: MoveNode[] = []
  let n: MoveNode | undefined = tree.nodes[id]
  while (n && n.parent !== null) {
    out.push(n)
    n = tree.nodes[n.parent]
  }
  return out.reverse()
}

/** Verilen düğümden ilk çocukları izleyen ana hat (başlangıç düğümü hariç). */
export function mainline(tree: MoveTree, fromId: number = tree.root): MoveNode[] {
  const out: MoveNode[] = []
  let n = node(tree, fromId)
  while (n.children.length > 0) {
    n = tree.nodes[n.children[0]]
    out.push(n)
  }
  return out
}

/** Düğümün bulunduğu dalı, ayrıldığı noktada ana devam yapar. */
export function promote(tree: MoveTree, id: number): void {
  let child = node(tree, id)
  while (child.parent !== null) {
    const parent = tree.nodes[child.parent]
    const idx = parent.children.indexOf(child.id)
    if (idx > 0) {
      parent.children.splice(idx, 1)
      parent.children.unshift(child.id)
      return
    }
    child = parent
  }
}

/** Düğümü ve altındaki tüm hamleleri siler; üst düğümün kimliğini döndürür. */
export function deleteFrom(tree: MoveTree, id: number): number | null {
  const n = node(tree, id)
  if (n.parent === null) return null
  const parent = tree.nodes[n.parent]
  parent.children = parent.children.filter((c) => c !== id)
  const stack = [id]
  while (stack.length) {
    const cur = stack.pop()!
    stack.push(...tree.nodes[cur].children)
    delete tree.nodes[cur]
  }
  return parent.id
}

/** Düğümün ana hatta olup olmadığı. */
export function isMainline(tree: MoveTree, id: number): boolean {
  let n = node(tree, id)
  while (n.parent !== null) {
    const parent = tree.nodes[n.parent]
    if (parent.children[0] !== n.id) return false
    n = parent
  }
  return true
}

// ---------------------------------------------------------------------------
// PGN hamle metni

const NAG_SYMBOL: Record<number, string> = { 1: '!', 2: '?', 3: '!!', 4: '??', 5: '!?', 6: '?!' }

function moveNumber(fenBefore: string): { no: number; white: boolean } {
  const p = fenBefore.split(' ')
  return { no: Number(p[5]) || 1, white: p[1] === 'w' }
}

function writeMove(tree: MoveTree, n: MoveNode, forceNumber: boolean, out: string[]): void {
  const parent = tree.nodes[n.parent!]
  const { no, white } = moveNumber(parent.fen)
  let tok = ''
  if (white) tok = `${no}. `
  else if (forceNumber) tok = `${no}... `
  tok += n.san
  for (const nag of n.nags ?? []) tok += NAG_SYMBOL[nag] ? NAG_SYMBOL[nag] : ` $${nag}`
  out.push(tok)
  if (n.comment) out.push(`{ ${n.comment.replace(/[{}]/g, '')} }`)
}

function writeLine(tree: MoveTree, fromId: number, forceFirst: boolean, out: string[]): void {
  let cur = tree.nodes[fromId]
  let force = forceFirst
  while (cur.children.length > 0) {
    const [mainId, ...vars] = cur.children
    const main = tree.nodes[mainId]
    writeMove(tree, main, force, out)
    force = !!main.comment
    for (const v of vars) {
      out.push('(')
      writeMove(tree, tree.nodes[v], true, out)
      writeLine(tree, v, !!tree.nodes[v].comment, out)
      out.push(')')
      force = true
    }
    cur = main
  }
}

/** Ağacı PGN hamle metnine çevirir (sonuç dahil). */
export function treeToMovetext(tree: MoveTree, result = '*'): string {
  const out: string[] = []
  const root = tree.nodes[tree.root]
  if (root.comment) out.push(`{ ${root.comment} }`)
  writeLine(tree, tree.root, true, out)
  out.push(result)
  // "( 1... c5" → "(1... c5" ; "Nf3 )" → "Nf3)"
  return wrap(out.join(' ').replace(/\( /g, '(').replace(/ \)/g, ')'), 80)
}

function wrap(text: string, width: number): string {
  const words = text.split(' ')
  const lines: string[] = []
  let line = ''
  for (const w of words) {
    if (line && line.length + 1 + w.length > width) {
      lines.push(line)
      line = w
    } else line = line ? `${line} ${w}` : w
  }
  if (line) lines.push(line)
  return lines.join('\n')
}

const HEADER_ORDER = ['Event', 'Site', 'Date', 'Round', 'White', 'Black', 'Result']

export function treeToPgn(tree: MoveTree, headers: Record<string, string>, result?: string): string {
  const res = result ?? headers.Result ?? '*'
  const h: Record<string, string> = { Event: '?', Site: '?', Date: '????.??.??', Round: '?', White: '?', Black: '?', ...headers, Result: res }
  const startFen = tree.nodes[tree.root].fen
  if (startFen !== STANDARD_FEN) {
    h.SetUp = '1'
    h.FEN = startFen
  } else {
    delete h.SetUp
    delete h.FEN
  }
  const keys = [...HEADER_ORDER, ...Object.keys(h).filter((k) => !HEADER_ORDER.includes(k))]
  const head = keys.map((k) => `[${k} "${String(h[k]).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"]`).join('\n')
  return `${head}\n\n${treeToMovetext(tree, res)}\n`
}
