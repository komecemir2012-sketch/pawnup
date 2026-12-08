/**
 * Aşama 4-6 kalıcı verileri: repertuvarlar, genel aralıklı tekrar desteleri, anahtar-değer deposu,
 * etkinlik günlüğü. Electron'dan bağımsızdır (testte bellek içi SQLite ile çalışır).
 */
import type Database from 'better-sqlite3'
import type { ActivityEntry, Repertoire, RepertoireInput, SrsCardInfo } from '../shared/api'
import { LEARNED_DAYS, newCard, review, type Quality, type SrsState } from '../shared/srs'

type DB = Database.Database

interface RepRow {
  id: number
  name: string
  color: string
  pgn: string
  pack_id: string | null
  created_at: number
  updated_at: number
}
interface CardRow {
  ref: string
  ease: number
  interval_days: number
  reps: number
  lapses: number
  due_at: number
  last_at: number | null
}

const mapRep = (r: RepRow): Repertoire => ({
  id: r.id,
  name: r.name,
  color: r.color === 'b' ? 'b' : 'w',
  pgn: r.pgn,
  packId: r.pack_id,
  createdAt: r.created_at,
  updatedAt: r.updated_at
})
const mapCard = (r: CardRow): SrsCardInfo => ({
  ref: r.ref,
  ease: r.ease,
  intervalDays: r.interval_days,
  reps: r.reps,
  lapses: r.lapses,
  dueAt: r.due_at,
  lastAt: r.last_at
})

/** Renderer'ın kullanabileceği deste adları: "tür:kimlik" (bulmaca desteleri bu yoldan değiştirilemez). */
export const isOpenDeck = (deck: unknown): deck is string => typeof deck === 'string' && /^(rep|lesson|endgame|tool):[\w.-]{1,60}$/.test(deck)

