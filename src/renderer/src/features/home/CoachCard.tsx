import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { COACH_SESSION_COUNT, coachFocus, playerMotifs, type CoachFocus, type CoachGame, type CoachThemeStat } from '@shared/coach'
import { Icon } from '@/components/Icon'
import { themeName } from '@/features/puzzles/themes'
import { coachRoute } from '@/features/review/CoachNotes'
import { lineOf } from '@/features/review/line'
import { userColorOf } from '@/features/review/reviewQueue'
import { useLang, useT, type TKey } from '@/i18n'
import { api } from '@/lib/api'

/** Son incelenen oyunlardan koç kalıplarını toplar (en yeni önce, en çok 5 oyun). */
async function loadCoachGames(): Promise<CoachGame[]> {
  const page = await api().games.query({ reviewed: true, limit: 8 })
  const out: CoachGame[] = []
  for (const g of page.items) {
    if (out.length >= 5) break
    const color = userColorOf(g)
    if (!color) continue
    const detail = await api().games.get(g.id)
    if (!detail?.review) continue
    try {
      out.push({ id: g.id, motifs: playerMotifs(detail.review, lineOf(detail.pgn).moves, color) })
    } catch {
      // bozuk PGN: atla
    }
  }
  return out
}

/** Ana sayfa: "Akıllı koç" kişisel antrenman kartı. */
export function CoachCard({ themes }: { themes: CoachThemeStat[] }): React.JSX.Element {
  const t = useT()
  const lang = useLang()
  const nav = useNavigate()
  const [games, setGames] = useState<CoachGame[] | null>(null)

  useEffect(() => {
    let alive = true
    void loadCoachGames()
      .then((g) => alive && setGames(g))
      .catch(() => alive && setGames([]))
    return () => {
      alive = false
    }
  }, [])

  const focus: CoachFocus | null = games ? coachFocus(games, themes) : null
  return (
    <section className="card coach-card" data-testid="coach-card" data-source={focus?.source ?? 'loading'}>
      <div className="eyebrow">
        <Icon name="target" size={14} /> {t('coachCard.eyebrow')}
      </div>
      {focus?.source === 'games' && (
        <>
          <h2 data-testid="coach-diagnosis">
            {t('coachCard.games', { games: focus.games, of: focus.of, count: focus.count, topic: t(`coach.topic.${focus.topic}` as TKey) })}
          </h2>
          <div className="coach-plan muted small">
            <Icon name="puzzle" size={16} /> {t('coachCard.plan', { n: COACH_SESSION_COUNT, theme: themeName(focus.theme, lang) })}
          </div>
          <div className="row gap">
            <button className="btn primary" onClick={() => nav(coachRoute(focus.topic))} data-testid="coach-start">
              <Icon name="play" size={16} /> {t('coachCard.start')}
            </button>
            <button className="btn" onClick={() => nav(`/lessons/${focus.lesson}`)} data-testid="coach-lesson">
              <Icon name="lessons" size={16} /> {t('coachCard.lesson')}
            </button>
            <button className="btn ghost" onClick={() => nav(`/review/${focus.gameId}`)} data-testid="coach-example">
              {t('coachCard.example')}
            </button>
          </div>
        </>
      )}
      {focus?.source === 'puzzles' && (
        <>
          <h2 data-testid="coach-diagnosis">{t('coachCard.puzzles', { theme: themeName(focus.theme, lang), rate: focus.rate, n: focus.attempts })}</h2>
          <div className="coach-plan muted small">
            <Icon name="puzzle" size={16} /> {t('coachCard.plan', { n: COACH_SESSION_COUNT, theme: themeName(focus.theme, lang) })}
          </div>
          <div className="row gap">
            <button
              className="btn primary"
              onClick={() => nav(`/puzzles/train?theme=${focus.theme}&session=${COACH_SESSION_COUNT}`)}
              data-testid="coach-start"
            >
              <Icon name="play" size={16} /> {t('coachCard.start')}
            </button>
          </div>
        </>
      )}
      {focus?.source === 'none' && (
        <>
          <p className="muted" data-testid="coach-diagnosis">
            {t('coachCard.none')}
          </p>
          <div className="muted small">{t('coachCard.noneCount', { n: focus.reviewed })}</div>
          <div className="row gap">
            <button className="btn" onClick={() => nav('/play')} data-testid="coach-play">
              <Icon name="bot" size={16} /> {t('coachCard.play')}
            </button>
          </div>
        </>
      )}
    </section>
  )
}
