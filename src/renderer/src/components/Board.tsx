import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Chessground } from 'chessground'
import type { Api } from 'chessground/api'
import type { Config } from 'chessground/config'
import type { DrawShape } from 'chessground/draw'
import type { Key, MoveMetadata } from 'chessground/types'
import 'chessground/assets/chessground.base.css'
import { useSettings } from '@/store/settings'

export type CgColor = 'white' | 'black'
export type PromotionPiece = 'q' | 'r' | 'b' | 'n'

export interface BoardProps {
  fen: string
  orientation: CgColor
  turnColor: CgColor
  /** Kim oynayabilir? undefined → hiç kimse */
  movableColor?: CgColor | 'both'
  dests?: Map<Key, Key[]>
  lastMove?: [Key, Key] | null
  check?: boolean
  onMove?: (from: Key, to: Key, promotion?: PromotionPiece) => void
  autoShapes?: DrawShape[]
  premovable?: boolean
  viewOnly?: boolean
  size: number
}

const PROMO_PIECES: { p: PromotionPiece; role: string }[] = [
  { p: 'q', role: 'queen' },
  { p: 'n', role: 'knight' },
  { p: 'r', role: 'rook' },
  { p: 'b', role: 'bishop' }
]

/**
 * chessground tabanlı tahta: sürükle-bırak ve tıkla-tıkla, animasyon, son hamle vurgusu,
 * yasal hamle noktaları, sağ tıkla ok/kare çizimi (Shift/Alt/Ctrl ile farklı renk), ön hamle ve terfi seçici.
 */
export function Board(props: BoardProps): React.JSX.Element {
  const el = useRef<HTMLDivElement>(null)
  const cg = useRef<Api | null>(null)
  const propsRef = useRef(props)
  propsRef.current = props
  const [promo, setPromo] = useState<{ from: Key; to: Key; color: CgColor } | null>(null)

  const s = useSettings()
  const settingsRef = useRef(s)
  settingsRef.current = s

  const buildConfig = (): Config => {
    const p = propsRef.current
    const st = settingsRef.current
    const movable = !p.viewOnly && p.movableColor !== undefined
    return {
      fen: p.fen,
      orientation: p.orientation,
      turnColor: p.turnColor,
      lastMove: p.lastMove ?? undefined,
      check: p.check ? p.turnColor : false,
      viewOnly: false,
      coordinates: st.showCoordinates,
      coordinatesOnSquares: false,
      autoCastle: true,
      highlight: { lastMove: true, check: true },
      animation: { enabled: st.animationMs > 0, duration: st.animationMs },
      movable: {
        free: false,
        color: movable ? p.movableColor : undefined,
        dests: movable ? (p.dests ?? new Map()) : new Map(),
        showDests: st.showLegalMoves,
        events: { after: onAfterMove }
      },
      premovable: { enabled: movable && !!p.premovable, showDests: st.showLegalMoves },
      draggable: { enabled: !p.viewOnly, showGhost: true },
      selectable: { enabled: !p.viewOnly },
      drawable: { enabled: true, visible: true, defaultSnapToValidMove: true, eraseOnClick: true }
    }
  }

  function onAfterMove(orig: Key, dest: Key, meta: MoveMetadata): void {
    const api = cg.current
    const p = propsRef.current
    const piece = api?.state.pieces.get(dest)
    const isPromotion = piece?.role === 'pawn' && (dest[1] === '8' || dest[1] === '1')
    if (isPromotion) {
      if (settingsRef.current.autoQueen || meta.premove) p.onMove?.(orig, dest, 'q')
      else setPromo({ from: orig, to: dest, color: piece.color })
      return
    }
    p.onMove?.(orig, dest)
  }

  // kurulum (layout effect: tahta durumu DOM ile aynı anda güncellensin, hızlı tıklamalar kaybolmasın)
  useLayoutEffect(() => {
    if (!el.current) return
    cg.current = Chessground(el.current, buildConfig())
    // Sağ tık (chess.com/lichess gibi): sırada bir ön hamle varsa onu iptal eder; yoksa ok/kare çizimi her zamanki gibi
    const host = el.current
    const onRightDown = (e: MouseEvent): void => {
      const api = cg.current
      if (e.button !== 2 || !api?.state.premovable.current) return
      api.cancelPremove()
      api.selectSquare(null)
      e.preventDefault()
      e.stopPropagation()
    }
    host.addEventListener('mousedown', onRightDown, true)
    return () => {
      host.removeEventListener('mousedown', onRightDown, true)
      cg.current?.destroy()
      cg.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // pozisyon / ayar değişimi
  useLayoutEffect(() => {
    const api = cg.current
    if (!api) return
    setPromo(null)
    api.set(buildConfig())
    const p = propsRef.current
    // oyun bitti / tahta kilitlendi / ön hamle kapatıldı: sıradaki ön hamle sonradan oynanmasın
    if ((!p.premovable || p.viewOnly || p.movableColor === undefined) && api.state.premovable.current) api.cancelPremove()
    if (p.premovable && p.movableColor === p.turnColor && api.state.premovable.current) {
      setTimeout(() => cg.current?.playPremove(), 0)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    props.fen,
    props.orientation,
    props.turnColor,
    props.movableColor,
    props.dests,
    props.lastMove?.[0],
    props.lastMove?.[1],
    props.check,
    props.viewOnly,
    props.premovable,
    s.showCoordinates,
    s.showLegalMoves,
    s.animationMs
  ])

  useEffect(() => {
    cg.current?.setAutoShapes(props.autoShapes ?? [])
  }, [props.autoShapes])

  useEffect(() => {
    cg.current?.redrawAll()
  }, [props.size])

  const cancelPromotion = (): void => {
    setPromo(null)
    cg.current?.set({ fen: propsRef.current.fen, lastMove: propsRef.current.lastMove ?? undefined })
  }

  const choosePromotion = (piece: PromotionPiece): void => {
    if (!promo) return
    const { from, to } = promo
    setPromo(null)
    propsRef.current.onMove?.(from, to, piece)
  }

  // terfi penceresi: hedef sütunda, tahtanın kenarından içeri doğru 4 taş
  let promoStyle: React.CSSProperties | undefined
  let promoFromBottom = false
  if (promo) {
    const file = promo.to.charCodeAt(0) - 97
    const x = props.orientation === 'white' ? file : 7 - file
    const atTop = (promo.to[1] === '8') === (props.orientation === 'white')
    promoFromBottom = !atTop
    promoStyle = { left: `${x * 12.5}%`, [atTop ? 'top' : 'bottom']: 0 }
  }

  return (
    <div className={`board-root board-theme-${s.boardTheme}`} style={{ width: props.size, height: props.size }}>
      <div ref={el} className="board-cg" data-testid="board" />
      {promo && (
        <div className="promo-overlay" onClick={cancelPromotion}>
          <div className={`promo-column${promoFromBottom ? ' from-bottom' : ''}`} style={promoStyle} onClick={(e) => e.stopPropagation()}>
            {PROMO_PIECES.map(({ p, role }) => (
              <button
                key={p}
                className="promo-choice"
                onClick={() => choosePromotion(p)}
                aria-label={role}
                data-testid={`promo-${p}`}
              >
                <span className={`pc ${role} ${promo.color}`} />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
