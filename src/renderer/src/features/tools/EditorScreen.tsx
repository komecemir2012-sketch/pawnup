import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  boardFromFen,
  castlingFromFen,
  editorFen,
  EMPTY_FEN,
  positionProblem,
  START_FEN,
  type CastlingFlags,
  type EditorBoard
} from '@shared/tools'
import { Icon } from '@/components/Icon'
import { useBoardSize } from '@/features/play/hooks'
import { usePlay } from '@/features/play/playStore'
import { useSetup } from '@/features/play/setupStore'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { ROLE_OF } from '@/lib/pieceSets'
import { toast } from '@/store/toast'
import { SquareGrid } from './SquareGrid'

const PALETTE = ['K', 'Q', 'R', 'B', 'N', 'P', 'k', 'q', 'r', 'b', 'n', 'p']
const ALL_CASTLING: CastlingFlags = { K: true, Q: true, k: true, q: true }

/** Tahta editörü: taş yerleştir, sırayı ve rok haklarını seç; pozisyonu analiz et ya da bota karşı oyna. */
export function EditorScreen(): React.JSX.Element {
  const t = useT()
  const nav = useNavigate()
  const [board, setBoard] = useState<EditorBoard>(() => boardFromFen(START_FEN))
  const [turn, setTurn] = useState<'w' | 'b'>('w')
  const [castling, setCastling] = useState<CastlingFlags>(ALL_CASTLING)
  const [tool, setTool] = useState<string>('P') // taş harfi ya da 'x' (sil)
  const [orientation, setOrientation] = useState<'white' | 'black'>('white')
  const [fenText, setFenText] = useState('')

  const fen = useMemo(() => editorFen(board, turn, castling), [board, turn, castling])
  const problem = useMemo(() => positionProblem(fen), [fen])

  const onSquare = (sq: string): void => {
    setBoard((b) => {
      const next = { ...b }
      if (tool === 'x' || next[sq] === tool) delete next[sq]
      else next[sq] = tool
      return next
    })
  }

  const load = (text: string): boolean => {
    const f = text.trim()
    const parts = f.split(/\s+/)
    if (parts[0].split('/').length !== 8) return false
    setBoard(boardFromFen(f))
    setTurn(parts[1] === 'b' ? 'b' : 'w')
    setCastling(parts[2] ? castlingFromFen(f) : ALL_CASTLING)
    return true
  }

  const playBot = (): void => {
    useSetup.getState().update({ mode: 'bot', fenEnabled: true, fen })
    if (usePlay.getState().status !== 'idle') usePlay.getState().reset()
    nav('/play')
  }

  const [colRef, size] = useBoardSize(0, 40)

  return (
    <div className="play-screen tool-screen" data-testid="editor-screen" data-fen={fen} data-problem={problem ?? ''}>
      <div className="board-column" ref={colRef}>
        <SquareGrid size={size} orientation={orientation} pieces={board} coords onSquare={onSquare} />
      </div>
      <aside className="side-panel">
        <div className="panel lesson-panel">
          <div className="puzzle-head">
            <Link to="/tools" className="icon-btn" data-testid="tool-back">
              <Icon name="prev" size={18} />
            </Link>
            <h2 className="grow">{t('tool.editor')}</h2>
          </div>
          <div className="panel-body">
            <p className="muted small">{t('ed.palette')}</p>
            <div className="palette">
              {PALETTE.map((p) => (
                <button key={p} className={`palette-btn ${tool === p ? 'active' : ''}`} onClick={() => setTool(p)} data-testid={`pal-${p}`}>
                  <span className={`pc ${ROLE_OF[p.toLowerCase()]} ${p === p.toUpperCase() ? 'white' : 'black'}`} />
                </button>
              ))}
              <button className={`palette-btn ${tool === 'x' ? 'active' : ''}`} onClick={() => setTool('x')} data-testid="pal-x" title={t('ed.erase')}>
                <Icon name="close" size={20} />
              </button>
            </div>

            <div className="setting-row">
              <span>{t('ed.turn')}</span>
              <div className="segmented small">
                <button className={turn === 'w' ? 'active' : ''} onClick={() => setTurn('w')} data-testid="ed-turn-w">
                  {t('play.white')}
                </button>
                <button className={turn === 'b' ? 'active' : ''} onClick={() => setTurn('b')} data-testid="ed-turn-b">
                  {t('play.black')}
                </button>
              </div>
            </div>
            <div className="setting-row">
              <span>{t('ed.castling')}</span>
              <div className="row gap">
                {(['K', 'Q', 'k', 'q'] as const).map((c) => (
                  <label key={c} className="check-row tight">
                    <input type="checkbox" checked={castling[c]} onChange={(e) => setCastling({ ...castling, [c]: e.target.checked })} data-testid={`ed-castle-${c}`} />
                    <span className="mono">{c === 'K' ? 'O-O' : c === 'Q' ? 'O-O-O' : c === 'k' ? 'o-o' : 'o-o-o'}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="row gap wrap">
              <button className="btn small" onClick={() => load(START_FEN)} data-testid="ed-start">
                {t('ed.start')}
              </button>
              <button className="btn small" onClick={() => load(EMPTY_FEN)} data-testid="ed-clear">
                {t('ed.clear')}
              </button>
              <button className="btn small" onClick={() => setOrientation(orientation === 'white' ? 'black' : 'white')} data-testid="ed-flip">
                <Icon name="flip" size={16} /> {t('ed.flip')}
              </button>
            </div>

            <label className="field">
              <span>{t('ed.fen')}</span>
              <input className="input mono small" value={fen} readOnly onFocus={(e) => e.target.select()} data-testid="ed-fen" />
            </label>
            <div className="row gap">
              <input
                className="input mono small grow"
                placeholder={t('ed.loadFen')}
                value={fenText}
                onChange={(e) => setFenText(e.target.value)}
                spellCheck={false}
                data-testid="ed-fen-input"
              />
              <button
                className="btn small"
                onClick={() => {
                  if (load(fenText)) setFenText('')
                  else toast(t('ed.badFen'), 'error')
                }}
                data-testid="ed-fen-load"
              >
                {t('ed.loadFen')}
              </button>
              <button
                className="btn small"
                onClick={() => {
                  void api().files.copyText(fen)
                  toast(t('ed.copied'), 'success')
                }}
                data-testid="ed-copy"
              >
                <Icon name="copy" size={16} />
              </button>
            </div>

            <div className={`status-box ${problem && problem !== 'over' ? 'bad' : problem ? 'warn' : 'ok'}`} data-testid="ed-status">
              {problem ? t(`ed.p.${problem}`) : t('ed.ok')}
            </div>
            <div className="row gap wrap">
              <button
                className="btn primary"
                disabled={!!problem && problem !== 'over'}
                onClick={() => nav(`/analysis?fen=${encodeURIComponent(fen)}`)}
                data-testid="ed-analyse"
              >
                <Icon name="analysis" size={18} /> {t('ed.analyse')}
              </button>
              <button className="btn" disabled={!!problem} onClick={playBot} data-testid="ed-play">
                <Icon name="bot" size={18} /> {t('ed.playBot')}
              </button>
            </div>
          </div>
        </div>
      </aside>
    </div>
  )
}
