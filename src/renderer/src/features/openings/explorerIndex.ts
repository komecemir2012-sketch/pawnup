import { Chess } from 'chess.js'
import { openingAt, openingEntries, openingName, type OpeningEntry } from '@shared/openings'

export interface ExplorerChild {
  uci: string
  san: string
  /** Bu hamleden geçen adlandırılmış açılış satırı sayısı */
  count: number
  fen: string
  entry: OpeningEntry | null
}

let index: Map<string, Map<string, number>> | null = null

function build(): Map<string, Map<string, number>> {
  if (index) return index
  index = new Map()
  for (const e of openingEntries()) {
    let key = ''
    for (const m of e.uci) {
      let kids = index.get(key)
      if (!kids) index.set(key, (kids = new Map()))
      kids.set(m, (kids.get(m) ?? 0) + 1)
      key = key ? `${key} ${m}` : m
    }
  }
  return index
}

export function replay(path: string[]): Chess {
  const chess = new Chess()
  for (const u of path) chess.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
  return chess
}

/** Verilen hamle dizisinden sonra açılış kitabında bulunan devamlar (en yaygın önce). */
export function explorerChildren(path: string[]): ExplorerChild[] {
  const kids = build().get(path.join(' '))
  if (!kids) return []
  const chess = replay(path)
  const out: ExplorerChild[] = []
  for (const [uci, count] of kids) {
    const m = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    out.push({ uci, san: m.san, count, fen: chess.fen(), entry: openingAt(chess.fen()) })
    chess.undo()
  }
  return out.sort((a, b) => b.count - a.count || a.san.localeCompare(b.san))
}

/** Yol boyunca ulaşılan en derin adlandırılmış açılış. */
export function openingOfPath(path: string[]): OpeningEntry | null {
  const chess = new Chess()
  let found: OpeningEntry | null = null
  for (const u of path) {
    try {
      chess.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
    } catch {
      break
    }
    found = openingAt(chess.fen()) ?? found
  }
  return found
}

const norm = (s: string): string =>
  s
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ı/g, 'i')

/** ECO koduna ya da ada (İngilizce/Türkçe) göre arama; kısa satırlar önce. */
export function searchOpenings(query: string, lang: string, limit = 60): OpeningEntry[] {
  const q = norm(query.trim())
  if (q.length < 2) return []
  const eco = /^[a-e]\d{0,2}$/.test(q)
  const hits = openingEntries().filter((e) =>
    eco ? e.eco.toLowerCase().startsWith(q) : norm(e.name).includes(q) || norm(openingName(e.name, lang)).includes(q)
  )
  return hits.sort((a, b) => a.uci.length - b.uci.length || a.eco.localeCompare(b.eco)).slice(0, limit)
}

/** SAN listesini "1. e4 e5 2. Nf3" biçiminde yazar. */
export function numbered(sans: string[], startPly = 0): string {
  const out: string[] = []
  sans.forEach((s, i) => {
    const ply = startPly + i
    if (ply % 2 === 0) out.push(`${ply / 2 + 1}.`)
    else if (i === 0) out.push(`${(ply - 1) / 2 + 1}…`)
    out.push(s)
  })
  return out.join(' ')
}
