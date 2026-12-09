import { useMemo, useState } from 'react'
import { downsample, type RatingPoint } from '@shared/insights'
import { LOCALE, useLang } from '@/i18n'

const W = 720
const H = 220
const PAD = { l: 44, r: 12, t: 12, b: 24 }

const niceStep = (range: number): number => {
  for (const s of [10, 20, 25, 50, 100, 200, 250, 500]) if (range / s <= 5) return s
  return 1000
}

/** Puanın zamana göre çizgi grafiği (SVG). Üzerine gelince o noktadaki puan ve tarih görünür. */
export function RatingChart({ points }: { points: RatingPoint[] }): React.JSX.Element {
  const lang = useLang()
  const pts = useMemo(() => downsample(points, 240), [points])
  const [hover, setHover] = useState<number | null>(null)

  const { min, max, xy, ticks } = useMemo(() => {
    const vals = pts.map((p) => p.rating)
    const lo = Math.min(...vals)
    const hi = Math.max(...vals)
    const step = niceStep(Math.max(40, hi - lo))
    const min = Math.floor((lo - 10) / step) * step
    const max = Math.ceil((hi + 10) / step) * step
    const iw = W - PAD.l - PAD.r
    const ih = H - PAD.t - PAD.b
    const xy = pts.map((p, i) => ({
      x: PAD.l + (pts.length === 1 ? iw / 2 : (i / (pts.length - 1)) * iw),
      y: PAD.t + (1 - (p.rating - min) / (max - min)) * ih
    }))
    const ticks: { v: number; y: number }[] = []
    for (let v = min; v <= max; v += step) ticks.push({ v, y: PAD.t + (1 - (v - min) / (max - min)) * ih })
    return { min: Math.round(lo), max: Math.round(hi), xy, ticks }
  }, [pts])

  const path = xy.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  const area = `${path} L${xy[xy.length - 1].x.toFixed(1)},${H - PAD.b} L${xy[0].x.toFixed(1)},${H - PAD.b} Z`
  const h = hover !== null ? { ...xy[hover], p: pts[hover] } : null

  const onMove = (e: React.MouseEvent<SVGSVGElement>): void => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * W
    let best = 0
    for (let i = 1; i < xy.length; i++) if (Math.abs(xy[i].x - x) < Math.abs(xy[best].x - x)) best = i
    setHover(best)
  }

  return (
    <svg
      className="rating-chart"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      onMouseMove={onMove}
      onMouseLeave={() => setHover(null)}
      data-testid="rating-chart"
      data-points={points.length}
      data-min={min}
      data-max={max}
    >
      {ticks.map((tk) => (
        <g key={tk.v}>
          <line x1={PAD.l} x2={W - PAD.r} y1={tk.y} y2={tk.y} className="chart-grid" />
          <text x={PAD.l - 6} y={tk.y + 4} textAnchor="end" className="chart-label">
            {tk.v}
          </text>
        </g>
      ))}
      <path d={area} className="chart-area" />
      <path d={path} className="chart-line" />
      <circle cx={xy[xy.length - 1].x} cy={xy[xy.length - 1].y} r={4} className="chart-dot" />
      <text x={PAD.l} y={H - 6} className="chart-label">
        {new Date(pts[0].t).toLocaleDateString(LOCALE[lang])}
      </text>
      <text x={W - PAD.r} y={H - 6} textAnchor="end" className="chart-label">
        {new Date(pts[pts.length - 1].t).toLocaleDateString(LOCALE[lang])}
      </text>
      {h && (
        <g>
          <line x1={h.x} x2={h.x} y1={PAD.t} y2={H - PAD.b} className="chart-cursor" />
          <circle cx={h.x} cy={h.y} r={4} className="chart-dot" />
          <text x={Math.min(W - 90, Math.max(PAD.l + 40, h.x))} y={PAD.t + 12} textAnchor="middle" className="chart-tip">
            {Math.round(h.p.rating)} · {new Date(h.p.t).toLocaleDateString(LOCALE[lang])}
          </text>
        </g>
      )}
    </svg>
  )
}
