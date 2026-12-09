import { UciEngine, type EngineTransport } from './UciEngine'

/**
 * Uygulamaya gömülü motor (renderer/public/engine). Sayfaya göre çözülür: masaüstünde app://hamle/engine,
 * web sürümünde alt klasörde de çalışır (ör. pawnup.net/play/engine).
 */
export const ENGINE_URL = new URL('engine/stockfish-19-lite-single.js', document.baseURI).href

export function createWorkerTransport(url: string = ENGINE_URL): EngineTransport {
  const worker = new Worker(url)
  let handler: (line: string) => void = () => undefined
  worker.onmessage = (e: MessageEvent) => {
    const text = typeof e.data === 'string' ? e.data : String(e.data)
    for (const line of text.split('\n')) if (line) handler(line)
  }
  worker.onerror = (e) => console.error('[motor] Worker hatası:', e.message)
  return {
    post: (cmd) => worker.postMessage(cmd),
    onLine: (cb) => {
      handler = cb
    },
    terminate: () => worker.terminate()
  }
}

let playEngine: UciEngine | null = null
let analysisEngine: UciEngine | null = null
let reviewEngine: UciEngine | null = null

/** Bot hamleleri için motor (güç ayarları her oyunda yeniden yapılır). */
export function getPlayEngine(): UciEngine {
  if (!playEngine) {
    playEngine = new UciEngine(createWorkerTransport())
    void playEngine.setOptions({ Hash: 32 })
  }
  return playEngine
}

/** Değerlendirme çubuğu, ipucu ve beraberlik kararı için tam güçte motor. */
export function getAnalysisEngine(): UciEngine {
  if (!analysisEngine) {
    analysisEngine = new UciEngine(createWorkerTransport())
    void analysisEngine.setOptions({ Hash: 64, UCI_LimitStrength: false, 'Skill Level': 20 })
  }
  return analysisEngine
}

/** Game Review için ayrı motor: arka planda tüm oyunu analiz ederken diğer ekranları meşgul etmez. */
export function getReviewEngine(): UciEngine {
  if (!reviewEngine) {
    reviewEngine = new UciEngine(createWorkerTransport())
    void reviewEngine.setOptions({ Hash: 64, UCI_LimitStrength: false, 'Skill Level': 20 })
  }
  return reviewEngine
}

export function disposeEngines(): void {
  playEngine?.dispose()
  analysisEngine?.dispose()
  reviewEngine?.dispose()
  playEngine = null
  analysisEngine = null
  reviewEngine = null
}
