import type { EngineScore } from '@shared/evaluation'

/** `info ...` satırının ayrıştırılmış hali. Skor her zaman SIRADAKİ TARAFIN bakış açısındandır. */
export interface UciInfo {
  depth: number
  seldepth?: number
  multipv: number
  score?: EngineScore
  bound?: 'lower' | 'upper'
  nodes?: number
  nps?: number
  time?: number
  pv: string[]
}

export interface UciOptionSpec {
  name: string
  type: string
  default?: string
  min?: number
  max?: number
}

export function parseInfo(line: string): UciInfo | null {
  if (!line.startsWith('info ')) return null
  const t = line.trim().split(/\s+/)
  const info: UciInfo = { depth: 0, multipv: 1, pv: [] }
  let hasDepth = false
  for (let i = 1; i < t.length; i++) {
    switch (t[i]) {
      case 'depth':
        info.depth = Number(t[++i])
        hasDepth = true
        break
      case 'seldepth':
        info.seldepth = Number(t[++i])
        break
      case 'multipv':
        info.multipv = Number(t[++i])
        break
      case 'nodes':
        info.nodes = Number(t[++i])
        break
      case 'nps':
        info.nps = Number(t[++i])
        break
      case 'time':
        info.time = Number(t[++i])
        break
      case 'score': {
        const kind = t[++i]
        const value = Number(t[++i])
        if (kind === 'cp' || kind === 'mate') info.score = { type: kind, value }
        if (t[i + 1] === 'lowerbound' || t[i + 1] === 'upperbound') {
          info.bound = t[++i] === 'lowerbound' ? 'lower' : 'upper'
        }
        break
      }
      case 'pv':
        info.pv = t.slice(i + 1)
        i = t.length
        break
      case 'string':
        return null // "info string ..." bilgi mesajı
      default:
        break
    }
  }
  return hasDepth ? info : null
}

export function parseBestMove(line: string): { bestmove: string | null; ponder?: string } | null {
  if (!line.startsWith('bestmove')) return null
  const t = line.trim().split(/\s+/)
  const best = t[1]
  const out: { bestmove: string | null; ponder?: string } = {
    bestmove: !best || best === '(none)' || best === '0000' ? null : best
  }
  const pi = t.indexOf('ponder')
  if (pi > 0 && t[pi + 1]) out.ponder = t[pi + 1]
  return out
}

/** "option name Skill Level type spin default 20 min 0 max 20" */
export function parseOption(line: string): UciOptionSpec | null {
  const m = /^option name (.+?) type (\w+)(.*)$/.exec(line.trim())
  if (!m) return null
  const spec: UciOptionSpec = { name: m[1], type: m[2] }
  const rest = m[3]
  const def = /\bdefault (\S*)/.exec(rest)
  if (def) spec.default = def[1]
  const min = /\bmin (-?\d+)/.exec(rest)
  if (min) spec.min = Number(min[1])
  const max = /\bmax (-?\d+)/.exec(rest)
  if (max) spec.max = Number(max[1])
  return spec
}
