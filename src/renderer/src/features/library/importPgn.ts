import type { GameRecordInput, GameResult } from '@shared/api'
import { mainline, treeToPgn } from '@shared/moveTree'
import { detectOpening } from '@shared/openings'
import { parseMany } from '@shared/pgn'

const RESULTS: GameResult[] = ['1-0', '0-1', '1/2-1/2', '*']

export interface PreparedImport {
  inputs: GameRecordInput[]
  errors: { index: number; message: string }[]
}

/** Adları karşılaştırmak için sadeleştirir (büyük/küçük harf, Türkçe harfler, boşluk, noktalama). */
export function normName(s: string): string {
  return s
    .toLocaleLowerCase('tr')
    .replace(/[çğıöşüâî]/g, (c) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i' })[c] ?? c)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/** PGN'deki oyuncu adı kullanıcının adıyla eşleşiyor mu ("Kömeç, Emir" ↔ "emir kömeç" de eşleşir). */
export function nameMatches(pgnName: string, myName: string): boolean {
  const a = normName(pgnName)
  const b = normName(myName)
  if (!a || !b) return false
  if (a === b) return true
  const wa = a.split(' ').sort().join(' ')
  const wb = b.split(' ').sort().join(' ')
  return wa === wb
}

/**
 * PGN metnini (çok oyunlu olabilir) kütüphane kayıtlarına çevirir; bozuk oyunlar atlanır.
 * `myName` verilirse, adı eşleşen taraf kullanıcının rengi olur (inceleme ve zayıf yön raporu için).
 */
export function prepareImport(text: string, myName = ''): PreparedImport {
  const { games, errors } = parseMany(text)
  const inputs: GameRecordInput[] = []
  for (const g of games) {
    const line = mainline(g.tree)
    if (line.length === 0) {
      errors.push({ index: inputs.length + errors.length, message: 'Hamle yok' })
      continue
    }
    const h = g.headers
    const result = (RESULTS.includes(h.Result as GameResult) ? h.Result : g.result) as GameResult
    const rootFen = g.tree.nodes[g.tree.root].fen
    const startFen = h.FEN && h.SetUp !== '0' ? rootFen : null
    const detected = detectOpening(startFen, line.map((n) => n.uci))
    const clean = (v: string | undefined): string | null => (v && v !== '?' && v !== '????.??.??' ? v : null)
    inputs.push({
      mode: 'import',
      rated: false,
      white: clean(h.White) ?? '?',
      black: clean(h.Black) ?? '?',
      userColor: myName && nameMatches(h.White ?? '', myName) ? 'w' : myName && nameMatches(h.Black ?? '', myName) ? 'b' : null,
      botId: null,
      botElo: null,
      timeControl: clean(h.TimeControl) ?? '-',
      startFen,
      result,
      termination: 'import',
      plies: line.length,
      pgn: treeToPgn(g.tree, h, result),
      eco: detected?.eco ?? clean(h.ECO),
      opening: detected?.name ?? clean(h.Opening),
      tags: [],
      event: clean(h.Event),
      site: clean(h.Site),
      date: clean(h.Date)
    })
  }
  return { inputs, errors }
}
