import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import type { GameMode, GamePage, GameRecord, GameResult } from '@shared/api'
import { openingName } from '@shared/openings'
import { Icon } from '@/components/Icon'
import { ConfirmDialog, Modal } from '@/components/Modal'
import { useReviewQueue } from '@/features/review/reviewQueue'
import { useLang, useT, type TKey } from '@/i18n'
import { api } from '@/lib/api'
import { toast } from '@/store/toast'
import { prepareImport } from './importPgn'

const PAGE = 50
const IMPORT_PREFS_KEY = 'lib.import'

interface ImportPrefs {
  myName: string
  review: boolean
}

/** PGN kütüphanesi: oynanan, içe aktarılan ve analiz tahtasından kaydedilen tüm oyunlar. */
export function LibraryScreen(): React.JSX.Element {
  const t = useT()
  const lang = useLang()
  const nav = useNavigate()
  const jobs = useReviewQueue((s) => s.jobs)
  const finished = useReviewQueue((s) => s.finished)
  const request = useReviewQueue((s) => s.request)

  const [search, setSearch] = useState('')
  const [mode, setMode] = useState<GameMode | ''>('')
  const [result, setResult] = useState<GameResult | ''>('')
  const [tag, setTag] = useState('')
  const [reviewed, setReviewed] = useState<'' | 'yes' | 'no'>('')
  const [page, setPage] = useState<GamePage>({ items: [], total: 0, tags: [] })
  const [limit, setLimit] = useState(PAGE)
  const [params] = useSearchParams()
  const [pasteOpen, setPasteOpen] = useState(params.get('import') === '1')
  // içe aktarma tercihleri (kalıcı): PGN'deki adın ve içe aktarınca incelemeye alma
  const [importPrefs, setImportPrefs] = useState<ImportPrefs>({ myName: '', review: false })
  const [pasteText, setPasteText] = useState('')
  const [tagEdit, setTagEdit] = useState<GameRecord | null>(null)
  const [tagText, setTagText] = useState('')
  const [toDelete, setToDelete] = useState<GameRecord | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const query = useCallback(
    () => ({
      search,
      mode: mode || null,
      result: result || null,
      tag: tag || null,
      reviewed: reviewed === '' ? null : reviewed === 'yes'
    }),
    [search, mode, result, tag, reviewed]
  )

  const load = useCallback(async () => {
    setPage(await api().games.query({ ...query(), limit, offset: 0 }))
  }, [query, limit])

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => void load(), 150)
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [load, finished])

  useEffect(() => {
    void api()
      .store.get<ImportPrefs>(IMPORT_PREFS_KEY)
      .then((v) => v && setImportPrefs({ myName: typeof v.myName === 'string' ? v.myName : '', review: v.review === true }))
  }, [])
  const savePrefs = (p: ImportPrefs): void => {
    setImportPrefs(p)
    void api().store.set(IMPORT_PREFS_KEY, p)
  }

  const doImport = async (text: string): Promise<void> => {
    const prep = prepareImport(text, importPrefs.myName)
    if (prep.inputs.length === 0) {
      toast(prep.errors[0]?.message ?? t('lib.importNone'), 'error', 6000)
      return
    }
    const res = await api().games.importMany(prep.inputs)
    toast(t('lib.imported', { added: res.added, dup: res.duplicates, bad: prep.errors.length }), 'success', 6000)
    if (importPrefs.review && res.ids.length > 0) {
      for (const id of res.ids) request(id)
      toast(t('lib.queued', { n: res.ids.length }), 'info')
    }
    await load()
  }

  const importFile = async (): Promise<void> => {
    const file = await api().files.openText([{ name: 'PGN', extensions: ['pgn', 'txt'] }])
    if (file) await doImport(file.content)
  }

  const exportAll = async (): Promise<void> => {
    const all = await api().games.query({ ...query(), limit: 1000, offset: 0 })
    if (all.items.length === 0) return
    const text = all.items
      .slice()
      .reverse()
      .map((g) => g.pgn.trim())
      .join('\n\n')
    const saved = await api().files.saveText({ defaultName: `hamle-kutuphane-${all.items.length}.pgn`, content: text + '\n' })
    if (saved) toast(t('lib.exported', { n: all.items.length }), 'success')
  }

  const resultCls = (g: GameRecord): string => {
    if (g.result === '1/2-1/2' || g.result === '*' || !g.userColor) return 'draw'
    return (g.result === '1-0') === (g.userColor === 'w') ? 'win' : 'loss'
  }

  return (
    <div className="page library" data-testid="library-screen">
      <header className="page-head">
        <div>
          <h1>{t('nav.library')}</h1>
          <p className="muted">{t('lib.subtitle', { n: page.total })}</p>
        </div>
        <div className="row gap">
          <button className="btn" onClick={() => void importFile()} data-testid="lib-import-file">
            <Icon name="download" size={18} /> {t('lib.importFile')}
          </button>
          <button className="btn" onClick={() => setPasteOpen(true)} data-testid="lib-import-paste">
            <Icon name="copy" size={18} /> {t('lib.paste')}
          </button>
          <button className="btn" onClick={() => void exportAll()} disabled={page.total === 0} data-testid="lib-export">
            <Icon name="download" size={18} /> {t('lib.export')}
          </button>
        </div>
      </header>

      <div className="lib-filters">
        <input
          className="input grow"
          placeholder={t('lib.search')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          data-testid="lib-search"
        />
        <select className="input" value={mode} onChange={(e) => setMode(e.target.value as GameMode | '')} data-testid="lib-mode">
          <option value="">{t('lib.allSources')}</option>
          {(['bot', 'friend', 'import', 'analysis'] as GameMode[]).map((m) => (
            <option key={m} value={m}>
              {t(`lib.mode.${m}` as TKey)}
            </option>
          ))}
        </select>
        <select className="input" value={result} onChange={(e) => setResult(e.target.value as GameResult | '')} data-testid="lib-result">
          <option value="">{t('lib.allResults')}</option>
          {(['1-0', '0-1', '1/2-1/2', '*'] as GameResult[]).map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
        <select className="input" value={reviewed} onChange={(e) => setReviewed(e.target.value as '' | 'yes' | 'no')} data-testid="lib-reviewed">
          <option value="">{t('lib.allReviews')}</option>
          <option value="yes">{t('lib.reviewed')}</option>
          <option value="no">{t('lib.notReviewed')}</option>
        </select>
        {page.tags.length > 0 && (
          <select className="input" value={tag} onChange={(e) => setTag(e.target.value)} data-testid="lib-tag">
            <option value="">{t('lib.allTags')}</option>
            {page.tags.map((x) => (
              <option key={x} value={x}>
                #{x}
              </option>
            ))}
          </select>
        )}
      </div>

      {page.items.length === 0 ? (
        <div className="card center" data-testid="lib-empty">
          <p className="muted">{page.total === 0 && !search && !mode && !result && !tag ? t('lib.empty') : t('lib.noMatch')}</p>
        </div>
      ) : (
        <div className="lib-list" data-testid="lib-list">
          {page.items.map((g) => {
            const job = jobs[g.id]
            const pct = job && job.total > 0 ? Math.round((job.done / job.total) * 100) : 0
            return (
              <div className="lib-row" key={g.id} data-testid={`lib-row-${g.id}`}>
                <span className={`result-dot ${resultCls(g)}`}>{g.result === '1/2-1/2' ? '½' : g.result}</span>
                <div className="grow lib-main">
                  <div className="lib-players">
                    <strong>{g.white}</strong> – <strong>{g.black}</strong>
                    <span className="badge">{t(`lib.mode.${g.mode}` as TKey)}</span>
                    {(g.tags ?? []).map((x) => (
                      <span className="chip tiny" key={x}>
                        #{x}
                      </span>
                    ))}
                  </div>
                  <div className="muted small">
                    {[
                      g.date ?? new Date(g.createdAt).toLocaleDateString(lang === 'tr' ? 'tr-TR' : 'en-US'),
                      g.event,
                      g.opening ? `${g.eco ?? ''} ${openingName(g.opening, lang)}`.trim() : null,
                      t('lib.plies', { n: Math.ceil(g.plies / 2) })
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                </div>
                <div className="lib-acc">
                  {g.accuracy ? (
                    <span className="mono small" title={t('rev.accuracy')} data-testid={`lib-acc-${g.id}`}>
                      {g.accuracy.w.toFixed(0)} / {g.accuracy.b.toFixed(0)}
                    </span>
                  ) : job ? (
                    <span className="mono small muted">%{pct}</span>
                  ) : (
                    <button className="btn small ghost" onClick={() => request(g.id)} data-testid={`lib-analyze-bg-${g.id}`}>
                      {t('lib.analyze')}
                    </button>
                  )}
                </div>
                <div className="row gap">
                  <button className="icon-btn" title={t('play.review')} onClick={() => nav(`/review/${g.id}`)} data-testid={`lib-review-${g.id}`}>
                    <Icon name="target" />
                  </button>
                  <button className="icon-btn" title={t('nav.analysis')} onClick={() => nav(`/analysis?game=${g.id}`)} data-testid={`lib-board-${g.id}`}>
                    <Icon name="analysis" />
                  </button>
                  <button
                    className="icon-btn"
                    title={t('lib.tags')}
                    onClick={() => {
                      setTagEdit(g)
                      setTagText((g.tags ?? []).join(', '))
                    }}
                    data-testid={`lib-tags-${g.id}`}
                  >
                    <Icon name="flag" />
                  </button>
                  <button className="icon-btn" title={t('lib.delete')} onClick={() => setToDelete(g)} data-testid={`lib-delete-${g.id}`}>
                    <Icon name="close" />
                  </button>
                </div>
              </div>
            )
          })}
          {page.items.length < page.total && (
            <button className="btn" onClick={() => setLimit((l) => l + PAGE)} data-testid="lib-more">
              {t('lib.more', { n: page.total - page.items.length })}
            </button>
          )}
        </div>
      )}

      {pasteOpen && (
        <Modal title={t('lib.pasteTitle')} onClose={() => setPasteOpen(false)} className="load-modal">
          <p className="muted small">{t('lib.pasteHelp')}</p>
          <div className="import-options">
            <label className="field" style={{ margin: 0 }}>
              <span>{t('lib.myName')}</span>
              <input
                value={importPrefs.myName}
                maxLength={60}
                onChange={(e) => savePrefs({ ...importPrefs, myName: e.target.value })}
                data-testid="lib-my-name"
              />
            </label>
            <button className="btn" onClick={() => { setPasteOpen(false); void importFile() }} data-testid="lib-modal-file">
              <Icon name="upload" size={16} /> {t('lib.importFile')}
            </button>
          </div>
          <p className="muted small" style={{ margin: '4px 0 8px' }}>{t('lib.myNameHint')}</p>
          <label className="row gap small" style={{ marginBottom: 10 }}>
            <input
              type="checkbox"
              checked={importPrefs.review}
              onChange={(e) => savePrefs({ ...importPrefs, review: e.target.checked })}
              data-testid="lib-review-after"
            />
            {t('lib.reviewAfter')}
          </label>
          <textarea
            className="input textarea mono"
            rows={10}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            data-testid="lib-paste-text"
            autoFocus
          />
          <div className="row gap end">
            <button
              className="btn primary"
              disabled={!pasteText.trim()}
              onClick={() => {
                const text = pasteText
                setPasteOpen(false)
                setPasteText('')
                void doImport(text)
              }}
              data-testid="lib-paste-import"
            >
              {t('lib.import')}
            </button>
          </div>
        </Modal>
      )}

      {tagEdit && (
        <Modal title={t('lib.tags')} onClose={() => setTagEdit(null)}>
          <p className="muted small">{t('lib.tagsHelp')}</p>
          <input className="input" value={tagText} onChange={(e) => setTagText(e.target.value)} data-testid="lib-tags-input" autoFocus />
          <div className="row gap end">
            <button
              className="btn primary"
              onClick={() => {
                const tags = tagText
                  .split(',')
                  .map((x) => x.trim().replace(/^#/, ''))
                  .filter(Boolean)
                const id = tagEdit.id
                setTagEdit(null)
                void api()
                  .games.setTags(id, tags)
                  .then(() => load())
              }}
              data-testid="lib-tags-save"
            >
              {t('lib.save')}
            </button>
          </div>
        </Modal>
      )}

      {toDelete && (
        <ConfirmDialog
          text={t('lib.confirmDelete', { white: toDelete.white, black: toDelete.black })}
          confirmLabel={t('lib.delete')}
          cancelLabel={t('common.cancel')}
          danger
          onCancel={() => setToDelete(null)}
          onConfirm={() => {
            const id = toDelete.id
            setToDelete(null)
            void api()
              .games.remove(id)
              .then(() => load())
          }}
        />
      )}
    </div>
  )
}
