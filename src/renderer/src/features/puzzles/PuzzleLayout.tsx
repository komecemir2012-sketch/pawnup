import { Link } from 'react-router-dom'
import { motifThemes, solutionSan, type PuzzleRecord } from '@shared/puzzles'
import { Board } from '@/components/Board'
import { Icon } from '@/components/Icon'
import { useLang, useT, type TFunction } from '@/i18n'
import { useBoardSize } from '@/features/play/hooks'
import { openingName, themeDesc, themeName } from './themes'
import type { Solver } from './useSolver'

const TURN_BAR_H = 52

/** Bulmaca ekranlarının ortak düzeni: solda tahta, sağda panel. */
export function PuzzleLayout({
  solver,
  children,
  testId
}: {
  solver: Solver
  children: React.ReactNode
  testId?: string
}): React.JSX.Element {
  const t = useT()
  const [colRef, size] = useBoardSize(0, TURN_BAR_H + 40)
  const userColor = solver.setup?.userColor ?? 'w'
  return (
    <div
      className="play-screen puzzle-screen"
      data-testid={testId}
      data-puzzle-id={solver.puzzle?.id ?? ''}
      data-phase={solver.phase}
      data-step={solver.step}
    >
      <div className="board-column" ref={colRef}>
        <div className="board-stack" style={{ width: size }}>
          <div className={`puzzle-turn ${solver.phase === 'done' ? (solver.failed ? 'wrong' : 'correct') : (solver.feedback ?? '')}`} data-testid="puzzle-turn">
            <span className={`turn-dot ${userColor === 'w' ? 'white' : 'black'}`} />
            <span>
              {!solver.setup
                ? t('puz.loading')
                : solver.phase === 'done'
                  ? t(solver.failed ? 'puz.failed' : 'puz.solved')
                  : t(userColor === 'w' ? 'puz.turnW' : 'puz.turnB')}
            </span>
          </div>
          <Board
            size={size}
            fen={solver.fen}
            orientation={solver.orientation}
            turnColor={solver.turnColor}
            movableColor={solver.movableColor}
            dests={solver.dests}
            lastMove={solver.lastMove}
            check={solver.check}
            onMove={(from, to, promo) => solver.onMove(from, to, promo)}
            autoShapes={solver.autoShapes}
          />
        </div>
      </div>
      <aside className="side-panel puzzle-panel">{children}</aside>
    </div>
  )
}

export function PanelHead({ title, right }: { title: string; right?: React.ReactNode }): React.JSX.Element {
  const t = useT()
  return (
    <div className="panel-head puzzle-head">
      <Link to="/puzzles" className="icon-btn" title={t('puz.back')} data-testid="puzzle-back">
        <Icon name="prev" size={18} />
      </Link>
      <h2 className="grow">{title}</h2>
      {right}
    </div>
  )
}

