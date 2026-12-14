import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { create } from 'zustand'
import type { CloudStatus, TournamentDetail, TournamentInfo } from '@shared/cloud'
import { tournamentState, type TournamentState } from '@shared/tournament'
import { Icon } from '@/components/Icon'
import { UserAvatar } from '@/components/BotAvatar'
import { useT, type TKey } from '@/i18n'
import { api } from '@/lib/api'
import { useDisplayName } from './parts'

/** Turnuvadan açılan oyunlar: oyun bitince "Turnuvaya dön" düğmesi için (bellekte; uygulama kapanınca unutulur) */
export const useTournamentReturn = create<{ byGame: Record<string, string>; note(gameId: string, tournamentId: string): void }>((set) => ({
  byGame: {},
  note: (gameId, tournamentId) => set((s) => ({ byGame: { ...s.byGame, [gameId]: tournamentId } }))
}))

/** Biten turnuva oyununda turnuvaya dönüş düğmesi (oyun turnuvadan açılmadıysa hiçbir şey göstermez) */
export function TournamentReturnButton({ gameId }: { gameId: string }): React.JSX.Element | null {
  const t = useT()
  const tid = useTournamentReturn((s) => s.byGame[gameId])
  if (!tid) return null
  return (
    <Link className="btn primary" to={`/online/tournament/${tid}`} data-testid="tour-back">
      <Icon name="trophy" size={16} /> {t('tour.back')}
    </Link>
  )
}

/** Kalan süre: 1 saatten azsa dd:ss, değilse s:dd:ss */
export function fmtLeft(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  const two = (x: number): string => String(x).padStart(2, '0')
  return h > 0 ? `${h}:${two(m)}:${two(sec)}` : `${two(m)}:${two(sec)}`
}

/** Saniyede bir yenilenen saat (geri sayım için) */
function useNow(ms = 1000): number {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(id)
  }, [ms])
  return now
}

function StateBadge({ state }: { state: TournamentState }): React.JSX.Element {
  const t = useT()
  return <span className={`badge tour-state tour-${state}`}>{t(`tour.${state}` as TKey)}</span>
}

function timeLine(t: ReturnType<typeof useT>, info: Pick<TournamentInfo, 'startsAt' | 'endsAt'>, now: number): string {
  const st = tournamentState({ starts_at: info.startsAt, ends_at: info.endsAt }, now)
  if (st === 'upcoming') return t('tour.startsIn', { t: fmtLeft(Date.parse(info.startsAt) - now) })
  if (st === 'running') return t('tour.endsIn', { t: fmtLeft(Date.parse(info.endsAt) - now) })
  return t('tour.finished')
}