export function createExtraStore(db: DB, clock: () => number = Date.now) {
  const st = {
    repList: db.prepare('SELECT * FROM repertoires ORDER BY updated_at DESC'),
    repGet: db.prepare('SELECT * FROM repertoires WHERE id = ?'),
    repInsert: db.prepare('INSERT INTO repertoires(name, color, pgn, pack_id, created_at, updated_at) VALUES(?, ?, ?, ?, ?, ?)'),
    repUpdate: db.prepare('UPDATE repertoires SET name = ?, pgn = ?, updated_at = ? WHERE id = ?'),
    repDelete: db.prepare('DELETE FROM repertoires WHERE id = ?'),
    cards: db.prepare('SELECT ref, ease, interval_days, reps, lapses, due_at, last_at FROM srs_cards WHERE deck = ? ORDER BY due_at'),
    card: db.prepare('SELECT ref, ease, interval_days, reps, lapses, due_at, last_at FROM srs_cards WHERE deck = ? AND ref = ?'),
    cardUpsert: db.prepare(`
      INSERT INTO srs_cards(deck, ref, payload, ease, interval_days, reps, lapses, due_at, last_at, created_at)
      VALUES(@deck, @ref, '{}', @ease, @interval, @reps, @lapses, @due, @last, @now)
      ON CONFLICT(deck, ref) DO UPDATE SET ease = excluded.ease, interval_days = excluded.interval_days,
        reps = excluded.reps, lapses = excluded.lapses, due_at = excluded.due_at, last_at = excluded.last_at`),
    cardDelete: db.prepare('DELETE FROM srs_cards WHERE deck = ? AND ref = ?'),
    deckDelete: db.prepare('DELETE FROM srs_cards WHERE deck = ?'),
    counts: db.prepare(`
      SELECT SUM(due_at <= @now) AS due, COUNT(*) AS total, SUM(interval_days >= @learned) AS learned
      FROM srs_cards WHERE deck = @deck`),
    kvGet: db.prepare('SELECT value FROM kv WHERE key = ?'),
    kvSet: db.prepare(
      'INSERT INTO kv(key, value, updated_at) VALUES(?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at'
    ),
    kvAll: db.prepare("SELECT key, value FROM kv WHERE key LIKE ? ESCAPE '\\'"),
    actAdd: db.prepare('INSERT INTO activity(kind, ref, value, created_at) VALUES(?, ?, ?, ?)'),
    actSince: db.prepare('SELECT id, kind, ref, value, created_at FROM activity WHERE created_at >= ? ORDER BY created_at LIMIT 20000')
  }

  return {
    repList: (): Repertoire[] => (st.repList.all() as RepRow[]).map(mapRep),
    repGet(id: number): Repertoire | null {
      const r = st.repGet.get(id) as RepRow | undefined
      return r ? mapRep(r) : null
    },
    repCreate(input: RepertoireInput): number {
      const now = clock()
      return Number(st.repInsert.run(input.name, input.color, input.pgn, input.packId ?? null, now, now).lastInsertRowid)
    },
    repUpdate(id: number, patch: { name?: string; pgn?: string }): void {
      const cur = st.repGet.get(id) as RepRow | undefined
      if (!cur) return
      st.repUpdate.run(patch.name ?? cur.name, patch.pgn ?? cur.pgn, clock(), id)
    },
    repDelete(id: number): void {
      db.transaction(() => {
        st.repDelete.run(id)
        st.deckDelete.run(`rep:${id}`)
      })()
    },

    srsCards: (deck: string): SrsCardInfo[] => (st.cards.all(deck) as CardRow[]).map(mapCard),
    /** Kartı değerlendirir; kart yoksa oluşturur. */
    srsReview(deck: string, ref: string, quality: Quality): SrsCardInfo {
      const now = clock()
      const row = st.card.get(deck, ref) as CardRow | undefined
      const cur: SrsState = row
        ? { ease: row.ease, intervalDays: row.interval_days, reps: row.reps, lapses: row.lapses, dueAt: row.due_at, lastAt: row.last_at }
        : newCard(now)
      const next = review(cur, quality, now)
      st.cardUpsert.run({
        deck,
        ref,
        ease: next.ease,
        interval: next.intervalDays,
        reps: next.reps,
        lapses: next.lapses,
        due: next.dueAt,
        last: next.lastAt,
        now
      })
      return { ref, ...next }
    },
    srsCounts(deck: string): { due: number; total: number; learned: number } {
      const r = st.counts.get({ deck, now: clock(), learned: LEARNED_DAYS }) as { due: number | null; total: number; learned: number | null }
      return { due: r.due ?? 0, total: r.total, learned: r.learned ?? 0 }
    },
    srsRemove(deck: string, ref: string): void {
      st.cardDelete.run(deck, ref)
    },

    kvGet(key: string): unknown {
      const r = st.kvGet.get(key) as { value: string } | undefined
      if (!r) return null
      try {
        return JSON.parse(r.value)
      } catch {
        return null
      }
    },
    kvSet(key: string, value: unknown): void {
      st.kvSet.run(key, JSON.stringify(value ?? null), clock())
    },
    kvAll(prefix: string): Record<string, unknown> {
      const like = prefix.replace(/[\\%_]/g, (c) => `\\${c}`) + '%'
      const out: Record<string, unknown> = {}
      for (const r of st.kvAll.all(like) as { key: string; value: string }[]) {
        try {
          out[r.key] = JSON.parse(r.value)
        } catch {
          // bozuk kayıt atlanır
        }
      }
      return out
    },

    activityAdd(kind: string, ref = '', value = 1): void {
      st.actAdd.run(kind, ref, value, clock())
    },
    activitySince(ts: number): ActivityEntry[] {
      return (st.actSince.all(ts) as { id: number; kind: string; ref: string; value: number; created_at: number }[]).map((r) => ({
        id: r.id,
        kind: r.kind,
        ref: r.ref,
        value: r.value,
        createdAt: r.created_at
      }))
    }
  }
}

export type ExtraStore = ReturnType<typeof createExtraStore>
