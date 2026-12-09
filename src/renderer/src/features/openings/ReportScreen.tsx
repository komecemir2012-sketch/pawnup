import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { GameRecord, Repertoire } from '@shared/api'
import type { MoveTree } from '@shared/moveTree'
import { openingName } from '@shared/openings'
import { findDeviation, treeFromPgn, type Deviation } from '@shared/repertoire'
import { Icon } from '@/components/Icon'
import { lineOf } from '@/features/review/line'
import { userColorOf } from '@/features/review/reviewQueue'
import { useLang, useT } from '@/i18n'
import { api } from '@/lib/api'
import { numbered } from './explorerIndex'
import { fmtSan } from '@/lib/notation'

interface GameRow {
  game: GameRecord
  color: 'w' | 'b'
  rep: Repertoire | null
  dev: Deviation | null
  /** Sapmaya kadar oynanan hamleler (UCI) — repertuvarda o noktaya gitmek için */
  path: string[]
  sans: string[]
}

interface OpeningRow {
  key: string
  eco: string
  name: string
  games: number
  wins: number
  draws: number
  losses: number
  accSum: number
  accN: number
}

const score = (g: GameRecord, color: 'w' | 'b'): number | null => {
  if (g.result === '1/2-1/2') return 0.5
  if (g.result === '1-0') return color === 'w' ? 1 : 0
  if (g.result === '0-1') return color === 'b' ? 1 : 0
  return null
}

