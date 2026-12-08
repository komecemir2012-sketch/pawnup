// Main süreç ile renderer arasındaki IPC sözleşmesi. Preload bu arayüzü `window.hamle` olarak açar.
import type {
  DailyPuzzle,
  PuzzleAttemptInput,
  PuzzleAttemptResult,
  PuzzleDbStatus,
  PuzzleLadderRequest,
  PuzzleNextRequest,
  PuzzleRecord,
  PuzzleStats,
  ReviewCounts,
  RunMode,
  RunSaveResult
} from './puzzles'

export type RatingKind = 'game' | 'puzzle'

export interface RatingValue {
  rating: number
  rd: number
  vol: number
}

export interface RatingState extends RatingValue {
  count: number
  updatedAt: number
}

export interface RatingHistoryEntry {
  id: number
  kind: RatingKind
  rating: number
  rd: number
  delta: number
  refId: number | null
  createdAt: number
}

/** Yeni oyuncunun başlangıç puanları (Glicko-2; yüksek RD ilk oyunlarda hızlı yerleşmeyi sağlar). */
export const DEFAULT_RATINGS: Record<RatingKind, RatingValue> = {
  game: { rating: 800, rd: 350, vol: 0.06 },
  puzzle: { rating: 1000, rd: 350, vol: 0.06 }
}

export type GameMode = 'bot' | 'friend'
export type GameResult = '1-0' | '0-1' | '1/2-1/2' | '*'

export interface GameRecordInput {
  mode: GameMode
  rated: boolean
  white: string
  black: string
  userColor: 'w' | 'b' | null
  botId: string | null
  botElo: number | null
  timeControl: string
  startFen: string | null
  result: GameResult
  termination: string
  plies: number
  pgn: string
  eco?: string | null
  opening?: string | null
  tags?: string[]
}

export interface GameRecord extends GameRecordInput {
  id: number
  createdAt: number
}

export interface AppInfo {
  version: string
  isPackaged: boolean
  userDataPath: string
  platform: string
  electron: string
  blockedRequests: string[]
  /** HAMLE_FORCE_OFFLINE=1 ile ağ emülasyonu kapalıya alındı mı (testler için) */
  forcedOffline: boolean
}

export interface SaveTextOptions {
  defaultName: string
  content: string
  filters?: { name: string; extensions: string[] }[]
}

export interface HamleApi {
  settings: {
    getAll(): Promise<Record<string, unknown>>
    set(key: string, value: unknown): Promise<void>
  }
  ratings: {
    get(kind: RatingKind): Promise<RatingState>
    save(kind: RatingKind, next: RatingValue, delta: number, refId: number | null): Promise<RatingState>
    history(kind: RatingKind, limit?: number): Promise<RatingHistoryEntry[]>
  }
  games: {
    save(input: GameRecordInput): Promise<number>
    list(opts?: { limit?: number; offset?: number }): Promise<GameRecord[]>
    get(id: number): Promise<GameRecord | null>
    remove(id: number): Promise<void>
  }
  files: {
    /** Kaydet penceresini açar; seçilen yolu ya da iptal edilirse null döner. */
    saveText(opts: SaveTextOptions): Promise<string | null>
    /** Metni sistem panosuna kopyalar. */
    copyText(text: string): Promise<void>
  }
  puzzles: {
    status(): Promise<PuzzleDbStatus>
    get(id: string): Promise<PuzzleRecord | null>
    next(req: PuzzleNextRequest): Promise<PuzzleRecord | null>
    ladder(req: PuzzleLadderRequest): Promise<PuzzleRecord[]>
    attempt(input: PuzzleAttemptInput): Promise<PuzzleAttemptResult>
    reviewNext(exclude: string[]): Promise<PuzzleRecord | null>
    reviewCounts(): Promise<ReviewCounts & { nextDueAt: number | null }>
    daily(): Promise<DailyPuzzle | null>
    saveRun(mode: RunMode, score: number, mistakes: number, durationMs: number): Promise<RunSaveResult>
    stats(): Promise<PuzzleStats>
  }
  app: {
    info(): Promise<AppInfo>
  }
}
