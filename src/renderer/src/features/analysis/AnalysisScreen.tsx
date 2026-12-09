import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Chess } from 'chess.js'
import type { DrawShape } from 'chessground/draw'
import type { Key } from 'chessground/types'
import { formatScore } from '@shared/evaluation'
import {
  addMove,
  createTree,
  deleteFrom,
  isMainline,
  mainline,
  pathTo,
  promote,
  STANDARD_FEN,
  treeToPgn,
  type MoveTree
} from '@shared/moveTree'
import { detectOpening, openingAt, openingName } from '@shared/openings'
import { parsePgn, PgnError, splitPgn } from '@shared/pgn'
import type { GameResult } from '@shared/api'
import { Board } from '@/components/Board'
import { EvalBar } from '@/components/EvalBar'
import { Icon } from '@/components/Icon'
import { Modal } from '@/components/Modal'
import { pgnDate } from '@/chess/pgn'
import { useBoardSize } from '@/features/play/hooks'
import { destsOf, uciKeys } from '@/features/review/line'
import { userColorOf } from '@/features/review/reviewQueue'
import { useLang, useT } from '@/i18n'
import { api } from '@/lib/api'
import { useSettings } from '@/store/settings'
import { toast } from '@/store/toast'
import { TreeView } from './TreeView'
import { useEngineLines } from './useEngineLines'
import { fmtSan } from '@/lib/notation'

const EVAL_W = 26
const RESULTS: GameResult[] = ['1-0', '0-1', '1/2-1/2', '*']

function lineText(fenBefore: string, san: string[]): string {
  const p = fenBefore.split(' ')
  let no = Number(p[5]) || 1
  let white = p[1] === 'w'
  const out: string[] = []
  san.forEach((s, i) => {
    if (white) out.push(`${no}.`)
    else if (i === 0) out.push(`${no}…`)
    out.push(s)
    if (!white) no++
    white = !white
  })
  return out.join(' ')
}

