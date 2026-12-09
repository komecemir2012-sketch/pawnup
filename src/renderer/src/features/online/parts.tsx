import { Link } from 'react-router-dom'
import type { LiveGame, OnlineRating, RatingCategory } from '@shared/cloud'
import { useT, type TKey } from '@/i18n'

export const CATEGORIES: readonly RatingCategory[] = ['blitz', 'rapid', 'classical']

/** "5+3" biçiminde süre */
export const tcLabel = (g: { initial_ms: number; increment_ms: number }): string =>
  `${Math.round(g.initial_ms / 60000)}+${Math.round(g.increment_ms / 1000)}`

/** Puan; RD yüksekse (geçici) sonuna "?" */
export const ratingText = (r: { rating: number; rd: number }): string => `${Math.round(r.rating)}${r.rd > 110 ? '?' : ''}`

/** Puan değişimi: +8 / −5 */
export const deltaText = (d: number | null | undefined): string => {
  if (d === null || d === undefined) return ''
  const v = Math.round(d)
  return v >= 0 ? `+${v}` : `−${Math.abs(v)}`
}

export function RatingsRow({ ratings, testId }: { ratings: Record<RatingCategory, OnlineRating>; testId?: string }): React.JSX.Element {
  const t = useT()
  return (
    <div className="stat-row" data-testid={testId} style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
      {CATEGORIES.map((c) => (
        <div key={c} data-testid={testId ? `${testId}-${c}` : undefined}>
          <div className="muted small">{t(`online.cat.${c}` as TKey)}</div>
          <div style={{ fontSize: 22, fontWeight: 700 }}>{ratingText(ratings[c])}</div>
          <div className="muted small">{t('online.gamesCount', { n: ratings[c].games })}</div>
        </div>
      ))}
    </div>
  )
}

/** Oyuncu adı → profil bağlantısı (puanıyla) */
export function PlayerLink({ game, side }: { game: LiveGame; side: 'w' | 'b' }): React.JSX.Element {
  const p = side === 'w' ? game.white : game.black
  const r = side === 'w' ? game.white_rating : game.black_rating
  if (!p) return <span>?</span>
  return (
    <Link to={`/online/player/${p.id}`} className="link">
      {p.username}
      {game.rated && r !== null ? ` (${Math.round(r)})` : ''}
    </Link>
  )
}
