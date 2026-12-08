import type { Repertoire, SrsCardInfo } from '@shared/api'
import type { MoveTree } from '@shared/moveTree'
import { packTree, repertoireToPgn, repLines, treeFromPgn, type RepLine } from '@shared/repertoire'
import { packById } from '@shared/data/repertoirePacks'
import { api } from '@/lib/api'

export const deckOf = (repId: number): string => `rep:${repId}`

export interface LoadedRep {
  rep: Repertoire
  tree: MoveTree
  lines: RepLine[]
  cards: Map<string, SrsCardInfo>
}

export async function loadRep(id: number): Promise<LoadedRep | null> {
  const rep = await api().repertoires.get(id)
  if (!rep) return null
  const { tree } = treeFromPgn(rep.pgn)
  const cards = new Map((await api().srs.cards(deckOf(id))).map((c) => [c.ref, c]))
  return { rep, tree, lines: repLines(tree), cards }
}

export async function saveTree(rep: Repertoire, tree: MoveTree): Promise<void> {
  await api().repertoires.update(rep.id, { pgn: repertoireToPgn(tree, rep.name, rep.color) })
}

/** Hazır paketi kullanıcının repertuvarlarına kopyalar; yeni repertuvarın kimliği. */
export async function addPack(packId: string): Promise<number | null> {
  const pack = packById(packId)
  if (!pack) return null
  const tree = packTree(pack)
  return api().repertoires.create({
    name: pack.name,
    color: pack.color,
    pgn: repertoireToPgn(tree, pack.name, pack.color),
    packId: pack.id
  })
}

/** Satırların tekrar durumu: yeni (kart yok), bugün (vadesi gelmiş), öğrenildi (21+ gün). */
export function lineStatus(lines: RepLine[], cards: Map<string, SrsCardInfo>, now: number): { fresh: number; due: number; learned: number } {
  let fresh = 0
  let due = 0
  let learned = 0
  for (const l of lines) {
    const c = cards.get(l.key)
    if (!c) fresh++
    else {
      if (c.dueAt <= now) due++
      if (c.intervalDays >= 21) learned++
    }
  }
  return { fresh, due, learned }
}