/** Serbest analiz tahtası: motor satırları (1–3), varyasyon ağacı, PGN/FEN yükle, kütüphaneye kaydet. */
export function AnalysisScreen(): React.JSX.Element {
  const t = useT()
  const lang = useLang()
  const [params] = useSearchParams()
  const treeRef = useRef<MoveTree>(createTree())
  const [version, setVersion] = useState(0)
  const bump = (): void => setVersion((v) => v + 1)
  const [currentId, setCurrentId] = useState(0)
  const [headers, setHeaders] = useState<Record<string, string>>({})
  const [orientation, setOrientation] = useState<'white' | 'black'>('white')
  const [engineOn, setEngineOn] = useState(true)
  const [multipv, setMultipv] = useState(2)
  const [loadOpen, setLoadOpen] = useState(false)
  const [loadText, setLoadText] = useState('')
  const [loadError, setLoadError] = useState<string | null>(null)

  const replaceTree = useCallback((tree: MoveTree, hdrs: Record<string, string>, goTo?: number) => {
    treeRef.current = tree
    setHeaders(hdrs)
    let id = tree.root
    if (goTo !== undefined) {
      const line = mainline(tree)
      id = goTo > 0 ? (line[Math.min(goTo, line.length) - 1]?.id ?? tree.root) : tree.root
    }
    setCurrentId(id)
    const stm = tree.nodes[tree.root].fen.split(' ')[1]
    setOrientation(stm === 'b' && tree.nodes[tree.root].children.length === 0 ? 'black' : 'white')
    bump()
  }, [])

  // ?game=<id>&ply=<n>  ya da  ?fen=<fen>
  useEffect(() => {
    const gid = params.get('game')
    const fen = params.get('fen')
    const ply = Number(params.get('ply') ?? '0')
    if (gid) {
      void api()
        .games.get(Number(gid))
        .then((g) => {
          if (!g) return
          const parsed = parsePgn(g.pgn)
          replaceTree(parsed.tree, parsed.headers, Number.isFinite(ply) ? ply : 0)
          if (userColorOf(g) === 'b') setOrientation('black')
        })
    } else if (fen) {
      try {
        replaceTree(createTree(fen), {})
      } catch {
        toast(t('an.badFen'), 'error')
      }
    }
  }, [params, replaceTree, t])

  const tree = treeRef.current
  const node = tree.nodes[currentId] ?? tree.nodes[tree.root]
  const fen = node.fen
  const chess = useMemo(() => new Chess(fen), [fen])
  const dests = useMemo(() => destsOf(fen), [fen])
  const engine = useEngineLines(fen, engineOn, multipv)
  const score = engine.terminal ?? engine.lines[0]?.score ?? null

  const go = (id: number): void => {
    if (treeRef.current.nodes[id]) setCurrentId(id)
  }
  const play = (uci: string): void => {
    const n = addMove(treeRef.current, node.id, uci)
    if (n) {
      setCurrentId(n.id)
      bump()
    }
  }

  // klavye
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      const tr = treeRef.current
      const cur = tr.nodes[currentId] ?? tr.nodes[tr.root]
      if (e.key === 'ArrowLeft' && cur.parent !== null) setCurrentId(cur.parent)
      else if (e.key === 'ArrowRight' && cur.children.length > 0) setCurrentId(cur.children[0])
      else if (e.key === 'ArrowUp' || e.key === 'Home') setCurrentId(tr.root)
      else if (e.key === 'ArrowDown' || e.key === 'End') {
        const line = mainline(tr, cur.id)
        if (line.length) setCurrentId(line[line.length - 1].id)
      } else if (e.key === 'f') setOrientation((o) => (o === 'white' ? 'black' : 'white'))
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [currentId])

  const shapes = useMemo<DrawShape[]>(() => {
    // Ok yalnızca kararlı en iyi hamleyi gösterir; motor derinleşirken zıplamaz.
    if (!engineOn || !engine.arrow) return []
    const [orig, dest] = uciKeys(engine.arrow)
    return [{ orig, dest, brush: 'paleBlue' }]
  }, [engine.arrow, engineOn])

  const opening = useMemo(() => {
    const path = pathTo(tree, node.id)
    for (let i = path.length - 1; i >= 0; i--) {
      const o = openingAt(path[i].fen)
      if (o) return o
    }
    return null
  }, [tree, node.id, version]) // eslint-disable-line react-hooks/exhaustive-deps

  const [colRef, size] = useBoardSize(EVAL_W + 6, 40)

  const result = (RESULTS.includes(headers.Result as GameResult) ? headers.Result : '*') as GameResult
  const pgn = (): string => treeToPgn(tree, { Event: t('an.event'), Date: pgnDate(), ...headers }, result)

  const loadFen = (): void => {
    try {
      replaceTree(createTree(loadText.trim()), {})
      setLoadOpen(false)
      setLoadText('')
      setLoadError(null)
    } catch {
      setLoadError(t('an.badFen'))
    }
  }
  const loadPgn = (): void => {
    try {
      const first = splitPgn(loadText)[0]
      if (!first) throw new Error(t('an.emptyPgn'))
      const g = parsePgn(first)
      replaceTree(g.tree, g.headers, 0)
      setLoadOpen(false)
      setLoadText('')
      setLoadError(null)
    } catch (e) {
      setLoadError(e instanceof PgnError ? (e.token ? t('pgn.invalid', { token: e.token }) : t('pgn.invalidGeneric')) : e instanceof Error ? e.message : String(e))
    }
  }

  const save = async (): Promise<void> => {
    const line = mainline(tree)
    const root = tree.nodes[tree.root].fen
    const startFen = root === STANDARD_FEN ? null : root
    const op = detectOpening(startFen, line.map((n) => n.uci))
    const name = useSettings.getState().playerName || '?'
    const id = await api().games.save({
      mode: 'analysis',
      rated: false,
      white: headers.White && headers.White !== '?' ? headers.White : name,
      black: headers.Black && headers.Black !== '?' ? headers.Black : '?',
      userColor: null,
      botId: null,
      botElo: null,
      timeControl: headers.TimeControl ?? '-',
      startFen,
      result,
      termination: 'analysis',
      plies: line.length,
      pgn: pgn(),
      eco: op?.eco ?? null,
      opening: op?.name ?? null,
      event: headers.Event ?? t('an.event'),
      date: headers.Date ?? pgnDate()
    })
    toast(t('an.saved', { id }), 'success')
  }

  const fenBefore = fen
  const isRoot = node.parent === null

  return (
    <div className="play-screen analysis-screen" data-testid="analysis-screen" data-fen={fen} data-node={node.id} data-arrow={engineOn ? (engine.arrow ?? '') : ''} data-depth={engine.depth}>
      <div className="board-column" ref={colRef}>
        <div className="board-stack" style={{ width: size + EVAL_W + 6 }}>
          <div className="board-row">
            <EvalBar score={engineOn ? score : null} orientation={orientation} height={size} />
            <Board
              size={size}
              fen={fen}
              orientation={orientation}
              turnColor={chess.turn() === 'w' ? 'white' : 'black'}
              movableColor={chess.turn() === 'w' ? 'white' : 'black'}
              dests={dests}
              lastMove={isRoot ? null : uciKeys(node.uci)}
              check={chess.inCheck()}
              onMove={(from: Key, to: Key, promo) => play(`${from}${to}${promo ?? ''}`)}
              autoShapes={shapes}
            />
          </div>
        </div>
      </div>

      <aside className="side-panel">
        <div className="panel analysis-panel">
          <div className="puzzle-head">
            <h2 className="grow">{t('an.title')}</h2>
            <button className="icon-btn" onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))} title={t('play.flip')}>
              <Icon name="flip" />
            </button>
          </div>

          <div className="engine-box">
            <div className="row gap">
              <button
                className={`btn small ${engineOn ? 'on' : ''}`}
                onClick={() => setEngineOn((v) => !v)}
                data-testid="engine-toggle"
              >
                <Icon name="bolt" size={16} /> {engineOn ? t('an.engineOn') : t('an.engineOff')}
              </button>
              <div className="segmented small">
                {[1, 2, 3].map((k) => (
                  <button key={k} className={multipv === k ? 'active' : ''} onClick={() => setMultipv(k)} data-testid={`multipv-${k}`}>
                    {k}
                  </button>
                ))}
              </div>
              <span className="grow" />
              {engineOn && (
                <span className="muted small mono" data-testid="engine-depth">
                  {t('an.depth', { n: engine.depth })}
                </span>
              )}
            </div>
            {engineOn && (
              <div className="engine-lines" data-testid="analysis-lines">
                {engine.terminal ? (
                  <div className="muted small">{chess.isCheckmate() ? t('term.checkmate') : t('an.drawn')}</div>
                ) : engine.lines.length === 0 ? (
                  <div className="muted small">{t('an.thinking')}</div>
                ) : (
                  engine.lines.slice(0, multipv).map((l, i) => (
                    <button key={i} className="engine-line" onClick={() => play(l.uci)} data-testid={`analysis-line-${i}`}>
                      <span className={`eval-chip ${l.score.type === 'mate' ? 'mate' : ''} ${formatScore(l.score).startsWith('-') ? 'neg' : ''}`}>
                        {formatScore(l.score)}
                      </span>
                      <span className="line-moves">{fmtSan(lineText(fenBefore, l.san))}</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {opening && (
            <div className="muted small" data-testid="analysis-opening">
              {opening.eco} · {openingName(opening.name, lang)}
            </div>
          )}

          <div className="panel-scroll tree-scroll">
            <TreeView tree={tree} current={node.id} onSelect={go} version={version} />
          </div>

          <div className="nav-row">
            <button className="icon-btn" onClick={() => go(tree.root)} disabled={isRoot}>
              <Icon name="first" />
            </button>
            <button className="icon-btn" onClick={() => node.parent !== null && go(node.parent)} disabled={isRoot} data-testid="an-prev">
              <Icon name="prev" />
            </button>
            <button
              className="icon-btn"
              onClick={() => node.children[0] !== undefined && go(node.children[0])}
              disabled={node.children.length === 0}
              data-testid="an-next"
            >
              <Icon name="next" />
            </button>
            <button
              className="icon-btn"
              onClick={() => {
                const l = mainline(tree, node.id)
                if (l.length) go(l[l.length - 1].id)
              }}
              disabled={node.children.length === 0}
            >
              <Icon name="last" />
            </button>
            {!isRoot && !isMainline(tree, node.id) && (
              <button
                className="btn small"
                onClick={() => {
                  promote(tree, node.id)
                  bump()
                }}
                data-testid="tree-promote"
              >
                {t('an.promote')}
              </button>
            )}
            {!isRoot && (
              <button
                className="btn small ghost"
                onClick={() => {
                  const parent = deleteFrom(tree, node.id)
                  if (parent !== null) setCurrentId(parent)
                  bump()
                }}
                data-testid="tree-delete"
              >
                {t('an.deleteFrom')}
              </button>
            )}
          </div>

          <div className="action-grid">
            <button className="btn" onClick={() => setLoadOpen(true)} data-testid="load-open">
              <Icon name="download" size={18} /> {t('an.load')}
            </button>
            <button className="btn" onClick={() => void save()} data-testid="save-analysis">
              <Icon name="library" size={18} /> {t('an.save')}
            </button>
            <button
              className="btn"
              onClick={() => void api().files.copyText(fen).then(() => toast(t('an.fenCopied'), 'success'))}
              data-testid="copy-fen"
            >
              <Icon name="copy" size={18} /> FEN
            </button>
            <button
              className="btn"
              onClick={() => void api().files.copyText(pgn()).then(() => toast(t('play.copied'), 'success'))}
              data-testid="copy-pgn"
            >
              <Icon name="copy" size={18} /> PGN
            </button>
            <button className="btn" onClick={() => replaceTree(createTree(), {})} data-testid="analysis-reset">
              <Icon name="plus" size={18} /> {t('an.newBoard')}
            </button>
            <button
              className="btn"
              onClick={() =>
                void api().files.saveText({ defaultName: `analiz-${pgnDate().replace(/\./g, '-')}.pgn`, content: pgn() })
              }
            >
              <Icon name="download" size={18} /> {t('play.savePgn')}
            </button>
          </div>
        </div>
      </aside>

      {loadOpen && (
        <Modal title={t('an.loadTitle')} onClose={() => setLoadOpen(false)} className="load-modal">
          <p className="muted small">{t('an.loadHelp')}</p>
          <textarea
            className="input textarea mono"
            rows={8}
            value={loadText}
            onChange={(e) => setLoadText(e.target.value)}
            placeholder={'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1\n\n1. e4 e5 2. Nf3 …'}
            data-testid="load-text"
            autoFocus
          />
          {loadError && (
            <p className="neg small" data-testid="load-error">
              {loadError}
            </p>
          )}
          <div className="row gap end">
            <button className="btn" onClick={loadFen} disabled={!loadText.trim()} data-testid="load-fen">
              {t('an.loadFen')}
            </button>
            <button className="btn primary" onClick={loadPgn} disabled={!loadText.trim()} data-testid="load-pgn">
              {t('an.loadPgn')}
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}

