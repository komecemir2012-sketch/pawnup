import Database from 'better-sqlite3'
import { existsSync } from 'node:fs'
import {
  clampRating,
  type PuzzleDbStatus,
  type PuzzleLadderRequest,
  type PuzzleNextRequest,
  type PuzzleRecord,
  type TagCount
} from '../shared/puzzles'

/**
 * Salt okunur bulmaca veritabanı (resources/data/puzzles.db).
 * Seçim stratejisi: hedef puan etrafında dar bir pencereden rastgele bulmaca;
 * bulunamazsa pencere genişletilir. Daha önce denenen bulmacalar dışlanır.
 */
export interface PuzzleSource {
  status(): PuzzleDbStatus
  get(id: string): PuzzleRecord | null
  next(req: PuzzleNextRequest, seen: string[]): PuzzleRecord | null
  ladder(req: PuzzleLadderRequest, seen: string[]): PuzzleRecord[]
  /** Kimliklerin tema listeleri (istatistik için) */
  themesOf(ids: string[]): Map<string, string[]>
  close(): void
}

const WINDOWS = [75, 150, 300, 600, 1200, 4000]

type Row = {
  id: string
  fen: string
  moves: string
  rating: number
  rd: number
  popularity: number
  plays: number
  themes: string
  openings: string
}

const COLS = 'p.id, p.fen, p.moves, p.rating, p.rd, p.popularity, p.plays, p.themes, p.openings'

function mapRow(r: Row): PuzzleRecord {
  return {
    id: r.id,
    fen: r.fen,
    moves: r.moves.split(' '),
    rating: r.rating,
    rd: r.rd,
    popularity: r.popularity,
    plays: r.plays,
    themes: r.themes ? r.themes.split(' ') : [],
    openings: r.openings ? r.openings.split(' ') : []
  }
}

/** Veritabanı yoksa boş bir kaynak döner; arayüz "veri yok" ekranı gösterir. */
export function openPuzzleSource(file: string): PuzzleSource {
  if (!existsSync(file)) return emptySource()
  const db = new Database(file, { readonly: true, fileMustExist: true })
  return createPuzzleSource(db)
}

export function createPuzzleSource(db: Database.Database): PuzzleSource {
  const infoRows = db.prepare('SELECT key, value FROM info').all() as { key: string; value: string }[]
  const info = new Map(infoRows.map((r) => [r.key, r.value]))
  const count = (db.prepare('SELECT COUNT(*) AS n FROM puzzles').get() as { n: number }).n
  const tagList = db.prepare('SELECT name, count FROM tags WHERE kind = ? AND count > 0 ORDER BY count DESC')
  const tagIdOf = db.prepare('SELECT id FROM tags WHERE kind = ? AND name = ?')

  const byId = db.prepare(`SELECT ${COLS} FROM puzzles p WHERE p.id = ?`)
  const byRating = db.prepare(`
    SELECT ${COLS} FROM puzzles p
    WHERE p.rating BETWEEN @lo AND @hi AND p.id NOT IN (SELECT value FROM json_each(@seen))
    ORDER BY random() LIMIT 1`)
  const byTag = db.prepare(`
    SELECT ${COLS} FROM puzzle_tags t JOIN puzzles p ON p.rid = t.rid
    WHERE t.tag_id = @tag AND t.rating BETWEEN @lo AND @hi AND p.id NOT IN (SELECT value FROM json_each(@seen))
    ORDER BY random() LIMIT 1`)
  const byTwoTags = db.prepare(`
    SELECT ${COLS} FROM puzzle_tags t JOIN puzzles p ON p.rid = t.rid
    WHERE t.tag_id = @tag AND t.rating BETWEEN @lo AND @hi
      AND EXISTS (SELECT 1 FROM puzzle_tags t2 WHERE t2.tag_id = @tag2 AND t2.rating = t.rating AND t2.rid = t.rid)
      AND p.id NOT IN (SELECT value FROM json_each(@seen))
    ORDER BY random() LIMIT 1`)
  const themesStmt = db.prepare(`SELECT id, themes FROM puzzles WHERE id IN (SELECT value FROM json_each(?))`)

  const tagId = (kind: 'theme' | 'opening', name: string | null | undefined): number | null | undefined => {
    if (!name) return undefined // filtre yok
    const r = tagIdOf.get(kind, name) as { id: number } | undefined
    return r ? r.id : null // bilinmeyen etiket → sonuç yok
  }

  const pick = (target: number, theme: number | undefined, opening: number | undefined, seen: string): PuzzleRecord | null => {
    for (const w of WINDOWS) {
      const lo = target - w
      const hi = target + w
      let row: Row | undefined
      if (theme !== undefined && opening !== undefined) row = byTwoTags.get({ tag: opening, tag2: theme, lo, hi, seen }) as Row | undefined
      else if (theme !== undefined || opening !== undefined) row = byTag.get({ tag: theme ?? opening, lo, hi, seen }) as Row | undefined
      else row = byRating.get({ lo, hi, seen }) as Row | undefined
      if (row) return mapRow(row)
    }
    return null
  }

  return {
    status(): PuzzleDbStatus {
      return {
        available: count > 0,
        count,
        source: info.get('source') ?? null,
        builtAt: info.get('built_at') ?? null,
        themes: tagList.all('theme') as TagCount[],
        openings: tagList.all('opening') as TagCount[]
      }
    },
    get(id) {
      const r = byId.get(id) as Row | undefined
      return r ? mapRow(r) : null
    },
    next(req, seen) {
      const theme = tagId('theme', req.theme)
      const opening = tagId('opening', req.opening)
      if (theme === null || opening === null) return null
      const exclude = JSON.stringify([...seen, ...(req.exclude ?? [])])
      return pick(clampRating(req.target), theme, opening, exclude)
    },
    ladder(req, seen) {
      const out: PuzzleRecord[] = []
      const used = [...seen, ...(req.exclude ?? [])]
      const n = Math.max(1, Math.min(200, Math.floor(req.count)))
      for (let i = 0; i < n; i++) {
        const p = pick(clampRating(req.start + i * req.step), undefined, undefined, JSON.stringify(used))
        if (!p) break
        out.push(p)
        used.push(p.id)
      }
      return out
    },
    themesOf(ids) {
      const map = new Map<string, string[]>()
      for (const r of themesStmt.all(JSON.stringify(ids)) as { id: string; themes: string }[]) {
        map.set(r.id, r.themes ? r.themes.split(' ') : [])
      }
      return map
    },
    close() {
      db.close()
    }
  }
}

function emptySource(): PuzzleSource {
  return {
    status: () => ({ available: false, count: 0, source: null, builtAt: null, themes: [], openings: [] }),
    get: () => null,
    next: () => null,
    ladder: () => [],
    themesOf: () => new Map(),
    close: () => {}
  }
}
