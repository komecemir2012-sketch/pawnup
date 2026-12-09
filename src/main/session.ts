import { mkdirSync } from 'node:fs'
import { type DB, openDatabase } from './db'
import { createBackupStore, type BackupStore } from './backupStore'
import { createExtraStore, type ExtraStore } from './extraStore'
import { createMyPuzzleService, type MyPuzzleService } from './myPuzzles'
import type { PuzzleSource } from './puzzleDb'
import { createPuzzleService, type PuzzleService } from './puzzleService'
import { createRepo, type Repo } from './repo'
import { createStatsStore, type StatsStore } from './statsStore'

/** Bir profilin açık veritabanı ve ona bağlı servisler. Profil değişince tümü yenisiyle değişir. */
export interface ProfileSession {
  id: string
  guest: boolean
  /** Profil klasörü (misafirde geçici klasör) — güvenlik kopyaları burada */
  dir: string
  db: DB
  repo: Repo
  puzzles: PuzzleService
  myPuzzles: MyPuzzleService
  extra: ExtraStore
  stats: StatsStore
  backup: BackupStore
}

/** `dbFile` ':memory:' ise misafir oturumu: uygulama kapanınca hiçbir iz kalmaz. */
export function openSession(id: string, dbFile: string, dir: string, puzzleSource: PuzzleSource, guest = false): ProfileSession {
  mkdirSync(dir, { recursive: true })
  const db = openDatabase(dbFile)
  const repo = createRepo(db)
  return {
    id,
    guest,
    dir,
    db,
    repo,
    puzzles: createPuzzleService(repo, puzzleSource),
    myPuzzles: createMyPuzzleService(repo),
    extra: createExtraStore(db),
    stats: createStatsStore(db, (ids) => puzzleSource.themesOf(ids)),
    backup: createBackupStore(db)
  }
}

export class NoProfileError extends Error {
  constructor() {
    super('Profil seçilmedi')
  }
}

/**
 * O anki oturumun bir servisine yönlenen vekil nesne. IPC uçları bir kez kaydedilir ve hep
 * vekili kullanır; profil değişince otomatik olarak yeni profilin servisine gider.
 */
export function live<T extends object>(get: () => T | null): T {
  return new Proxy({} as T, {
    get(_t, key) {
      const target = get()
      if (!target) throw new NoProfileError()
      const v = (target as Record<string | symbol, unknown>)[key]
      return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(target) : v
    }
  })
}
