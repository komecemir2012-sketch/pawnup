import { downsample, type RatingPoint } from '@shared/insights'

/** Küçük puan eğrisi (ana sayfa). Yükselişte vurgu, düşüşte kırmızı. */
export function Sparkline({ points, width = 120, height = 40 }: { points: RatingPoint[]; width?: number; height?: number }): React.JSX.Element | null {
  const pts = downsample(points, 60)
  if (pts.length < 2) return null
  const vals = pts.map((p) => p.rating)
  const lo = Math.min(...vals)
  const hi = Math.max(...vals)
  const span = Math.max(10, hi - lo)
  const xy = pts.map((p, i) => [(i / (pts.length - 1)) * width, 3 + (1 - (p.rating - lo) / span) * (height - 6)] as const)
  const line = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  const area = `${line} L${width} ${height} L0 ${height} Z`
  const down = vals[vals.length - 1] < vals[0]
  return (
    <svg className={`spark ${down ? 'down' : ''}`} width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <path className="area" d={area} />
      <path className="line" d={line} />
    </svg>
  )
}
