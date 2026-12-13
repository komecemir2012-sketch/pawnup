import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { CloudError, LeagueState } from '@shared/cloud'
import { demoteCount, MAX_TIER, POINTS, promoteCount, tierName, zoneOf } from '@shared/leagues'
import { UserAvatar } from '@/components/BotAvatar'
import { useT, type TKey } from '@/i18n'
import { api } from '@/lib/api'
import { useDisplayName } from './parts'

/** Kalan süre: "2 g 5 sa" / "3 sa 12 dk" */
function leftText(ms: number, t: ReturnType<typeof useT>): string {
  const m = Math.max(0, Math.floor(ms / 60_000))
  const d = Math.floor(m / 1440)
  const h = Math.floor((m % 1440) / 60)
  return d > 0 ? t('league.leftDays', { d, h }) : t('league.leftHours', { h, m: m % 60 })
}

/**
 * Haftalık lig: kademe (Bronz → Şampiyon), en çok 30 kişilik grup, bu haftanın puanları.
 * Puan sunucuda bitmiş dereceli oyunlardan hesaplanır (galibiyet 3, beraberlik 1). Hafta sonunda
 * ilk sıralar bir üst kademeye çıkar, son sıralar bir alta iner (`@shared/leagues`).
 */
export function LeaguesScreen(): React.JSX.Element {
  const t = useT()
  const show = useDisplayName()
  const [state, setState] = useState<LeagueState | null>(null)
  const [error, setError] = useState<CloudError | null>(null)

  useEffect(() => {
    let alive = true
    const load = async (): Promise<void> => {
      const r = await api().cloud.live.league()
      if (!alive) return
      if (r.ok) {
        setState(r.value)
        setError(null)
      } else setError(r.error)
    }
    void load()
    const id = setInterval(() => void load(), 30_000)
    return () => {
      alive = false
      clearInterval(id)
    }
  }, [])

  const n = state?.rows.length ?? 0
  const tier = state?.tier ?? 0
  return (
    <div className="page leagues-page" data-testid="leagues-screen">
      <header className="page-head">
        <div>
          <h1>{t('league.title')}</h1>
          <p className="muted">{t('league.subtitle', { win: POINTS.win, draw: POINTS.draw })}</p>
        </div>
        <div className="form-actions">
          <Link className="btn" to="/online/leaderboard">
            {t('nav.leaderboard')}
          </Link>
          <Link className="btn" to="/online">
            {t('live.back')}
          </Link>
        </div>
      </header>

      {error === 'guest' || error === 'notSignedIn' ? (
        <section className="card" data-testid="leagues-guest">
          <p className="muted">{t('league.guest')}</p>
          <Link className="btn primary" to="/online">
            {t('online.guestUpgrade')}
          </Link>
        </section>
      ) : error ? (
        <p className="form-error">{t(`online.err.${error}` as TKey)}</p>
      ) : !state ? (
        <p className="muted">{t('live.loading')}</p>
      ) : (
        <>
          <section className={`card league-hero tier-${tierName(tier)}`} data-testid="league-hero" data-tier={tier}>
            <div className="league-tiers" aria-hidden="true">
              {Array.from({ length: MAX_TIER + 1 }, (_, i) => (
                <span key={i} className={`league-pip tier-${tierName(i)} ${i === tier ? 'current' : ''} ${i < tier ? 'passed' : ''}`} />
              ))}
            </div>
            <div className="eyebrow">{t('league.yourTier')}</div>
            <h2 data-testid="league-tier">{t(`league.tier.${tierName(tier)}` as TKey)}</h2>
            <p className="muted small">
              {t('league.groupLine', { g: state.group, n })} · {leftText(state.endsAt - Date.now(), t)}
            </p>
            <p className="small">
              {tier < MAX_TIER && t('league.ruleUp', { n: promoteCount(n) })} {demoteCount(n) > 0 && tier > 0 && t('league.ruleDown', { n: demoteCount(n) })}
            </p>
            {state.last && (
              <p className="small" data-testid="league-last">
                {state.last.nextTier > state.last.tier
                  ? t('league.lastUp', { tier: t(`league.tier.${tierName(state.last.nextTier)}` as TKey), rank: state.last.rank })
                  : state.last.nextTier < state.last.tier
                    ? t('league.lastDown', { tier: t(`league.tier.${tierName(state.last.nextTier)}` as TKey), rank: state.last.rank })
                    : t('league.lastStay', { rank: state.last.rank })}
              </p>
            )}
          </section>

          <section className="card lb-card">
            <table className="lb-table league-table" data-testid="league-table">
              <thead>
                <tr>
                  <th className="lb-rank">#</th>
                  <th>{t('lb.player')}</th>
                  <th className="num">{t('league.points')}</th>
                  <th className="num lb-games">{t('league.wdl')}</th>
                </tr>
              </thead>
              <tbody>
                {state.rows.map((r) => {
                  const zone = zoneOf(r.rank, n, tier, r.points)
                  return (
                    <tr key={r.userId} className={`${r.me ? 'lb-me' : ''} zone-${zone}`} data-testid="league-row" data-zone={zone}>
                      <td className="lb-rank">
                        {r.rank}
                        {zone === 'up' ? ' ▲' : zone === 'down' ? ' ▼' : ''}
                      </td>
                      <td>
                        <Link className="lb-player" to={`/online/player/${r.userId}`}>
                          <UserAvatar name={show(r.username)} size={28} />
                          <span>{show(r.username)}</span>
                          {r.me && <span className="badge">{t('lb.you')}</span>}
                        </Link>
                      </td>
                      <td className="num">
                        <strong>{r.points}</strong>
                      </td>
                      <td className="num lb-games muted">
                        {r.wins}/{r.draws}/{r.losses}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {n <= 1 && <p className="muted small" style={{ padding: '0 16px' }}>{t('league.alone')}</p>}
          </section>
        </>
      )}
    </div>
  )
}
