import { parseBestMove, parseInfo, parseOption, type UciInfo, type UciOptionSpec } from './uci'

/** Motorla satır tabanlı konuşan taşıyıcı: tarayıcıda Web Worker, testlerde Node alt süreci. */
export interface EngineTransport {
  post(cmd: string): void
  onLine(cb: (line: string) => void): void
  terminate(): void
}

export interface SearchRequest {
  fen: string
  moves?: string[]
  depth?: number
  movetime?: number
  nodes?: number
  multipv?: number
  /** Her yeni `info` satırında çağrılır (satırlar MultiPV sırasıyla). */
  onInfo?: (lines: UciInfo[], latest: UciInfo) => void
}

export interface SearchResult {
  bestmove: string | null
  ponder?: string
  /** MultiPV sırasına göre en güncel satırlar (skorlar sıradaki tarafın bakış açısından). */
  lines: UciInfo[]
  depth: number
  /** Arama daha yeni bir istek ya da stop() tarafından kesildiyse true. */
  stopped: boolean
}

interface Running {
  stopped: boolean
}

/**
 * UCI protokolü sarmalayıcısı.
 * - Tüm komutlar sıraya alınır; aynı anda tek arama çalışır.
 * - "Son istek kazanır": yeni bir search() çalışan aramayı durdurur, sırada bekleyen eski aramalar atlanır.
 */
export class UciEngine {
  private listeners = new Set<(line: string) => void>()
  private specs = new Map<string, UciOptionSpec>()
  private values = new Map<string, string>()
  private queue: Promise<unknown>
  private running: Running | null = null
  private generation = 0
  private disposed = false
  readonly ready: Promise<void>
  name = 'Stockfish'

  constructor(private transport: EngineTransport) {
    transport.onLine((line) => {
      for (const fn of [...this.listeners]) fn(line)
    })
    this.ready = this.handshake()
    this.queue = this.ready
  }

  private async handshake(): Promise<void> {
    await this.request('uci', (line) => {
      const spec = parseOption(line)
      if (spec) this.specs.set(spec.name, spec)
      if (line.startsWith('id name ')) this.name = line.slice(8).trim()
      return line.trim() === 'uciok'
    })
    await this.isReady()
  }

  private request(cmd: string | null, done: (line: string) => boolean, timeoutMs = 30_000): Promise<string> {
    return new Promise((resolve, reject) => {
      const fn = (line: string): void => {
        if (!done(line)) return
        clearTimeout(timer)
        this.listeners.delete(fn)
        resolve(line)
      }
      const timer = setTimeout(() => {
        this.listeners.delete(fn)
        reject(new Error(`Motor yanıt vermedi: ${cmd ?? '(bekleme)'}`))
      }, timeoutMs)
      this.listeners.add(fn)
      if (cmd) this.transport.post(cmd)
    })
  }

  private isReady(): Promise<string> {
    return this.request('isready', (l) => l.trim() === 'readyok')
  }

  private enqueue<T>(job: () => Promise<T>): Promise<T> {
    const p = this.queue.then(job, job)
    this.queue = p.catch(() => undefined)
    return p
  }

  /** Motorun bildirdiği seçenek aralığı (ör. UCI_Elo min 1320). */
  optionRange(name: string): { min?: number; max?: number } | undefined {
    const s = this.specs.get(name)
    return s ? { min: s.min, max: s.max } : undefined
  }

  hasOption(name: string): boolean {
    return this.specs.has(name)
  }

  /** Yalnızca değişen seçenekleri gönderir; motorun tanımadığı seçenekler atlanır. */
  setOptions(opts: Record<string, string | number | boolean>): Promise<void> {
    return this.enqueue(async () => {
      let changed = false
      for (const [key, raw] of Object.entries(opts)) {
        if (!this.specs.has(key)) continue
        const value = String(raw)
        if (this.values.get(key) === value) continue
        this.transport.post(`setoption name ${key} value ${value}`)
        this.values.set(key, value)
        changed = true
      }
      if (changed) await this.isReady()
    })
  }

  newGame(): Promise<void> {
    this.stop()
    return this.enqueue(async () => {
      this.transport.post('ucinewgame')
      await this.isReady()
    })
  }

  search(req: SearchRequest): Promise<SearchResult> {
    const gen = ++this.generation
    this.stop()
    return this.enqueue(() => this.runSearch(req, gen))
  }

  /** Çalışan aramayı durdurur (sonuç `stopped: true` ile döner). */
  stop(): void {
    if (this.running && !this.running.stopped) {
      this.running.stopped = true
      this.transport.post('stop')
    }
  }

  /** Sırada bekleyen ve çalışan tüm aramaları geçersiz kılar. */
  cancelAll(): void {
    this.generation++
    this.stop()
  }

  private runSearch(req: SearchRequest, gen: number): Promise<SearchResult> {
    if (gen !== this.generation || this.disposed) {
      return Promise.resolve({ bestmove: null, lines: [], depth: 0, stopped: true })
    }
    return new Promise((resolve) => {
      const state: Running = { stopped: false }
      this.running = state
      const lines = new Map<number, UciInfo>()
      let depth = 0
      const sorted = (): UciInfo[] => [...lines.values()].sort((a, b) => a.multipv - b.multipv)

      const fn = (line: string): void => {
        const info = parseInfo(line)
        if (info) {
          if (!info.score || info.pv.length === 0 || info.bound) return
          if (info.multipv === 1) depth = Math.max(depth, info.depth)
          lines.set(info.multipv, info)
          req.onInfo?.(sorted(), info)
          return
        }
        const bm = parseBestMove(line)
        if (!bm) return
        this.listeners.delete(fn)
        if (this.running === state) this.running = null
        resolve({ bestmove: bm.bestmove, ponder: bm.ponder, lines: sorted(), depth, stopped: state.stopped })
      }
      this.listeners.add(fn)

      if (req.multipv !== undefined && this.specs.has('MultiPV')) {
        const v = String(Math.max(1, Math.round(req.multipv)))
        if (this.values.get('MultiPV') !== v) {
          this.transport.post(`setoption name MultiPV value ${v}`)
          this.values.set('MultiPV', v)
        }
      }
      const moves = req.moves && req.moves.length > 0 ? ` moves ${req.moves.join(' ')}` : ''
      this.transport.post(`position fen ${req.fen}${moves}`)
      const go = ['go']
      if (req.depth) go.push('depth', String(Math.round(req.depth)))
      if (req.movetime) go.push('movetime', String(Math.round(req.movetime)))
      if (req.nodes) go.push('nodes', String(Math.round(req.nodes)))
      if (go.length === 1) go.push('depth', '18')
      this.transport.post(go.join(' '))
    })
  }

  dispose(): void {
    this.disposed = true
    this.cancelAll()
    this.listeners.clear()
    this.transport.terminate()
  }
}
