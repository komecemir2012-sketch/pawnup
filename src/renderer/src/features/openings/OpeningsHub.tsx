import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { Repertoire } from '@shared/api'
import { REPERTOIRE_PACKS } from '@shared/data/repertoirePacks'
import { createTree } from '@shared/moveTree'
import { repertoireToPgn, repLines, repStats, treeFromPgn } from '@shared/repertoire'
import { Icon } from '@/components/Icon'
import { Modal } from '@/components/Modal'
import { tc, useT } from '@/i18n'
import { api } from '@/lib/api'
import { toast } from '@/store/toast'
import { CourseLibrary } from './CourseLibrary'
import { addPack, deckOf } from './repStore'

interface Row {
  rep: Repertoire
  lines: number
  moves: number
  due: number
  learned: number
  total: number
}

/** Açılışlar ana sayfası: repertuvarlarım, hazır paketler, ECO gezgini ve hata raporu. */
export function OpeningsHub(): React.JSX.Element {
  const t = useT()
  const nav = useNavigate()
  const [rows, setRows] = useState<Row[] | null>(null)
  const [newOpen, setNewOpen] = useState(false)
  const [name, setName] = useState('')
  const [color, setColor] = useState<'w' | 'b'>('w')
  const [pgnText, setPgnText] = useState('')

  const load = useCallback(async () => {
    const reps = await api().repertoires.list()
    const out: Row[] = []
    for (const rep of reps) {
      const { tree } = treeFromPgn(rep.pgn)
      const st = repStats(tree, rep.color)
      const c = await api().srs.counts(deckOf(rep.id))
      const keys = new Set(repLines(tree).map((l) => l.key))
      const cards = (await api().srs.cards(deckOf(rep.id))).filter((x) => keys.has(x.ref))
      const now = Date.now()
      out.push({
        rep,
        lines: st.lines,
        moves: st.userMoves,
        due: cards.filter((x) => x.dueAt <= now).length + (st.lines - cards.length),
        learned: c.learned,
        total: cards.length
      })
    }
    setRows(out)
  }, [])
  useEffect(() => void load(), [load])

  const ownedPacks = new Set((rows ?? []).map((r) => r.rep.packId).filter(Boolean))
  const ownedCourses = new Map<string, number>()
  for (const r of rows ?? []) if (r.rep.packId && !ownedCourses.has(r.rep.packId)) ownedCourses.set(r.rep.packId, r.rep.id)

  const create = async (): Promise<void> => {
    const nm = name.trim() || t('op.newDefaultName')
    let tree = createTree()
    if (pgnText.trim()) {
      const res = treeFromPgn(pgnText)
      if (res.games === 0) {
        toast(res.errors[0] ?? t('op.importNone'), 'error')
        return
      }
      tree = res.tree
    }
    const id = await api().repertoires.create({ name: nm, color, pgn: repertoireToPgn(tree, nm, color) })
    setNewOpen(false)
    setName('')
    setPgnText('')
    nav(`/openings/rep/${id}`)
  }

  const importFile = async (): Promise<void> => {
    const f = await api().files.openText([{ name: 'PGN', extensions: ['pgn', 'txt'] }])
    if (f) {
      setPgnText(f.content)
      if (!name.trim()) setName(f.name.replace(/\.(pgn|txt)$/i, ''))
    }
  }

  return (
    <div className="page" data-testid="openings-hub">
      <header className="page-head">
        <div>
          <h1>{t('nav.openings')}</h1>
          <p className="muted">{t('op.subtitle')}</p>
        </div>
        <div className="row gap">
          <Link className="btn" to="/openings/explorer" data-testid="op-explorer">
            <Icon name="openings" size={18} /> {t('op.explorer')}
          </Link>
          <Link className="btn" to="/openings/report" data-testid="op-report">
            <Icon name="insights" size={18} /> {t('op.report')}
          </Link>
          <button className="btn primary" onClick={() => setNewOpen(true)} data-testid="op-new">
            <Icon name="plus" size={18} /> {t('op.new')}
          </button>
        </div>
      </header>

      <h2 className="section-title">{t('op.mine')}</h2>
      {rows && rows.length === 0 && (
        <div className="card center" data-testid="op-empty">
          <p className="muted">{t('op.mineEmpty')}</p>
        </div>
      )}
      <div className="mode-grid">
        {(rows ?? []).map((r) => (
          <button key={r.rep.id} className="card action rep-card" onClick={() => nav(`/openings/rep/${r.rep.id}`)} data-testid={`rep-${r.rep.id}`}>
            <span className={`color-dot ${r.rep.color}`} />
            <div className="grow">
              <div className="action-title">{tc(r.rep.name)}</div>
              <div className="muted small">{t('op.repStats', { lines: r.lines, moves: r.moves })}</div>
              <div className="muted small">{t('op.repProgress', { learned: r.learned, total: r.lines })}</div>
            </div>
            {r.due > 0 && <span className="badge">{t('op.dueLines', { n: r.due })}</span>}
          </button>
        ))}
      </div>

      <CourseLibrary owned={ownedCourses} ready={rows !== null} />

      <h2 className="section-title">{t('op.packs')}</h2>
      <div className="mode-grid">
        {REPERTOIRE_PACKS.map((p) => (
          <div key={p.id} className="card pack-card" data-testid={`pack-${p.id}`}>
            <div className="row gap">
              <span className={`color-dot ${p.color}`} />
              <strong className="grow">{tc(p.name)}</strong>
              <span className="chip tiny">{p.level}</span>
            </div>
            <p className="muted small">{tc(p.desc)}</p>
            <div className="row between">
              <span className="muted small">{t('op.packLines', { n: p.lines.length })}</span>
              {ownedPacks.has(p.id) ? (
                <span className="muted small">✓ {t('op.packAdded')}</span>
              ) : (
                <button
                  className="btn small primary"
                  onClick={() =>
                    void addPack(p.id).then((id) => {
                      if (id) nav(`/openings/rep/${id}`)
                    })
                  }
                  data-testid={`pack-add-${p.id}`}
                >
                  {t('op.packAdd')}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {newOpen && (
        <Modal title={t('op.new')} onClose={() => setNewOpen(false)} className="load-modal">
          <label className="field">
            <span>{t('op.name')}</span>
            <input className="input" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} data-testid="op-new-name" autoFocus />
          </label>
          <div className="setting-row">
            <span>{t('op.color')}</span>
            <div className="segmented small">
              <button className={color === 'w' ? 'active' : ''} onClick={() => setColor('w')} data-testid="op-new-white">
                {t('play.white')}
              </button>
              <button className={color === 'b' ? 'active' : ''} onClick={() => setColor('b')} data-testid="op-new-black">
                {t('play.black')}
              </button>
            </div>
          </div>
          <p className="muted small">{t('op.newPgnHelp')}</p>
          <textarea className="input textarea mono" value={pgnText} onChange={(e) => setPgnText(e.target.value)} spellCheck={false} data-testid="op-new-pgn" />
          <div className="row gap end">
            <button className="btn" onClick={() => void importFile()}>
              {t('lib.importFile')}
            </button>
            <button className="btn primary" onClick={() => void create()} data-testid="op-new-create">
              {t('op.create')}
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
