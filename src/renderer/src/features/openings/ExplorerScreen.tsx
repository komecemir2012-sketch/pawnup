import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import type { Key } from 'chessground/types'
import type { Repertoire } from '@shared/api'
import { openingName } from '@shared/openings'
import { addLine, treeFromPgn } from '@shared/repertoire'
import { Board } from '@/components/Board'
import { Icon } from '@/components/Icon'
import { Modal } from '@/components/Modal'
import { useBoardSize } from '@/features/play/hooks'
import { destsOf } from '@/features/review/line'
import { tc, useLang, useT } from '@/i18n'
import { api } from '@/lib/api'
import { toast } from '@/store/toast'
import { explorerChildren, numbered, openingOfPath, replay, searchOpenings } from './explorerIndex'
import { prepareOpeningGame } from './playFrom'
import { saveTree } from './repStore'
import { fmtSan } from '@/lib/notation'

/** ECO gezgini: açılış ağacında hamle hamle gezinme, ada/koda göre arama. */
export function ExplorerScreen(): React.JSX.Element {
  const t = useT()
  const lang = useLang()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const path = useMemo(() => (params.get('moves') ?? '').split(',').filter(Boolean), [params])
  const setPath = (p: string[]): void => setParams(p.length ? { moves: p.join(',') } : {}, { replace: true })
  const [query, setQuery] = useState('')
  const [orientation, setOrientation] = useState<'white' | 'black'>('white')
  const [reps, setReps] = useState<Repertoire[] | null>(null)
  const [addOpen, setAddOpen] = useState(false)

  const chess = useMemo(() => {
    try {
      return replay(path)
    } catch {
      return replay([])
    }
  }, [path])
  const fen = chess.fen()
  const sans = chess.history()
  const children = useMemo(() => explorerChildren(path), [path])
  const opening = useMemo(() => openingOfPath(path), [path])
  const results = useMemo(() => searchOpenings(query, lang), [query, lang])
  const dests = useMemo(() => destsOf(fen), [fen])
  const last = path[path.length - 1]
  const [colRef, size] = useBoardSize(0, 40)

  useEffect(() => {
    if (addOpen) void api().repertoires.list().then(setReps)
  }, [addOpen])

  const onMove = (from: Key, to: Key, promotion?: string): void => setPath([...path, `${from}${to}${promotion ?? ''}`])
  const label = opening ? `${opening.eco} ${openingName(opening.name, lang)}` : t('op.startPos')

  const addTo = async (rep: Repertoire): Promise<void> => {
    const { tree } = treeFromPgn(rep.pgn)
    if (addLine(tree, path) === null) return
    await saveTree(rep, tree)
    setAddOpen(false)
    toast(t('op.addedTo', { name: tc(rep.name) }), 'success')
  }

  return (
    <div className="play-screen explorer-screen" data-testid="explorer-screen" data-fen={fen} data-ply={path.length}>
      <div className="board-column" ref={colRef}>
        <div className="board-stack" style={{ width: size }}>
          <Board
            size={size}
            fen={fen}
            orientation={orientation}
            turnColor={chess.turn() === 'w' ? 'white' : 'black'}
            movableColor="both"
            dests={dests}
            lastMove={last ? [last.slice(0, 2) as Key, last.slice(2, 4) as Key] : null}
            check={chess.inCheck()}
            onMove={onMove}
          />
        </div>
      </div>
      <aside className="side-panel">
        <div className="panel explorer-panel">
          <div className="puzzle-head">
            <Link to="/openings" className="icon-btn" data-testid="explorer-back">
              <Icon name="prev" size={18} />
            </Link>
            <h2 className="grow">{t('op.explorer')}</h2>
            <button className="icon-btn" onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))} title={t('play.flip')}>
              <Icon name="flip" />
            </button>
          </div>
          <div className="panel-body">
            <input
              className="input"
              placeholder={t('op.searchPlaceholder')}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              data-testid="explorer-search"
            />
            {query.trim().length >= 2 ? (
              <div className="explorer-list" data-testid="explorer-results">
                {results.length === 0 && <p className="muted small">{t('op.noResults')}</p>}
                {results.map((e) => (
                  <button
                    key={e.epd}
                    className="explorer-row"
                    onClick={() => {
                      setPath(e.uci)
                      setQuery('')
                    }}
                  >
                    <span className="eco">{e.eco}</span>
                    <span className="grow">{openingName(e.name, lang)}</span>
                  </button>
                ))}
              </div>
            ) : (
              <>
                <div className="explorer-current">
                  <strong data-testid="explorer-name">{label}</strong>
                  <div className="muted small mono" data-testid="explorer-line">
                    {sans.length ? fmtSan(numbered(sans)) : '—'}
                  </div>
                </div>
                <div className="nav-row">
                  <button className="icon-btn" onClick={() => setPath([])} disabled={path.length === 0} data-testid="explorer-reset">
                    <Icon name="first" />
                  </button>
                  <button className="icon-btn" onClick={() => setPath(path.slice(0, -1))} disabled={path.length === 0} data-testid="explorer-prev">
                    <Icon name="prev" />
                  </button>
                  <span className="grow" />
                  <span className="muted small">{t('op.continuations', { n: children.length })}</span>
                </div>
                <div className="explorer-list" data-testid="explorer-children">
                  {children.length === 0 && <p className="muted small">{t('op.outOfBook')}</p>}
                  {children.map((c) => (
                    <button key={c.uci} className="explorer-row" onClick={() => setPath([...path, c.uci])} data-testid={`explorer-move-${c.uci}`}>
                      <span className="san">{fmtSan(numbered([c.san], path.length))}</span>
                      <span className="grow muted small">{c.entry ? `${c.entry.eco} ${openingName(c.entry.name, lang)}` : ''}</span>
                      <span className="muted small mono">{c.count}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
          <div className="action-grid">
            <button
              className="btn"
              disabled={path.length === 0}
              onClick={() => {
                prepareOpeningGame(path, label, 'w')
                nav('/play')
              }}
              data-testid="explorer-play-w"
            >
              <Icon name="bot" size={18} /> {t('op.playWhite')}
            </button>
            <button
              className="btn"
              disabled={path.length === 0}
              onClick={() => {
                prepareOpeningGame(path, label, 'b')
                nav('/play')
              }}
              data-testid="explorer-play-b"
            >
              <Icon name="bot" size={18} /> {t('op.playBlack')}
            </button>
            <button className="btn" disabled={path.length === 0} onClick={() => setAddOpen(true)} data-testid="explorer-add">
              <Icon name="plus" size={18} /> {t('op.addToRep')}
            </button>
            <button className="btn" onClick={() => nav(`/analysis?fen=${encodeURIComponent(fen)}`)}>
              <Icon name="analysis" size={18} /> {t('rev.openAnalysis')}
            </button>
          </div>
        </div>
      </aside>

      {addOpen && (
        <Modal title={t('op.addToRep')} onClose={() => setAddOpen(false)}>
          {reps && reps.length === 0 && <p className="muted">{t('op.mineEmpty')}</p>}
          <div className="explorer-list">
            {(reps ?? []).map((r) => (
              <button key={r.id} className="explorer-row" onClick={() => void addTo(r)} data-testid={`explorer-add-${r.id}`}>
                <span className={`color-dot ${r.color}`} />
                <span className="grow">{tc(r.name)}</span>
              </button>
            ))}
          </div>
        </Modal>
      )}
    </div>
  )
}
