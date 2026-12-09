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
import type { AccountApi } from './account'
import type { CloudApi } from './cloud'
import type { StatsRaw } from './insights'
import type { GameReview } from './review'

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

/** bot/friend: uygulamada oynanan; import: PGN'den içe aktarılan; analysis: analiz tahtasından kaydedilen */
export type GameMode = 'bot' | 'friend' | 'import' | 'analysis'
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
  event?: string | null
  site?: string | null
  /** PGN tarihi ("2024.05.01") */
  date?: string | null
}

export interface GameRecord extends GameRecordInput {
  id: number
  createdAt: number
  /** İncelendiyse iki tarafın doğruluğu */
  accuracy: { w: number; b: number } | null
}

export interface GameDetail extends GameRecord {
  review: GameReview | null
}

export interface GameQuery {
  search?: string
  mode?: GameMode | null
  result?: GameResult | null
  tag?: string | null
  reviewed?: boolean | null
  limit?: number
  offset?: number
}

export interface GamePage {
  items: GameRecord[]
  total: number
  /** Kütüphanedeki tüm etiketler (filtre için) */
  tags: string[]
}

export interface ImportResult {
  added: number
  duplicates: number
  ids: number[]
}

/** Oyunlardaki hatalardan üretilen bulmaca (Lichess biçimi: ilk hamle rakibin). */
export interface MyPuzzleInput {
  ply: number
  color: 'w' | 'b'
  fen: string
  moves: string[]
  alts: string[]
  cls: string
}

export interface MyPuzzle extends PuzzleRecord {
  dbId: number
  gameId: number
  ply: number
  color: 'w' | 'b'
  cls: string
  white: string
  black: string
}

export interface MyPuzzleCounts {
  total: number
  due: number
  learned: number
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
  /** Microsoft Store (MSIX) paketinden mi çalışıyor */
  store: boolean
  /** Otomatik güncelleme açık mı (Store sürümünde ve geliştirmede kapalı) */
  updates: boolean
}

/** Otomatik güncellemenin renderer'a görünen durumu (bkz. src/main/updaterCore.ts) */
export type UpdateStatus =
  | { phase: 'idle' }
  | { phase: 'available'; version: string }
  | { phase: 'downloading'; version: string; percent: number }
  | { phase: 'ready'; version: string }
  | { phase: 'error'; version: string }

/** Yedekteki (ya da veritabanındaki) kayıt sayıları */
export interface BackupCounts {
  games: number
  puzzleAttempts: number
  cards: number
  repertoires: number
  myPuzzles: number
  progress: number
  settings: number
}

export type BackupResult =
  | { ok: true; path: string; counts: BackupCounts }
  | { ok: false; reason: 'canceled' | 'format' | 'newer' | 'corrupt' | 'io' }

export interface SaveTextOptions {
  defaultName: string
  content: string
  filters?: { name: string; extensions: string[] }[]
}

export interface Repertoire {
  id: number
  name: string
  color: 'w' | 'b'
  pgn: string
  /** Hazır paketten kopyalandıysa paket kimliği */
  packId: string | null
  createdAt: number
  updatedAt: number
}

export interface RepertoireInput {
  name: string
  color: 'w' | 'b'
  pgn: string
  packId?: string | null
}

export interface SrsCardInfo {
  ref: string
  ease: number
  intervalDays: number
  reps: number
  lapses: number
  dueAt: number
  lastAt: number | null
}

export interface ActivityEntry {
  id: number
  kind: string
  ref: string
  value: number
  createdAt: number
}

export interface HamleApi {
  repertoires: {
    list(): Promise<Repertoire[]>
    get(id: number): Promise<Repertoire | null>
    create(input: RepertoireInput): Promise<number>
    update(id: number, patch: { name?: string; pgn?: string }): Promise<void>
    remove(id: number): Promise<void>
  }
  /** Genel aralıklı tekrar desteleri (deste adı "tür:kimlik" biçiminde, ör. "rep:3") */
  srs: {
    cards(deck: string): Promise<SrsCardInfo[]>
    review(deck: string, ref: string, quality: number): Promise<SrsCardInfo>
    counts(deck: string): Promise<{ due: number; total: number; learned: number }>
    remove(deck: string, ref: string): Promise<void>
  }
  /** Genel JSON deposu (ders ilerlemesi, rozetler, hedefler …) */
  store: {
    get<T = unknown>(key: string): Promise<T | null>
    set(key: string, value: unknown): Promise<void>
    all(prefix: string): Promise<Record<string, unknown>>
  }
  activity: {
    add(kind: string, ref?: string, value?: number): Promise<void>
    since(ts: number): Promise<ActivityEntry[]>
  }
  /** İstatistik ekranı için ham özet */
  stats: {
    raw(): Promise<StatsRaw>
  }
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
    query(q: GameQuery): Promise<GamePage>
    get(id: number): Promise<GameDetail | null>
    remove(id: number): Promise<void>
    setReview(id: number, review: GameReview): Promise<void>
    setTags(id: number, tags: string[]): Promise<void>
    importMany(inputs: GameRecordInput[]): Promise<ImportResult>
  }
  myPuzzles: {
    add(gameId: number, items: MyPuzzleInput[]): Promise<number>
    next(exclude: number[]): Promise<MyPuzzle | null>
    attempt(id: number, success: boolean, timeMs: number, hints: number): Promise<{ dueAt: number; intervalDays: number }>
    counts(): Promise<MyPuzzleCounts>
  }
  files: {
    /** Kaydet penceresini açar; seçilen yolu ya da iptal edilirse null döner. */
    saveText(opts: SaveTextOptions): Promise<string | null>
    /** Metni sistem panosuna kopyalar. */
    copyText(text: string): Promise<void>
    /** Aç penceresi; seçilen metin dosyasının adı ve içeriği ya da iptalde null. */
    openText(filters?: { name: string; extensions: string[] }[]): Promise<{ name: string; content: string } | null>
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
  backup: {
    counts(): Promise<BackupCounts>
    /** Kaydet penceresi açar ve tüm kullanıcı verisini tek JSON dosyasına yazar. */
    export(): Promise<BackupResult>
    /** Dosya seçtirir, doğrular ve tüm kullanıcı verisini yedektekilerle değiştirir. */
    import(): Promise<BackupResult>
    /** Tüm kullanıcı verisini siler; önce otomatik güvenlik kopyası alınır. */
    reset(): Promise<{ safetyCopy: string | null }>
  }
  /** Otomatik güncelleme: yalnızca paketlenmiş uygulamada ve internet varken çalışır */
  update: {
    status(): Promise<UpdateStatus>
    /** Kullanıcı onayı: indirmeyi başlat */
    download(): Promise<void>
    /** İndirilen güncellemeyi kur ve yeniden başlat */
    install(): Promise<void>
    /** "Sonra": bu sürümü bu oturumda bir daha sorma */
    dismiss(): Promise<void>
    /** Durum değişince çağrılır; dönen fonksiyon aboneliği kaldırır */
    onStatus(fn: (status: UpdateStatus) => void): () => void
  }
  app: {
    info(): Promise<AppInfo>
  }
  /** Yerel profiller (bkz. src/shared/account.ts, docs/DATA-LAYER.md) */
  account: AccountApi
  /** Çevrimiçi hesap (Supabase; bkz. src/shared/cloud.ts, docs/ONLINE.md) */
  cloud: CloudApi
}
