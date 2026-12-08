export interface TimeControl {
  id: string
  /** null = süresiz */
  initialMs: number | null
  incrementMs: number
}

export const TIME_CONTROLS: readonly TimeControl[] = [
  { id: 'none', initialMs: null, incrementMs: 0 },
  { id: '1+0', initialMs: 60_000, incrementMs: 0 },
  { id: '3+0', initialMs: 180_000, incrementMs: 0 },
  { id: '3+2', initialMs: 180_000, incrementMs: 2_000 },
  { id: '5+0', initialMs: 300_000, incrementMs: 0 },
  { id: '10+0', initialMs: 600_000, incrementMs: 0 },
  { id: '15+10', initialMs: 900_000, incrementMs: 10_000 },
  { id: '30+0', initialMs: 1_800_000, incrementMs: 0 }
]

export function customTimeControl(minutes: number, incrementSec: number): TimeControl {
  const m = Math.max(0.25, Math.min(180, minutes))
  const s = Math.max(0, Math.min(180, Math.round(incrementSec)))
  return { id: `${m}+${s}`, initialMs: Math.round(m * 60_000), incrementMs: s * 1000 }
}

export function tcLabel(tc: TimeControl): string {
  if (tc.initialMs === null) return '∞'
  const min = tc.initialMs / 60_000
  const m = Number.isInteger(min) ? String(min) : min.toFixed(2).replace(/0+$/, '')
  return `${m}+${tc.incrementMs / 1000}`
}

/** PGN TimeControl etiketi: "600+0" ya da süresizse "-". */
export function pgnTimeControl(tc: TimeControl): string {
  if (tc.initialMs === null) return '-'
  return `${Math.round(tc.initialMs / 1000)}+${Math.round(tc.incrementMs / 1000)}`
}

export type TcCategory = 'untimed' | 'bullet' | 'blitz' | 'rapid' | 'classical'

/** Tahmini süre = başlangıç + 40 × artış (Lichess yaklaşımı). */
export function tcCategory(tc: TimeControl): TcCategory {
  if (tc.initialMs === null) return 'untimed'
  const est = tc.initialMs / 1000 + 40 * (tc.incrementMs / 1000)
  if (est < 180) return 'bullet'
  if (est < 480) return 'blitz'
  if (est < 1500) return 'rapid'
  return 'classical'
}
