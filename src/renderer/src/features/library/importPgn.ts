import type { GameRecordInput, GameResult } from '@shared/api'
import { mainline, treeToPgn } from '@shared/moveTree'
import { detectOpening } from '@shared/openings'
import { parseMany } from '@shared/pgn'

const RESULTS: GameResult[] = ['1-0', '0-1', '1/2-1/2', '*']

export interface PreparedImport {
  inputs: GameRecordInput[]
  errors: { index: number; message: string }[]
}

/** PGN metnini (çok oyunlu olabilir) kütüphane kayıtlarına çevirir; bozuk oyunlar atlanır. */
export function prepareImport(text: string): PreparedImport {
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
      userColor: null,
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