/** Durum kutusu + ipucu / çözümü göster düğmeleri. */
export function SolverStatus({ solver, rated }: { solver: Solver; rated: boolean }): React.JSX.Element {
  const t = useT()
  const lang = useLang()
  const s = solver
  let cls = ''
  let text: string
  if (s.phase === 'done') {
    if (!s.failed) {
      cls = 'ok'
      text = t('puz.solved')
    } else if (!s.revealed && s.feedback === 'correct') {
      cls = 'warn'
      text = t('puz.solvedAfterFail')
    } else {
      cls = 'bad'
      text = t('puz.failed')
    }
  } else if (s.feedback === 'wrong') {
    cls = 'bad'
    text = t('puz.wrong')
  } else if (s.feedback === 'correct') {
    cls = 'ok'
    text = t('puz.correct')
  } else if (s.phase === 'play' || s.phase === 'busy') {
    text = t(s.setup?.userColor === 'w' ? 'puz.turnW' : 'puz.turnB')
  } else text = t('puz.loading')

  const motifs = s.puzzle ? motifThemes(s.puzzle.themes) : []
  const hintThemes = (motifs.length ? motifs : (s.puzzle?.themes ?? []).slice(0, 1)).map((k) => themeName(k, lang))
  const active = s.phase === 'play' || s.phase === 'busy'

  return (
    <div className="solver-status">
      <div className={`status-box ${cls}`} data-testid="puzzle-status">
        {cls === 'ok' && <Icon name="check" size={20} />}
        {cls === 'bad' && <Icon name="close" size={20} />}
        <span>{text}</span>
      </div>
      {s.hintLevel > 0 && s.phase !== 'done' && (
        <div className="hint-box" data-testid="hint-box">
          <div>{hintThemes.length > 0 ? t('puz.hintTheme', { themes: hintThemes.join(', ') }) : t('puz.hintGeneric')}</div>
          {s.hintLevel >= 2 && <div>{t(s.hintLevel >= 3 ? 'puz.hintMove' : 'puz.hintPiece')}</div>}
        </div>
      )}
      {active && (
        <div className="row gap">
          <button
            className="btn grow"
            onClick={s.hint}
            disabled={s.phase !== 'play' || s.hintLevel >= 3}
            title={rated ? t('puz.hintNoRating') : undefined}
            data-testid="puzzle-hint"
          >
            <Icon name="hint" size={18} /> {t('puz.hint')} {s.hintLevel > 0 ? `(${s.hintLevel}/3)` : ''}
          </button>
          <button className="btn grow" onClick={s.showSolution} data-testid="puzzle-solution">
            <Icon name="flag" size={18} /> {t('puz.showSolution')}
          </button>
        </div>
      )}
      {active && rated && s.hintLevel === 0 && <p className="muted small">{t('puz.hintNoRating')}</p>}
    </div>
  )
}

/** Çözüm sonrası kısa açıklama: çözüm satırı, temalar, puan, kaynak. */
export function PuzzleExplanation({ puzzle }: { puzzle: PuzzleRecord }): React.JSX.Element {
  const t = useT()
  const lang = useLang()
  const motifs = motifThemes(puzzle.themes)
  const shown = motifs.length ? motifs : puzzle.themes.slice(0, 2)
  return (
    <div className="puzzle-explain" data-testid="puzzle-explain">
      <div className="explain-row">
        <span className="muted small">{t('puz.solution')}</span>
        <strong className="mono" data-testid="puzzle-solution-line">
          {solutionSan(puzzle)}
        </strong>
      </div>
      <ul className="theme-explain">
        {shown.map((k) => (
          <li key={k}>
            <strong>{themeName(k, lang)}</strong>
            {themeDesc(k, lang) && <span> — {themeDesc(k, lang)}</span>}
          </li>
        ))}
      </ul>
      <div className="muted small">
        {t('puz.puzzleRating', { n: puzzle.rating })}
        {puzzle.openings[0] ? ` · ${openingName(puzzle.openings[0])}` : ''}
      </div>
      <div className="muted small">{t('puz.source', { id: puzzle.id })}</div>
    </div>
  )
}

/** "3 gün sonra" gibi göreli zaman */
export function formatWhen(ts: number, now: number, t: TFunction): string {
  const diff = Math.max(0, ts - now)
  const min = Math.round(diff / 60_000)
  if (min < 60) return t('puz.when.minutes', { n: Math.max(1, min) })
  const h = Math.round(min / 60)
  if (h < 24) return t('puz.when.hours', { n: h })
  return t('puz.when.days', { n: Math.round(h / 24) })
}

export function RatingDelta({ delta }: { delta: number }): React.JSX.Element {
  const d = Math.round(delta)
  return <span className={d >= 0 ? 'pos' : 'neg'}>{d >= 0 ? `+${d}` : d}</span>
}

/** Bulmaca veritabanı yoksa gösterilen bilgi kartı */
export function NoPuzzleData(): React.JSX.Element {
  const t = useT()
  return (
    <div className="page">
      <div className="card coming" data-testid="puzzles-nodata">
        <Icon name="puzzle" size={40} />
        <h2>{t('puz.noData')}</h2>
        <p className="muted">{t('puz.noDataHelp')}</p>
      </div>
    </div>
  )
}