/** Açılış hata raporu: oyunlarda repertuvardan çıkılan nokta ve açılışa göre sonuçlar. */
export function ReportScreen(): React.JSX.Element {
  const t = useT()
  const lang = useLang()
  const nav = useNavigate()
  const [rows, setRows] = useState<GameRow[] | null>(null)

  useEffect(() => {
    void (async () => {
      const [page, reps] = await Promise.all([api().games.query({ limit: 400 }), api().repertoires.list()])
      const trees = new Map<number, MoveTree>()
      for (const r of reps) trees.set(r.id, treeFromPgn(r.pgn).tree)
      const out: GameRow[] = []
      for (const game of page.items) {
        const color = userColorOf(game)
        if (!color || game.startFen) continue
        let line
        try {
          line = lineOf(game.pgn)
        } catch {
          continue
        }
        if (line.sans.length < 2) continue
        // aynı renkteki repertuvarlardan oyunu en uzun süre takip edeni seç
        let best: { rep: Repertoire; dev: Deviation } | null = null
        for (const rep of reps.filter((r) => r.color === color)) {
          const dev = findDeviation(trees.get(rep.id)!, color, line.sans)
          if (!best || dev.ply > best.dev.ply) best = { rep, dev }
        }
        out.push({
          game,
          color,
          rep: best?.rep ?? null,
          dev: best?.dev ?? null,
          path: best ? line.moves.slice(0, best.dev.ply) : [],
          sans: line.sans
        })
      }
      setRows(out)
    })()
  }, [])

  const openings = useMemo<OpeningRow[]>(() => {
    const map = new Map<string, OpeningRow>()
    for (const r of rows ?? []) {
      const sc = score(r.game, r.color)
      if (sc === null) continue
      const name = r.game.opening ?? t('op.unknownOpening')
      // ana açılış adı: ":" öncesi (varyantlar birleşir)
      const base = name.split(':')[0].trim()
      const key = `${r.color}|${base}`
      const row = map.get(key) ?? { key, eco: r.game.eco ?? '', name: base, games: 0, wins: 0, draws: 0, losses: 0, accSum: 0, accN: 0 }
      row.games++
      if (sc === 1) row.wins++
      else if (sc === 0.5) row.draws++
      else row.losses++
      if (r.game.accuracy) {
        row.accSum += r.game.accuracy[r.color]
        row.accN++
      }
      map.set(key, row)
    }
    return [...map.values()].sort((a, b) => b.games - a.games)
  }, [rows, t])

  const mine = (rows ?? []).filter((r) => r.dev?.kind === 'me')
  const theirs = (rows ?? []).filter((r) => r.dev?.kind === 'opponent')
  const covered = (rows ?? []).filter((r) => r.dev && (r.dev.kind === 'end' || r.dev.kind === 'none')).length

  const devRow = (r: GameRow): React.JSX.Element => {
    const d = r.dev!
    const moveNo = Math.floor(d.ply / 2) + 1
    return (
      <div className="lib-row" key={r.game.id} data-testid={`dev-${r.game.id}`}>
        <span className={`color-dot ${r.color}`} />
        <div className="grow lib-main">
          <div className="lib-players">
            {r.game.white} – {r.game.black} <span className="badge">{r.game.result}</span>
          </div>
          <div className="small">
            {d.kind === 'me'
              ? t('op.devMe', { no: moveNo, played: d.played, expected: d.expected.join(', ') })
              : t('op.devOpponent', { no: moveNo, played: d.played })}
          </div>
          <div className="muted small mono">{fmtSan(numbered(r.sans.slice(0, d.ply + 1)))}</div>
        </div>
        <div className="row gap">
          <button
            className="btn small"
            onClick={() => nav(`/openings/rep/${r.rep!.id}?path=${r.path.join(',')}`)}
            title={r.rep!.name}
            data-testid={`dev-open-${r.game.id}`}
          >
            {t('op.openInRep')}
          </button>
          <button className="icon-btn" title={t('play.review')} onClick={() => nav(`/review/${r.game.id}`)}>
            <Icon name="analysis" size={18} />
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="page" data-testid="op-report-screen">
      <header className="page-head">
        <div>
          <h1>{t('op.report')}</h1>
          <p className="muted">{t('op.reportSubtitle')}</p>
        </div>
        <Link className="btn" to="/openings">
          <Icon name="prev" size={18} /> {t('nav.openings')}
        </Link>
      </header>

      {rows && rows.length === 0 && (
        <div className="card center" data-testid="report-empty">
          <p className="muted">{t('op.reportEmpty')}</p>
        </div>
      )}

      {rows && rows.length > 0 && (
        <>
          <div className="grid-3">
            <div className="card stat">
              <div className="stat-label">{t('op.repGames')}</div>
              <div className="stat-value" data-testid="report-games">
                {rows.length}
              </div>
            </div>
            <div className="card stat">
              <div className="stat-label">{t('op.devMineCount')}</div>
              <div className="stat-value" data-testid="report-mine">
                {mine.length}
              </div>
            </div>
            <div className="card stat">
              <div className="stat-label">{t('op.coveredCount')}</div>
              <div className="stat-value">{covered}</div>
            </div>
          </div>

          <h2 className="section-title">{t('op.devMineTitle')}</h2>
          {mine.length === 0 ? <p className="muted">{t('op.devMineNone')}</p> : <div className="lib-list">{mine.map(devRow)}</div>}

          <h2 className="section-title">{t('op.devTheirsTitle')}</h2>
          {theirs.length === 0 ? <p className="muted">{t('op.devTheirsNone')}</p> : <div className="lib-list">{theirs.slice(0, 30).map(devRow)}</div>}

          <h2 className="section-title">{t('op.byOpening')}</h2>
          <table className="data-table" data-testid="report-openings">
            <thead>
              <tr>
                <th>{t('op.opening')}</th>
                <th>{t('op.color')}</th>
                <th>{t('op.games')}</th>
                <th>+ / = / −</th>
                <th>{t('op.scorePct')}</th>
                <th>{t('rev.accuracy')}</th>
              </tr>
            </thead>
            <tbody>
              {openings.map((o) => (
                <tr key={o.key}>
                  <td>
                    <span className="eco">{o.eco}</span> {openingName(o.name, lang)}
                  </td>
                  <td>
                    <span className={`color-dot ${o.key[0]}`} />
                  </td>
                  <td>{o.games}</td>
                  <td className="mono">
                    {o.wins} / {o.draws} / {o.losses}
                  </td>
                  <td>%{Math.round(((o.wins + o.draws / 2) / o.games) * 100)}</td>
                  <td>{o.accN ? `%${(o.accSum / o.accN).toFixed(0)}` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  )
}
