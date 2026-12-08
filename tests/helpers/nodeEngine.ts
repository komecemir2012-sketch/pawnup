import { spawn } from 'node:child_process'
import { resolve } from 'node:path'
import type { EngineTransport } from '../../src/renderer/src/engine/UciEngine'

/** Testlerde uygulamaya gömülen motor dosyasını Node alt süreci olarak çalıştırır (stdin/stdout UCI). */
export function createNodeTransport(): EngineTransport {
  const file = resolve('src/renderer/public/engine/stockfish-19-lite-single.js')
  const child = spawn(process.execPath, [file], { stdio: ['pipe', 'pipe', 'ignore'] })
  let handler: (line: string) => void = () => undefined
  let buf = ''
  child.stdout.setEncoding('utf8')
  child.stdout.on('data', (chunk: string) => {
    buf += chunk
    let i: number
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).replace(/\r$/, '')
      buf = buf.slice(i + 1)
      if (line) handler(line)
    }
  })
  return {
    post: (cmd) => {
      child.stdin.write(cmd + '\n')
    },
    onLine: (cb) => {
      handler = cb
    },
    terminate: () => {
      child.kill()
    }
  }
}

/** Tekrarlanabilir testler için tohumlu rastgele sayı üreticisi (mulberry32). */
export function seededRng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
