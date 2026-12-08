import { formatScore, winPercent, type EngineScore } from '@shared/evaluation'

/** Dikey değerlendirme çubuğu. Skor beyazın bakış açısından; doluluk = beyazın kazanma olasılığı. */
export function EvalBar({
  score,
  orientation,
  height
}: {
  score: EngineScore | null
  orientation: 'white' | 'black'
  height: number
}): React.JSX.Element {
  const pct = score ? winPercent(score) : 50
  const whiteBottom = orientation === 'white'
  const label = score ? formatScore(score) : '…'
  const whiteAhead = pct >= 50
  return (
    <div className="eval-bar" style={{ height }} data-testid="eval-bar">
      <div
        className="eval-white"
        style={{ height: `${pct}%`, [whiteBottom ? 'bottom' : 'top']: 0 } as React.CSSProperties}
      />
      <span
        className={`eval-label ${whiteAhead ? 'on-white' : 'on-black'}`}
        style={{ [whiteAhead === whiteBottom ? 'bottom' : 'top']: 4 } as React.CSSProperties}
      >
        {label.replace('+', '')}
      </span>
    </div>
  )
}
