/**
 * Satranç saati (saf fonksiyonlar; zaman damgası dışarıdan verilir → test edilebilir).
 * Kural: ilk hamle saatsizdir — saat, ilk hamle yapıldığında RAKİBİN süresini başlatarak çalışır.
 * Fischer artışı: hamlesini tamamlayan tarafın süresine eklenir.
 */
export type Side = 'w' | 'b'

export interface ClockState {
  initialMs: number
  incrementMs: number
  remaining: Record<Side, number>
  running: Side | null
  /** çalışan tarafın sayacının başladığı an (performance.now()) */
  since: number | null
}

export const other = (s: Side): Side => (s === 'w' ? 'b' : 'w')

export function createClock(initialMs: number, incrementMs: number): ClockState {
  return { initialMs, incrementMs, remaining: { w: initialMs, b: initialMs }, running: null, since: null }
}

export function timeLeft(c: ClockState, side: Side, now: number): number {
  const base = c.remaining[side]
  if (c.running === side && c.since !== null) return Math.max(0, base - (now - c.since))
  return Math.max(0, base)
}

/** `mover` hamlesini tamamladı. */
export function onMoveMade(c: ClockState, mover: Side, now: number): ClockState {
  if (c.running === null) {
    // ilk hamle: süre düşmez, artış eklenmez; rakibin saati başlar
    return { ...c, running: other(mover), since: now }
  }
  if (c.running !== mover) return c
  const left = timeLeft(c, mover, now)
  return {
    ...c,
    remaining: { ...c.remaining, [mover]: left + c.incrementMs },
    running: other(mover),
    since: now
  }
}

export function stopClock(c: ClockState, now: number): ClockState {
  if (c.running === null) return c
  const side = c.running
  return { ...c, remaining: { ...c.remaining, [side]: timeLeft(c, side, now) }, running: null, since: null }
}

/** Süresi biten taraf (yoksa null). */
export function flaggedSide(c: ClockState, now: number): Side | null {
  if (c.running === null) return null
  return timeLeft(c, c.running, now) <= 0 ? c.running : null
}
