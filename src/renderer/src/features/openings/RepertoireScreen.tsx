import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Chess } from 'chess.js'
import type { DrawShape } from 'chessground/draw'
import type { Key } from 'chessground/types'
import type { Repertoire, SrsCardInfo } from '@shared/api'
import { addMove, deleteFrom, pathTo, promote, type MoveTree } from '@shared/moveTree'
import { openingAt, openingName } from '@shared/openings'
import { mergeTree, repertoireToPgn, repLines, repStats, treeFromPgn } from '@shared/repertoire'
import { Board } from '@/components/Board'
import { Icon } from '@/components/Icon'
import { Modal } from '@/components/Modal'
import { TreeView } from '@/features/analysis/TreeView'
import { useBoardSize } from '@/features/play/hooks'
import { destsOf, uciKeys } from '@/features/review/line'
import { tc, useLang, useT } from '@/i18n'
import { api } from '@/lib/api'
import { toast } from '@/store/toast'
import { prepareOpeningGame } from './playFrom'
import { deckOf, lineStatus } from './repStore'

/** Repertuvar görüntüleme ve düzenleme: ağaç, yorumlar, hamle ekleme/silme, içe/dışa aktarma. */
export function RepertoireScreen(): React.JSX.Element {
  const { id } = useParams()
  const repId = Number(id)
  const t = useT()
  const lang = useLang()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const [rep, setRep] = useState<Repertoire | null | undefined>(undefined)
  const treeRef = useRef<MoveTree | null>(null)
  const [cards, setCards] = useState<Map<string, SrsCardInfo>>(new Map())
  const [version, setVersion] = useState(0)
  const [currentId, setCurrentId] = useState(0)
  const [editing, setEditing] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [importText, setImportText] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [boardKey, setBoardKey] = useState(0)

  useEffect(() => {
    void (async () => {
      const r = await api().repertoires.get(repId)
      if (!r) {
        setRep(null)
        return
      }
      const { tree } = treeFromPgn(r.pgn)
      treeRef.current = tree
      // ?path=e2e4,e7e5 → o düğüme git
      let cur = tree.root
      for (const u of (params.get('path') ?? '').split(',').filter(Boolean)) {
        const next = tree.nodes[cur].children.map((c) => tree.nodes[c]).find((n) => n.uci === u)
        if (!next) break
        cur = next.id
      }
      setCurrentId(cur)
      setCards(new Map((await api().srs.cards(deckOf(repId))).map((c) => [c.ref, c])))
      setRep(r)
      setVersion((v) => v + 1)
    })()
  }, [repId, params])

  const tree = treeRef.current
  const persist = useCallback(
    async (next?: Partial<Repertoire>) => {
      const tr = treeRef.current
      if (!tr || !rep) return
      const name = next?.name ?? rep.name
      await api().repertoires.update(rep.id, { name, pgn: repertoireToPgn(tr, name, rep.color) })
      setVersion((v) => v + 1)
    },
    [rep]
  )

  const node = tree ? (tree.nodes[currentId] ?? tree.nodes[tree.root]) : null
  const fen = node?.fen ?? new Chess().fen()
  const chess = useMemo(() => new Chess(fen), [fen])
  const dests = useMemo(() => destsOf(fen), [fen])
  const [colRef, size] = useBoardSize(0, 40)

  const stats = useMemo(() => (tree && rep ? repStats(tree, rep.color) : null), [tree, rep, version]) // eslint-disable-line react-hooks/exhaustive-deps
  const lines = useMemo(() => (tree ? repLines(tree) : []), [tree, version]) // eslint-disable-line react-hooks/exhaustive-deps
  const status = useMemo(() => lineStatus(lines, cards, Date.now()), [lines, cards])
  const path = useMemo(() => (tree && node ? pathTo(tree, node.id) : []), [tree, node, version]) // eslint-disable-line react-hooks/exhaustive-deps
  const opening = useMemo(() => {
    for (let i = path.length - 1; i >= 0; i--) {
      const o = openingAt(path[i].fen)
      if (o) return o
    }
    return null
  }, [path])

  // repertuvardaki devamları ok olarak göster
  const shapes = useMemo<DrawShape[]>(() => {
    if (!tree || !node) return []
    return node.children.map((c, i) => {
      const [orig, dest] = uciKeys(tree.nodes[c].uci)
      return { orig, dest, brush: i === 0 ? 'green' : 'paleBlue' }
    })
  }, [tree, node, version]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      const tr = treeRef.current
      if (!tr) return
      const cur = tr.nodes[currentId] ?? tr.nodes[tr.root]
      if (e.key === 'ArrowLeft' && cur.parent !== null) setCurrentId(cur.parent)
      else if (e.key === 'ArrowRight' && cur.children.length > 0) setCurrentId(cur.children[0])
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [currentId])

  if (rep === undefined) return <div className="page" />
  if (rep === null || !tree || !node) {
    return (
      <div className="page" data-testid="rep-missing">
        <p className="muted">{t('op.notFound')}</p>
        <Link to="/openings">{t('nav.openings')}</Link>
      </div>
    )
  }

  const onMove = (from: Key, to: Key, promotion?: string): void => {
    const uci = `${from}${to}${promotion ?? ''}`
    const existing = node.children.map((c) => tree.nodes[c]).find((n) => n.uci === uci)
    if (existing) {
      setCurrentId(existing.id)
      return
    }
    if (!editing) {
      toast(t('op.notInRep'), 'info')
      setBoardKey((k) => k + 1) // tahtayı geri al
      return
    }
    const n = addMove(tree, node.id, uci)
    if (n) {
      setCurrentId(n.id)
      void persist()
    }
  }

  const doImport = async (): Promise<void> => {
    const res = treeFromPgn(importText)
    if (res.games === 0) {
      toast(res.errors[0] ?? t('op.importNone'), 'error')
      return
    }
    const added = mergeTree(tree, res.tree)
    await persist()
    setImportOpen(false)
    setImportText('')
    toast(t('op.imported', { n: added }), 'success')
  }

  const exportPgn = async (): Promise<void> => {
    const saved = await api().files.saveText({
      defaultName: `${rep.name.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'repertuvar'}.pgn`,
      content: repertoireToPgn(tree, rep.name, rep.color),
      filters: [{ name: 'PGN', extensions: ['pgn'] }]
    })
    if (saved) toast(t('play.saved'), 'success')
  }

  const moves = path.map((n) => n.uci)
  const isRoot = node.parent === null

  return (
    <div className="play-screen rep-screen" data-testid="rep-screen" data-node={node.id} data-lines={lines.length} data-fen={fen}>
      <div className="board-column" ref={colRef}>
        <div className="board-stack" style={{ width: size }}>
          <Board
            key={boardKey}
            size={size}
            fen={fen}
            orientation={rep.color === 'b' ? 'black' : 'white'}
            turnColor={chess.turn() === 'w' ? 'white' : 'black'}
            movableColor="both"
            dests={dests}
            lastMove={node.uci ? uciKeys(node.uci) : null}
            check={chess.inCheck()}
            autoShapes={shapes}
            onMove={onMove}
          />
        </div>
      </div>
      <aside className="side-panel">
        <div className="panel rep-panel">
          <div className="puzzle-head">
            <Link to="/openings" className="icon-btn" data-testid="rep-back">
              <Icon name="prev" size={18} />
            </Link>
            <h2 className="grow" data-testid="rep-name">
              <span className={`color-dot ${rep.color}`} /> {tc(rep.name)}
            </h2>
          </div>

          <div className="rep-summary">
            <div className="muted small" data-testid="rep-stats">
              {stats && t('op.repStats', { lines: stats.lines, moves: stats.userMoves })} ·{' '}
              {t('op.repProgress', { learned: status.learned, total: lines.length })}
            </div>
            <div className="row gap wrap">
              <button className="btn small primary" disabled={lines.length === 0} onClick={() => nav(`/openings/rep/${rep.id}/train?mode=learn`)} data-testid="rep-learn">
                <Icon name="lessons" size={16} /> {t('op.learn')}
              </button>
              <button className="btn small" disabled={lines.length === 0} onClick={() => nav(`/openings/rep/${rep.id}/train?mode=review`)} data-testid="rep-review">
                <Icon name="repeat" size={16} /> {t('op.review')} {status.due + status.fresh > 0 ? `(${status.due + status.fresh})` : ''}
              </button>
              <button className="btn small" disabled={lines.length === 0} onClick={() => nav(`/openings/rep/${rep.id}/train?mode=quiz`)} data-testid="rep-quiz">
                <Icon name="target" size={16} /> {t('op.quiz')}
              </button>
            </div>
          </div>

          <div className="rep-comment" data-testid="rep-comment">
            {opening && (
              <div className="muted small">
                {opening.eco} {openingName(opening.name, lang)}
              </div>
            )}
            {editing ? (
              <textarea
                className="input"
                rows={3}
                placeholder={t('op.commentPlaceholder')}
                value={node.comment ?? ''}
                onChange={(e) => {
                  node.comment = e.target.value || undefined
                  setVersion((v) => v + 1)
                }}
                onBlur={() => void persist()}
                data-testid="rep-comment-input"
              />
            ) : (
              <p className="small">{node.comment ? tc(node.comment) : <span className="muted">{isRoot ? t('op.rootHint') : t('op.noComment')}</span>}</p>
            )}
          </div>

          <div className="panel-scroll tree-scroll">
            <TreeView tree={tree} current={node.id} onSelect={setCurrentId} version={version} />
          </div>

          <div className="nav-row">
            <button className="icon-btn" onClick={() => setCurrentId(tree.root)} disabled={isRoot}>
              <Icon name="first" />
            </button>
            <button className="icon-btn" onClick={() => node.parent !== null && setCurrentId(node.parent)} disabled={isRoot} data-testid="rep-prev">
              <Icon name="prev" />
            </button>
            <button className="icon-btn" onClick={() => node.children[0] !== undefined && setCurrentId(node.children[0])} disabled={node.children.length === 0} data-testid="rep-next">
              <Icon name="next" />
            </button>
            <span className="grow" />
            <button className={`btn small ${editing ? 'on' : ''}`} onClick={() => setEditing((e) => !e)} data-testid="rep-edit">
              {editing ? t('op.editOn') : t('op.editOff')}
            </button>
            {editing && !isRoot && (
              <>
                <button
                  className="btn small"
                  onClick={() => {
                    promote(tree, node.id)
                    void persist()
                  }}
                >
                  {t('an.promote')}
                </button>
                <button
                  className="btn small ghost"
                  onClick={() => {
                    const parent = deleteFrom(tree, node.id)
                    if (parent !== null) setCurrentId(parent)
                    void persist()
                  }}
                  data-testid="rep-delete-move"
                >
                  {t('an.deleteFrom')}
                </button>
              </>
            )}
          </div>

          <div className="action-grid">
            <button
              className="btn"
              disabled={moves.length === 0}
              onClick={() => {
                prepareOpeningGame(moves, rep.name, rep.color)
                nav('/play')
              }}
              data-testid="rep-play"
            >
              <Icon name="bot" size={18} /> {t('op.playBot')}
            </button>
            <button className="btn" onClick={() => setImportOpen(true)} data-testid="rep-import">
              <Icon name="plus" size={18} /> {t('op.importPgn')}
            </button>
            <button className="btn" onClick={() => void exportPgn()} data-testid="rep-export">
              <Icon name="download" size={18} /> {t('lib.export')}
            </button>
            <button className="btn" onClick={() => setRenaming(rep.name)} data-testid="rep-rename">
              {t('op.rename')}
            </button>
            <button className="btn" onClick={() => nav(`/openings/explorer?moves=${moves.join(',')}`)}>
              <Icon name="openings" size={18} /> {t('op.explorer')}
            </button>
            <button className="btn ghost" onClick={() => setConfirmDelete(true)} data-testid="rep-delete">
              {t('lib.delete')}
            </button>
          </div>
        </div>
      </aside>

      {importOpen && (
        <Modal title={t('op.importPgn')} onClose={() => setImportOpen(false)} className="load-modal">
          <p className="muted small">{t('op.importHelp')}</p>
          <textarea className="input textarea mono" value={importText} onChange={(e) => setImportText(e.target.value)} spellCheck={false} data-testid="rep-import-text" autoFocus />
          <div className="row gap end">
            <button
              className="btn"
              onClick={() =>
                void api()
                  .files.openText([{ name: 'PGN', extensions: ['pgn', 'txt'] }])
                  .then((f) => f && setImportText(f.content))
              }
            >
              {t('lib.importFile')}
            </button>
            <button className="btn primary" disabled={!importText.trim()} onClick={() => void doImport()} data-testid="rep-import-ok">
              {t('lib.import')}
            </button>
          </div>
        </Modal>
      )}
      {renaming !== null && (
        <Modal title={t('op.rename')} onClose={() => setRenaming(null)}>
          <input className="input" value={renaming} maxLength={80} onChange={(e) => setRenaming(e.target.value)} data-testid="rep-rename-input" autoFocus />
          <div className="row gap end">
            <button
              className="btn primary"
              disabled={!renaming.trim()}
              onClick={() => {
                const name = renaming.trim()
                void persist({ name }).then(() => {
                  setRep({ ...rep, name })
                  setRenaming(null)
                })
              }}
              data-testid="rep-rename-ok"
            >
              {t('lib.save')}
            </button>
          </div>
        </Modal>
      )}
      {confirmDelete && (
        <Modal title={t('lib.delete')} onClose={() => setConfirmDelete(false)}>
          <p>{t('op.confirmDelete', { name: tc(rep.name) })}</p>
          <div className="row gap end">
            <button className="btn" onClick={() => setConfirmDelete(false)}>
              {t('common.cancel')}
            </button>
            <button className="btn danger" onClick={() => void api().repertoires.remove(rep.id).then(() => nav('/openings'))} data-testid="confirm-yes">
              {t('common.yes')}
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
