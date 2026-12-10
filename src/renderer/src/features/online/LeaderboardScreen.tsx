import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { CloudError, LeaderboardPeriod, LeaderRow, RatingCategory } from '@shared/cloud'
import { Icon } from '@/components/Icon'
import { UserAvatar } from '@/components/BotAvatar'
import { useT, type TKey } from '@/i18n'
import { api } from '@/lib/api'
import { CATEGORIES, deltaText, useDisplayName } from './parts'

const CAT_KEY = 'pawnup.lb.cat'

/** Liderlik tablosu: Bullet / Blitz / Rapid × genel / bu hafta. İlk 50 + listede değilsem kendi sıram. */
export function LeaderboardScreen(): React.JSX.Element {
  const t = useT()
  const show = useDisplayName()
  const [cat, setCat] = useState<RatingCategory>(() => (CATEGORIES.find((c) => c === localStorage.getItem(CAT_KEY)) ?? 'blitz'))
  const [period, setPeriod] = useState<LeaderboardPeriod>('all')
  const [rows, setRows] = useState<LeaderRow[] | null>(null)
  const [error, setError] = useState<CloudError | null>(null)
  const [me, setMe] = useState<string | null>(null)

  useEffect(() => {
    void api()
      .cloud.status()
      .then((s) => setMe(s.state === 'signedIn' ? s.user.id : null))
  }, [])
  useEffect(() => {
    localStorage.setItem(CAT_KEY, cat)
    setRows(null)
    setError(null)
    let alive = true
    void api()
      .cloud.live.leaderboard(cat, period)
      .then((r) => {
        if (!alive) return
        if (r.ok) setRows(r.value)
        else setError(r.error)
      })
    return () => {
      alive = false
    }
  }, [cat, period])

  const top = rows?.filter((r) => r.rank <= 50) ?? []
  const mine = rows?.find((r) => r.userId === me && r.rank > 50)

  return (
    <div className="page leaderboard-page" data-testid="leaderboard-screen">
      <header className="page-head">
        <div>
          <h1>{t('lb.title')}</h1>
          <p className="muted">{t(period === 'week' ? 'lb.weekHint' : 'lb.subtitle')}</p>
        </div>
      </header>
      <div className="lb-filters">
        <div className="segmented" role="tablist">
          {CATEGORIES.map((c) => (
            <button key={c} className={cat === c ? 'active' : ''} aria-pressed={cat === c} onClick={() => setCat(c)} data-testid={`lb-cat-${c}`}>
              {t(`online.cat.${c}` as TKey)}
            </button>
          ))}
        </div>
        <div className="segmented" role="tablist">
          {(['all', 'week'] as const).map((p) => (
            <button key={p} className={period === p ? 'active' : ''} aria-pressed={period === p} onClick={() => setPeriod(p)} data-testid={`lb-period-${p}`}>
              {t(`lb.${p}`)}
            </button>
          ))}
        </div>
      </div>
      <section className="card lb-card">
        {error && <p className="form-error">{t(`online.err.${error}` as TKey)}</p>}
        {!rows && !error && <p className="muted">{t('live.loading')}</p>}
        {rows && top.length === 0 && (
          <p className="muted" data-testid="lb-empty">
            {t('lb.empty')}
          </p>
        )}
        {top.length > 0 && (
          <table className="lb-table" data-testid="lb-table">
            <thead>
              <tr>
                <th className="lb-rank">#</th>
                <th>{t('lb.player')}</th>
                <th className="num">{t(period === 'week' ? 'lb.gain' : 'lb.rating')}</th>
                <th className="num lb-games">{t('lb.games')}</th>
              </tr>
            </thead>
            <tbody>
              {top.map((r) => (
                <Row key={r.userId} r={r} period={period} me={me} show={show} />
              ))}
              {mine && (
                <>
                  <tr className="lb-gap">
                    <td colSpan={4}>…</td>
                  </tr>
                  <Row r={mine} period={period} me={me} show={show} />
                </>
              )}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}

function Row({ r, period, me, show }: { r: LeaderRow; period: LeaderboardPeriod; me: string | null; show: (n: string) => string }): React.JSX.Element {
  const t = useT()
  const medal = r.rank <= 3 ? ` lb-medal lb-medal-${r.rank}` : ''
  return (
    <tr className={r.userId === me ? 'lb-me' : ''} data-testid="lb-row">
      <td className={`lb-rank${medal}`}>{r.rank <= 3 ? <Icon name="trophy" size={18} /> : r.rank}</td>
      <td>
        <Link className="lb-player" to={`/online/player/${r.userId}`}>
          <UserAvatar name={show(r.username)} size={28} />
          <span>{show(r.username)}</span>
          {r.userId === me && <span className="badge">{t('lb.you')}</span>}
        </Link>
      </td>
      <td className="num">
        <strong>{period === 'week' ? deltaText(r.gain) : Math.round(r.rating)}</strong>
        {period === 'week' && <span className="muted small"> · {Math.round(r.rating)}</span>}
      </td>
      <td className="num lb-games muted">{r.games}</td>
    </tr>
  )
}
