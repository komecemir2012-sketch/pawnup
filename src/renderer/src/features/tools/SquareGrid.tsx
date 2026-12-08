import { boardFromFen, FILES } from '@shared/tools'
import { ROLE_OF } from '@/lib/pieceSets'
import { useSettings } from '@/store/settings'

/**
 * Tıklanabilir basit tahta (chessground'suz): koordinat antrenörü, görüş alıştırmaları ve tahta editörü için.
 * Taşlar uygulamanın taş setinden (`.pc` sınıfları) çizilir.
 */
export function SquareGrid({
  size,
  orientation = 'white',
  fen,
  pieces,
  coords = false,
  marks,
  onSquare
}: {
  size: number
  orientation?: 'white' | 'black'
  /** Gösterilecek pozisyon (yalnızca taş dizilimi kullanılır) */
  fen?: string
  /** `fen` yerine doğrudan kare → taş harfi */
  pieces?: Record<string, string>
  coords?: boolean
  /** kare → işaret sınıfı ('good' | 'bad' | 'target') */
  marks?: Record<string, string>
  onSquare?: (sq: string) => void
}): React.JSX.Element {
  const boardTheme = useSettings((st) => st.boardTheme)
  const board = pieces ?? (fen ? boardFromFen(fen) : {})
  const ranks = orientation === 'white' ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8]
  const files = orientation === 'white' ? [...FILES] : [...FILES].reverse()
  return (
    <div className={`sq-grid board-theme-${boardTheme}`} style={{ width: size, height: size }} data-testid="sq-grid" data-orientation={orientation}>
      {ranks.map((r, ri) =>
        files.map((f, fi) => {
          const sq = `${f}${r}`
          const dark = (f.charCodeAt(0) - 97 + r) % 2 === 1
          const p = board[sq]
          return (
            <button
              key={sq}
              className={`sq ${dark ? 'dark' : 'light'} ${marks?.[sq] ?? ''}`}
              onClick={() => onSquare?.(sq)}
              data-testid={`sq-${sq}`}
              data-piece={p ?? ''}
              tabIndex={-1}
            >
              {p && <span className={`pc ${ROLE_OF[p.toLowerCase()]} ${p === p.toUpperCase() ? 'white' : 'black'}`} />}
              {coords && fi === 0 && <span className="sq-rank">{r}</span>}
              {coords && ri === 7 && <span className="sq-file">{f}</span>}
            </button>
          )
        })
      )}
    </div>
  )
}