/** Turnuva listesi: süren, yaklaşan, son bitenler */
export function TournamentsScreen(): React.JSX.Element {
  const t = useT()
  const now = useNow()
  const [list, setList] = useState<TournamentInfo[] | null>(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    let alive = true
    const load = (): void => {
      void api()
        .cloud.tournaments.list()
        .then((r) => {
          if (!alive) return
          if (r.ok) setList(r.value)
          else setError(true)
        })
    }
    load()
    const id = setInterval(load, 15_000)
    return () => {
      alive = false
      clearInterval(id)
    }
  }, [])
  const order: Record<TournamentState, number> = { running: 0, upcoming: 1, finished: 2 }
  const sorted = [...(list ?? [])].sort((a, b) => {
    const sa = tournamentState({ starts_at: a.startsAt, ends_at: a.endsAt }, now)
    const sb = tournamentState({ starts_at: b.startsAt, ends_at: b.endsAt }, now)
    return order[sa] - order[sb] || (sa === 'finished' ? Date.parse(b.endsAt) - Date.parse(a.endsAt) : Date.parse(a.startsAt) - Date.parse(b.startsAt))
  })

  return (
    <div className="page tournaments-page" data-testid="tournaments-screen">
      <header className="page-head">
        <div>
          <h1>{t('tour.title')}</h1>
          <p className="muted">{t('tour.subtitle')}</p>
        </div>
      </header>
      {error && <p className="form-error">{t('tour.err')}</p>}
      {!list && !error && <p className="muted">{t('live.loading')}</p>}
      {list && sorted.length === 0 && (
        <p className="muted" data-testid="tour-none">
          {t('tour.none')}
        </p>
      )}
      <div className="tour-list">
        {sorted.map((x) => {
          const st = tournamentState({ starts_at: x.startsAt, ends_at: x.endsAt }, now)
          return (
            <Link key={x.id} className={`card tour-card tour-${st}`} to={`/online/tournament/${x.id}`} data-testid="tour-card" data-state={st}>
              <div className="row between">
                <strong>{t('tour.arena', { tc: x.tc })}</strong>
                <StateBadge state={st} />
              </div>
              <div className="muted small">
                {t(`online.cat.${x.category}` as TKey)} · {new Date(x.startsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </div>
              <div className="row between">
                <span className="small">{timeLine(t, x, now)}</span>
                <span className="muted small">{t('tour.players', { n: x.players })}</span>
              </div>
              {x.joined && <span className="badge">{t('tour.joined')}</span>}
            </Link>
          )
        })}
      </div>
    </div>
  )
}

/**
 * Turnuva sayfası: sıralama, katıl / ara ver, otomatik eşleşme. Katıldıysan ve turnuva sürüyorsa bu ekran açıkken
 * 2 sn'de bir turnuva kuyruğuna "buradayım" denir; eşleşince oyun açılır, oyun bitince buraya dönülür.
 */
export function TournamentScreen(): React.JSX.Element {
  const { id = '' } = useParams()
  const t = useT()
  const nav = useNavigate()
  const show = useDisplayName()
  const now = useNow()
  const note = useTournamentReturn((s) => s.note)
  const [detail, setDetail] = useState<TournamentDetail | null>(null)
  const [error, setError] = useState(false)
  const [status, setStatus] = useState<CloudStatus | null>(null)
  const [busy, setBusy] = useState(false)
  const seeking = useRef(false)

  const load = useCallback(async () => {
    const r = await api().cloud.tournaments.get(id)
    if (r.ok) {
      setDetail(r.value)
      setError(false)
    } else setError(true)
  }, [id])

  useEffect(() => {
    void api().cloud.status().then(setStatus)
    void load()
    const tm = setInterval(() => void load(), 5_000)
    return () => clearInterval(tm)
  }, [load])

  const state: TournamentState | null = detail ? tournamentState({ starts_at: detail.startsAt, ends_at: detail.endsAt }, now) : null
  const pairing = !!detail && detail.joined && detail.active && state === 'running'

  // Otomatik eşleşme: ekran açıkken 2 sn'de bir
  useEffect(() => {
    if (!pairing) return
    let alive = true
    const tick = async (): Promise<void> => {
      if (seeking.current) return
      seeking.current = true
      try {
        const r = await api().cloud.tournaments.seek(id)
        if (alive && r.ok && r.value.gameId) {
          note(r.value.gameId, id)
          nav(`/online/game/${r.value.gameId}`)
        }
      } finally {
        seeking.current = false
      }
    }
    void tick()
    const tm = setInterval(() => void tick(), 2_000)
    return () => {
      alive = false
      clearInterval(tm)
      void api().cloud.tournaments.unseek()
    }
  }, [pairing, id, nav, note])

  const signedIn = status?.state === 'signedIn'
  const guest = signedIn && status.user.guest === true
  const me = signedIn ? status.user.id : null

  const join = async (): Promise<void> => {
    setBusy(true)
    const r = await api().cloud.tournaments.join(id)
    setBusy(false)
    if (r.ok) void load()
  }
  const leave = async (): Promise<void> => {
    setBusy(true)
    await api().cloud.tournaments.leave(id)
    setBusy(false)
    void load()
  }

  if (error && !detail) {
    return (
      <div className="page" data-testid="tournament-screen">
        <p className="form-error">{t('tour.err')}</p>
        <Link className="btn" to="/online/tournaments">
          {t('tour.title')}
        </Link>
      </div>
    )
  }
  if (!detail || !state) {
    return (
      <div className="page" data-testid="tournament-screen" data-ready="0">
        <p className="muted">{t('live.loading')}</p>
      </div>
    )
  }
  const leader = detail.standings[0]

  return (
    <div className="page tournament-page" data-testid="tournament-screen" data-ready="1" data-state={state}>
      <header className="page-head">
        <div>
          <div className="eyebrow">
            <Link to="/online/tournaments">{t('tour.title')}</Link>
          </div>
          <h1>
            {t('tour.arena', { tc: detail.tc })} <StateBadge state={state} />
          </h1>
          <p className="muted">
            {timeLine(t, detail, now)} · {t('tour.players', { n: detail.players })}
          </p>
        </div>
      </header>

      <section className="card tour-actions" data-testid="tour-actions">
        {!signedIn && <p className="muted">{t('tour.signIn')}</p>}
        {guest && <p className="muted">{t('tour.guest')}</p>}
        {signedIn && !guest && state !== 'finished' && (
          <>
            {pairing && (
              <p data-testid="tour-waiting">
                <Icon name="clock" size={16} /> {t('tour.waiting')}
              </p>
            )}
            {detail.joined && detail.active && state === 'upcoming' && <p className="muted">{t('tour.waitStart')}</p>}
            {detail.joined && !detail.active && <p className="muted">{t('tour.paused')}</p>}
            <div className="row gap">
              {!detail.joined && (
                <button className="btn primary" disabled={busy} onClick={() => void join()} data-testid="tour-join">
                  {t('tour.join')}
                </button>
              )}
              {detail.joined && !detail.active && (
                <button className="btn primary" disabled={busy} onClick={() => void join()} data-testid="tour-rejoin">
                  {t('tour.rejoin')}
                </button>
              )}
              {detail.joined && detail.active && (
                <button className="btn" disabled={busy} onClick={() => void leave()} data-testid="tour-leave">
                  {t('tour.leave')}
                </button>
              )}
            </div>
          </>
        )}
        {state === 'finished' && leader && (
          <p data-testid="tour-winner">
            <Icon name="trophy" size={16} /> {t('tour.winner', { name: show(leader.username) })}
          </p>
        )}
        <p className="muted small">{t('tour.subtitle')}</p>
      </section>

      <section className="card lb-card">
        <h2>{t('tour.standings')}</h2>
        {detail.standings.length === 0 ? (
          <p className="muted">{t('tour.empty')}</p>
        ) : (
          <table className="lb-table" data-testid="tour-table">
            <thead>
              <tr>
                <th className="lb-rank">#</th>
                <th>{t('tour.col.player')}</th>
                <th className="num">{t('tour.col.score')}</th>
                <th className="num lb-games">{t('tour.col.games')}</th>
                <th className="num lb-games">{t('tour.col.wdl')}</th>
              </tr>
            </thead>
            <tbody>
              {detail.standings.map((r) => (
                <tr key={r.userId} className={`${r.userId === me ? 'lb-me' : ''} ${r.active ? '' : 'muted'}`} data-testid="tour-row">
                  <td className={`lb-rank${r.rank <= 3 ? ` lb-medal lb-medal-${r.rank}` : ''}`}>{r.rank <= 3 ? <Icon name="trophy" size={18} /> : r.rank}</td>
                  <td>
                    <Link className="lb-player" to={`/online/player/${r.userId}`}>
                      <UserAvatar name={show(r.username)} size={28} />
                      <span>{show(r.username)}</span>
                      <span className="muted small">{r.rating}</span>
                      {r.streak >= 2 && (
                        <span className="badge tour-fire" title={t('tour.fire')}>
                          <Icon name="bolt" size={12} />
                        </span>
                      )}
                    </Link>
                  </td>
                  <td className="num">
                    <strong>{r.score}</strong>
                  </td>
                  <td className="num lb-games muted">{r.games}</td>
                  <td className="num lb-games muted">
                    {r.wins}/{r.draws}/{r.losses}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {detail.liveGameIds.length > 0 && (
        <section className="card">
          <h2>{t('tour.liveGames')}</h2>
          <div className="row gap wrap">
            {detail.liveGameIds.map((g, i) => (
              <Link key={g} className="btn small" to={`/online/game/${g}`} data-testid="tour-live-game">
                <Icon name="eye" size={14} /> {t('tour.watch')} {i + 1}
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
