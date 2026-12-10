import { useEffect, useLayoutEffect, useState } from 'react'
import { Chess } from 'chess.js'
import { MATE_CP, toWhitePov, type EngineScore } from '@shared/evaluation'
import { getAnalysisEngine } from '@/engine/engines'

export const PLAYER_BAR_H = 56

/** Kolonun boyutuna göre en büyük kare tahta boyutu (8'in katı). */
export function useBoardSize(
  extraWidth: number,
  extraHeight: number = 2 * PLAYER_BAR_H + 24
): [(el: HTMLDivElement | null) => void, number] {
  // Geri çağırmalı ref: sütun ilk çizimden sonra gelse de (ör. "yükleniyor" ekranından sonra) ölçülür.
  // Eskiden ilk çizimde öğe yoksa boyut hiç hesaplanmıyor, tahta 480 px kalıyordu (telefonda ekrandan taşıyordu).
  const [el, setEl] = useState<HTMLDivElement | null>(null)
  const [size, setSize] = useState(480)
  useLayoutEffect(() => {
    if (!el) return
    const compute = (): void => {
      const r = el.getBoundingClientRect()
      const avail = Math.min(r.width - extraWidth - 16, r.height - extraHeight)
      setSize(Math.max(240, Math.floor(avail / 8) * 8))
    }
    compute()
    const ro = new ResizeObserver(compute)
    ro.observe(el)
    return () => ro.disconnect()
  }, [el, extraWidth, extraHeight])
  return [setEl, size]
}

/** Belirli aralıklarla yeniden çizim için zaman damgası (saatler). */
export function useNow(intervalMs: number | null): number {
  const [now, setNow] = useState(() => performance.now())
  useEffect(() => {
    if (intervalMs === null) return
    const id = setInterval(() => setNow(performance.now()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs])
  return intervalMs === null ? performance.now() : now
}

/** Gösterilen pozisyonun canlı motor değerlendirmesi (beyaz bakış açısı). */
export function useLiveEval(fen: string, enabled: boolean): EngineScore | null {
  const [score, setScore] = useState<EngineScore | null>(null)
  useEffect(() => {
    if (!enabled) {
      setScore(null)
      return
    }
    const chess = new Chess(fen)
    const stm = chess.turn()
    if (chess.isCheckmate()) {
      setScore({ type: 'cp', value: stm === 'w' ? -MATE_CP : MATE_CP })
      return
    }
    if (chess.isDraw()) {
      setScore({ type: 'cp', value: 0 })
      return
    }
    let cancelled = false
    const engine = getAnalysisEngine()
    void engine
      .search({
        fen,
        depth: 20,
        movetime: 3000,
        onInfo: (lines) => {
          const s = lines[0]?.score
          if (!cancelled && s) setScore(toWhitePov(s, stm))
        }
      })
      .then((res) => {
        const s = res.lines[0]?.score
        if (!cancelled && s && !res.stopped) setScore(toWhitePov(s, stm))
      })
    return () => {
      cancelled = true
    }
  }, [fen, enabled])
  return score
}
