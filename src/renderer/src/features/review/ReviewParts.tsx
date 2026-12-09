import { useRef } from 'react'
import { winPercent, type EngineScore } from '@shared/evaluation'
import { MOVE_SYMBOL, type MoveClass, type MoveReview } from '@shared/review'
import { useT, type TKey } from '@/i18n'
import { fmtSan } from '@/lib/notation'

export const classLabel = (cls: MoveClass): TKey => `rev.cls.${cls}` as TKey

/** Hamle sınıfı rozeti (özgün renkler; semboller standart satranç işaretleri). */
export function ClassBadge({ cls, size = 18, title }: { cls: MoveClass; size?: number; title?: string }): React.JSX.Element {
  const t = useT()
  return (
    <span
      className={`cls-badge cls-${cls}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.55) }}
      title={title ?? t(classLabel(cls))}
      data-cls={cls}
    >
      {MOVE_SYMBOL[cls]}
    </span>
  )
}

/** Tahtadaki bir karenin sağ üst köşesine rozet (oynanan hamlenin hedef karesi). */
export function SquareBadge({
  square,
  cls,
  boardSize,
  orientation
}: {
  square: string
  cls: MoveClass
  boardSize: number
  orientation: 'white' | 'black'
}): React.JSX.Element {
  const sq = boardSize / 8
  const file = square.charCodeAt(0) - 97
  const rank = Number(square[1]) - 1
  const col = orientation === 'white' ? file : 7 - file
  const row = orientation === 'white' ? 7 - rank : rank
  const size = Math.round(sq * 0.42)
  const left = Math.min(boardSize - size, (col + 1) * sq - size * 0.7)
  const top = Math.max(0, row * sq - size * 0.3)
  return (
    <div className="square-badge" style={{ left, top }} data-testid="square-badge">
      <ClassBadge cls={cls} size={size} />
    </div>
  )
}

/**
 * Değerlendirme grafiği: beyazın kazanma olasılığı (alan), seçili hamle çizgisi,
 * kritik anlar (kırmızı) ve parlak/harika hamleler (mavi) noktalarıyla. Tıkla/sürükle → hamleye git.
 */
export function EvalGraph({
  evals,
  moves,
  current,
  onSelect
}: {
  evals: EngineScore[]
  moves: MoveReview[]
  current: number
  onSelect: (ply: number) => void
}): React.JSX.Element {
  const ref = useRef<SVGSVGElement>(null)
  const W = 360
  const H = 96
  const n = Math.max(1, evals.length - 1)
  const x = (i: number): number => (i / n) * W
  const y = (score: EngineScore): number => H - (winPercent(score) / 100) * H
  const pts = evals.map((s, i) => `${x(i).toFixed(1)},${y(s).toFixed(1)}`)
  const area = `M0,${H} L${pts.join(' L')} L${W},${H} Z`

  const pick = (clientX: number): void => {
    const r = ref.current?.getBoundingClientRect()
    if (!r) return
    const i = Math.round(((clientX - r.left) / r.width) * n)
    onSelect(Math.max(0, Math.min(n, i)))
  }

  return (
    <svg
      ref={ref}
      className="eval-graph"
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      data-testid="eval-graph"
      onMouseDown={(e) => pick(e.clientX)}
      onMouseMove={(e) => {
        if (e.buttons === 1) pick(e.clientX)
      }}
    >
      <rect x={0} y={0} width={W} height={H} className="eg-bg" />
      <path d={area} className="eg-area" />
      <line x1={0} x2={W} y1={H / 2} y2={H / 2} className="eg-mid" />
      {moves.map((m) => {
        const bad = m.cls === 'blunder' || m.cls === 'mistake' || m.cls === 'miss'
        const good = m.cls === 'brilliant' || m.cls === 'great'
        if (!bad && !good) return null
        return (
          <circle
            key={m.ply}
            cx={x(m.ply + 1)}
            cy={y(evals[m.ply + 1])}
            r={3.2}
            className={`eg-dot cls-fill-${m.cls}`}
            vectorEffect="non-scaling-stroke"
          />
        )
      })}
      <line x1={x(current)} x2={x(current)} y1={0} y2={H} className="eg-cursor" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/** Hamle listesi (iki sütun) + her hamlenin sınıf rozeti. */
export function ReviewMoveList({
  moves,
  sans,
  current,
  startTurn,
  startMoveNumber,
  onSelect
}: {
  moves: MoveReview[] | null
  sans: string[]
  current: number
  startTurn: 'w' | 'b'
  startMoveNumber: number
  onSelect: (ply: number) => void
}): React.JSX.Element {
  const rows: { num: number; cells: (number | null)[] }[] = []
  let num = startMoveNumber
  let i = 0
  if (startTurn === 'b' && sans.length > 0) {
    rows.push({ num, cells: [null, 0] })
    num++
    i = 1
  }
  for (; i < sans.length; i += 2) {
    rows.push({ num, cells: [i, i + 1 < sans.length ? i + 1 : null] })
    num++
  }
  return (
    <div className="move-list review-moves" data-testid="review-moves">
      {rows.map((r, idx) => (
        <div className={`move-row ${idx % 2 ? 'odd' : ''}`} key={idx}>
          <span className="move-num">{r.num}.</span>
          {r.cells.map((c, k) =>
            c === null ? (
              <span key={k} className="move empty" />
            ) : (
              <button
                key={k}
                className={`move ${c + 1 === current ? 'active' : ''}`}
                onClick={() => onSelect(c + 1)}
                data-testid={`review-move-${c}`}
              >
                {moves?.[c] && <ClassBadge cls={moves[c].cls} size={16} />}
                {fmtSan(sans[c])}
              </button>
            )
          )}
        </div>
      ))}
    </div>
  )
}
