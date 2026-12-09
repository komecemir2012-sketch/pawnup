/**
 * Analiz tahtasındaki "en iyi hamle" okunun kararlı hâli.
 *
 * Motor derinleştikçe en iyi hamle sık sık değişir (ör. derinlik 8'de Af3, 12'de Vb2). Ok her değişimde
 * zıplarsa kullanıcı hangi hamlenin önerildiğini anlayamaz. Kurallar:
 *  - Derinlik ARROW_MIN_DEPTH'e ulaşmadan (ya da arama bitmeden) ok gösterilmez.
 *  - Ok bir kez gösterildikten sonra, yeni aday en az SWITCH_DEPTHS derinlik boyunca en iyi kalırsa
 *    ya da arama biterse değişir.
 */
export const ARROW_MIN_DEPTH = 14
export const SWITCH_DEPTHS = 2

export interface ArrowState {
  /** Gösterilen hamle (UCI) */
  uci: string | null
  /** Gösterilenden farklı en iyi hamle ve ilk görüldüğü derinlik */
  candidate: string | null
  since: number
}

export const EMPTY_ARROW: ArrowState = { uci: null, candidate: null, since: 0 }

export function nextArrow(prev: ArrowState, best: { uci: string; depth: number } | null, done: boolean): ArrowState {
  if (!best) return done ? EMPTY_ARROW : prev
  if (done) return { uci: best.uci, candidate: null, since: 0 }
  if (prev.uci === null) {
    return best.depth >= ARROW_MIN_DEPTH ? { uci: best.uci, candidate: null, since: 0 } : prev
  }
  if (best.uci === prev.uci) return { ...prev, candidate: null, since: 0 }
  if (best.uci !== prev.candidate) return { uci: prev.uci, candidate: best.uci, since: best.depth }
  if (best.depth - prev.since >= SWITCH_DEPTHS) return { uci: best.uci, candidate: null, since: 0 }
  return prev
}
