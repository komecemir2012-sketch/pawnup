/**
 * PGN okuma: çoklu oyun dosyalarını bölme, başlıklar, yorumlar, NAG'ler ve iç içe varyasyonlar.
 * Hamleler chess.js ile doğrulanır; yasadışı hamlede hangi hamlede bozulduğu bildirilir.
 */
import { addMove, createTree, mainline, type MoveTree } from './moveTree'

export interface ParsedGame {
  headers: Record<string, string>
  tree: MoveTree
  result: string
}

export class PgnError extends Error {
  constructor(
    message: string,
    readonly token?: string
  ) {
    super(message)
  }
}

/** Çok oyunlu PGN metnini oyunlara böler (başlıksız tek oyun da desteklenir). */
export function splitPgn(text: string): string[] {
  const lines = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n')
  const games: string[] = []
  let cur: string[] = []
  let inMoves = false
  for (const raw of lines) {
    const line = raw.trimEnd()
    const isHeader = /^\s*\[\w+\s+".*"\s*\]\s*$/.test(line)
    if (isHeader && inMoves) {
      if (cur.some((l) => l.trim())) games.push(cur.join('\n').trim())
      cur = []
      inMoves = false
    }
    if (!isHeader && line.trim() && !line.trim().startsWith('%')) inMoves = true
    cur.push(line)
  }
  if (cur.some((l) => l.trim())) games.push(cur.join('\n').trim())
  return games.filter((g) => g.length > 0)
}

const RESULTS = new Set(['1-0', '0-1', '1/2-1/2', '*'])
const SUFFIX_NAG: Record<string, number> = { '!': 1, '?': 2, '!!': 3, '??': 4, '!?': 5, '?!': 6 }

type Token =
  | { t: 'move'; v: string; nag?: number }
  | { t: 'comment'; v: string }
  | { t: 'open' }
  | { t: 'close' }
  | { t: 'nag'; v: number }
  | { t: 'result'; v: string }

function tokenize(movetext: string): Token[] {
  const out: Token[] = []
  let i = 0
  const s = movetext
  while (i < s.length) {
    const c = s[i]
    if (/\s/.test(c)) {
      i++
      continue
    }
    if (c === '{') {
      const end = s.indexOf('}', i + 1)
      const stop = end < 0 ? s.length : end
      out.push({ t: 'comment', v: s.slice(i + 1, stop).replace(/\s+/g, ' ').trim() })
      i = stop + 1
      continue
    }
    if (c === ';') {
      const end = s.indexOf('\n', i)
      const stop = end < 0 ? s.length : end
      out.push({ t: 'comment', v: s.slice(i + 1, stop).trim() })
      i = stop
      continue
    }
    if (c === '(') {
      out.push({ t: 'open' })
      i++
      continue
    }
    if (c === ')') {
      out.push({ t: 'close' })
      i++
      continue
    }
    if (c === '$') {
      const m = /^\$(\d+)/.exec(s.slice(i))
      if (m) out.push({ t: 'nag', v: Number(m[1]) })
      i += m ? m[0].length : 1
      continue
    }
    const m = /^[^\s{}();]+/.exec(s.slice(i))
    if (!m) {
      i++
      continue
    }
    let word = m[0]
    i += word.length
    if (RESULTS.has(word)) {
      out.push({ t: 'result', v: word })
      continue
    }
    // "12." "12..." "12...e5" "1.e4"
    const num = /^\d+\.+/.exec(word)
    if (num) word = word.slice(num[0].length)
    if (!word) continue
    const suffix = /[!?]{1,2}$/.exec(word)
    let nag: number | undefined
    if (suffix) {
      nag = SUFFIX_NAG[suffix[0]]
      word = word.slice(0, -suffix[0].length)
    }
    word = word.replace(/[+#]+$/, '')
    if (word === '--' || word === 'Z0') throw new PgnError('Boş hamle (null move) desteklenmiyor', word)
    out.push({ t: 'move', v: word, nag })
  }
  return out
}

function parseHeaders(text: string): { headers: Record<string, string>; movetext: string } {
  const headers: Record<string, string> = {}
  const lines = text.split('\n')
  let i = 0
  for (; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue
    const m = /^\[(\w+)\s+"((?:[^"\\]|\\.)*)"\s*\]$/.exec(line)
    if (!m) break
    headers[m[1]] = m[2].replace(/\\(["\\])/g, '$1')
  }
  return { headers, movetext: lines.slice(i).join('\n') }
}

/** Tek bir oyunun PGN'ini ayrıştırır. */
export function parsePgn(text: string): ParsedGame {
  const { headers, movetext } = parseHeaders(text.replace(/\r\n?/g, '\n').trim())
  const tree = createTree(headers.FEN && headers.SetUp !== '0' ? headers.FEN : undefined)
  let result = headers.Result && RESULTS.has(headers.Result) ? headers.Result : '*'
  let current = tree.root
  let last = tree.root
  const stack: { current: number; last: number }[] = []
  let moveNo = 0
  for (const tok of tokenize(movetext)) {
    switch (tok.t) {
      case 'move': {
        const n = addMove(tree, current, tok.v)
        if (!n) throw new PgnError(`Geçersiz hamle: ${tok.v} (${Math.floor(moveNo / 2) + 1}. hamle civarı)`, tok.v)
        if (tok.nag) n.nags = [...(n.nags ?? []), tok.nag]
        last = n.id
        current = n.id
        moveNo++
        break
      }
      case 'comment': {
        const n = tree.nodes[last]
        n.comment = n.comment ? `${n.comment} ${tok.v}` : tok.v
        break
      }
      case 'nag': {
        const n = tree.nodes[last]
        if (n.parent !== null) n.nags = [...(n.nags ?? []), tok.v]
        break
      }
      case 'open': {
        stack.push({ current, last })
        const parent = tree.nodes[current].parent
        if (parent === null) throw new PgnError('Varyasyon ilk hamleden önce açılamaz')
        current = parent
        last = parent
        break
      }
      case 'close': {
        const top = stack.pop()
        if (!top) throw new PgnError('Fazladan ")"')
        current = top.current
        last = top.last
        break
      }
      case 'result':
        if (stack.length === 0) result = tok.v
        break
    }
  }
  return { headers, tree, result }
}

/** Ana hattın UCI hamleleri ve başlangıç FEN'i. */
export function mainlineUci(game: ParsedGame): { startFen: string; moves: string[]; sans: string[] } {
  const line = mainline(game.tree)
  return { startFen: game.tree.nodes[game.tree.root].fen, moves: line.map((n) => n.uci), sans: line.map((n) => n.san) }
}

export interface ParsedMany {
  games: ParsedGame[]
  errors: { index: number; message: string }[]
}

/** Çok oyunlu metni ayrıştırır; bozuk oyunlar atlanır ve listelenir. */
export function parseMany(text: string): ParsedMany {
  const games: ParsedGame[] = []
  const errors: { index: number; message: string }[] = []
  splitPgn(text).forEach((g, index) => {
    try {
      games.push(parsePgn(g))
    } catch (e) {
      errors.push({ index, message: e instanceof Error ? e.message : String(e) })
    }
  })
  return { games, errors }
}
