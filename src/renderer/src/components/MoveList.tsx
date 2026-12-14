import { useEffect, useRef } from 'react'
import { useFmtSan } from '@/lib/notation'
import { scrollIntoContainer } from '@/lib/scroll'

interface Props {
  moves: { san: string }[]
  /** gösterilen pozisyonun ply indeksi (0 = başlangıç, n = n hamle sonrası) */
  current: number
  startTurn: 'w' | 'b'
  startMoveNumber: number
  onSelect: (ply: number) => void
  emptyText: string
}

/** "1. e4 e5" satırları; tıklanan hamlenin pozisyonuna gider. */
export function MoveList({ moves, current, startTurn, startMoveNumber, onSelect, emptyText }: Props): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  const fmtSan = useFmtSan()

  useEffect(() => {
    const el = ref.current?.querySelector('.move.active')
    // yalnızca listenin kendisi kayar; sayfa (telefonda tahta) yerinde kalır
    if (el && ref.current) scrollIntoContainer(ref.current, el)
    else if (ref.current && current === moves.length) ref.current.scrollTop = ref.current.scrollHeight
  }, [current, moves.length])

  const rows: { num: number; white?: { san: string; ply: number }; black?: { san: string; ply: number } }[] = []
  let num = startMoveNumber
  let i = 0
  if (startTurn === 'b' && moves.length > 0) {
    rows.push({ num, black: { san: moves[0].san, ply: 1 } })
    num++
    i = 1
  }
  for (; i < moves.length; i += 2) {
    rows.push({
      num,
      white: { san: moves[i].san, ply: i + 1 },
      black: moves[i + 1] ? { san: moves[i + 1].san, ply: i + 2 } : undefined
    })
    num++
  }

  const cell = (m?: { san: string; ply: number }): React.JSX.Element =>
    m ? (
      <button className={`move ${m.ply === current ? 'active' : ''}`} onClick={() => onSelect(m.ply)}>
        {fmtSan(m.san)}
      </button>
    ) : (
      <span className="move empty">{rows.length > 0 ? '…' : ''}</span>
    )

  return (
    <div className="move-list" ref={ref} data-testid="move-list">
      {rows.length === 0 && <div className="move-list-empty">{emptyText}</div>}
      {rows.map((r, idx) => (
        <div className={`move-row ${idx % 2 ? 'odd' : ''}`} key={idx}>
          <span className="move-num">{r.num}.</span>
          {cell(r.white)}
          {r.black ? cell(r.black) : <span className="move empty" />}
        </div>
      ))}
    </div>
  )
}
