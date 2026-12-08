import type { ReactNode } from 'react'
import { ROLE_OF } from '@/lib/pieceSets'

export function formatClock(ms: number): string {
  const clamped = Math.max(0, ms)
  if (clamped < 20_000) {
    const tenths = Math.floor(clamped / 100)
    const sec = Math.floor(tenths / 10)
    return `0:${String(sec).padStart(2, '0')}.${tenths % 10}`
  }
  const total = Math.floor(clamped / 1000)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}

export interface PlayerBarProps {
  name: string
  rating?: string | number | null
  avatar: ReactNode
  /** bu oyuncunun aldığı taşlar (rakip renginde gösterilir) */
  captured: string[]
  capturedColor: 'white' | 'black'
  materialAdv: number
  clockMs?: number | null
  clockRunning?: boolean
  status?: ReactNode
  testId?: string
}

export function PlayerBar(p: PlayerBarProps): React.JSX.Element {
  const groups: string[][] = []
  for (const piece of p.captured) {
    const last = groups[groups.length - 1]
    if (last && last[0] === piece) last.push(piece)
    else groups.push([piece])
  }
  const low = p.clockMs !== null && p.clockMs !== undefined && p.clockMs < 20_000
  return (
    <div className="player-bar" data-testid={p.testId}>
      {p.avatar}
      <div className="player-info">
        <div className="player-name">
          <span>{p.name}</span>
          {p.rating !== undefined && p.rating !== null && <span className="player-rating">({p.rating})</span>}
          {p.status && <span className="player-status">{p.status}</span>}
        </div>
        <div className="captured">
          {groups.map((g, i) => (
            <span key={i} className="captured-group">
              {g.map((piece, j) => (
                <span key={j} className={`pc mini ${ROLE_OF[piece]} ${p.capturedColor}`} />
              ))}
            </span>
          ))}
          {p.materialAdv > 0 && <span className="material-adv">+{p.materialAdv}</span>}
        </div>
      </div>
      {p.clockMs !== null && p.clockMs !== undefined && (
        <div className={`clock ${p.clockRunning ? 'running' : ''} ${low ? 'low' : ''}`} data-testid={p.testId ? `${p.testId}-clock` : undefined}>
          {formatClock(p.clockMs)}
        </div>
      )}
    </div>
  )
}
