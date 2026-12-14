import { useEffect, useRef } from 'react'
import type { MoveNode, MoveTree } from '@shared/moveTree'
import { fmtSan } from '@/lib/notation'
import { scrollIntoContainer } from '@/lib/scroll'

const NAG: Record<number, string> = { 1: '!', 2: '?', 3: '!!', 4: '??', 5: '!?', 6: '?!' }

function label(tree: MoveTree, n: MoveNode, force: boolean): string {
  const parent = tree.nodes[n.parent!]
  const p = parent.fen.split(' ')
  const no = Number(p[5]) || 1
  const white = p[1] === 'w'
  const prefix = white ? `${no}. ` : force ? `${no}… ` : ''
  return prefix + fmtSan(n.san) + (n.nags ?? []).map((x) => NAG[x] ?? '').join('')
}

/** Varyasyon ağacı: ana hat akış hâlinde, varyasyonlar parantez içinde (ilk seviye ayrı satırda). */
export function TreeView({
  tree,
  current,
  onSelect,
  version
}: {
  tree: MoveTree
  current: number
  onSelect: (id: number) => void
  version: number
}): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current?.querySelector('.tmove.active')
    // kaydırma kabı üstteki .tree-scroll; sayfa kaydırılmaz
    const box = ref.current?.closest<HTMLElement>('.tree-scroll')
    if (el && box) scrollIntoContainer(box, el)
  }, [current, version])

  const tok = (n: MoveNode, force: boolean): React.JSX.Element => (
    <span key={`m${n.id}`} className="tmove-wrap">
      <button className={`tmove ${n.id === current ? 'active' : ''}`} onClick={() => onSelect(n.id)} data-testid={`tree-move-${n.id}`}>
        {label(tree, n, force)}
      </button>
      {n.comment && <span className="tcomment">{n.comment}</span>}
    </span>
  )

  const line = (fromId: number, force: boolean, depth: number): React.JSX.Element[] => {
    const out: React.JSX.Element[] = []
    let p = tree.nodes[fromId]
    let f = force
    while (p && p.children.length > 0) {
      const main = tree.nodes[p.children[0]]
      out.push(tok(main, f))
      f = !!main.comment
      for (const v of p.children.slice(1)) {
        const vn = tree.nodes[v]
        out.push(
          <span key={`v${v}`} className={`tvar ${depth === 0 ? 'block' : ''}`}>
            {tok(vn, true)}
            {line(v, !!vn.comment, depth + 1)}
          </span>
        )
        f = true
      }
      p = main
    }
    return out
  }

  const root = tree.nodes[tree.root]
  return (
    <div className="tree" ref={ref} data-testid="tree">
      {root.comment && <span className="tcomment">{root.comment}</span>}
      {root.children.length === 0 ? <span className="muted small">—</span> : line(tree.root, true, 0)}
    </div>
  )
}
