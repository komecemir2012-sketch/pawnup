import { useEffect, useMemo, useState } from 'react'
import { askCoach, type Principle } from '@shared/coachAsk'
import { phaseOf, type GameReview } from '@shared/review'
import { Icon } from '@/components/Icon'
import { useT, type TFunction, type TKey } from '@/i18n'
import { fmtSan } from '@/lib/notation'

/** İlke maddesini seçili dilde cümleye çevirir */
export function principleText(t: TFunction, p: Principle): string {
  return t(`ask.p.${p.kind}` as TKey, {
    piece: p.piece ? t(`piece.${p.piece}` as TKey) : '',
    square: p.square ?? '',
    n: p.n ?? 0,
    move: p.move ? fmtSan(p.move) : ''
  })
}

/**
 * "Koça sor": seçili hamle için sade dille açıklama (çevrimdışı, kurallarla). Hamle değişince panel kapanır.
 * `ply` = incelemedeki hamle sırası (0'dan), `fenBefore` = hamleden önceki pozisyon.
 */
export function AskCoach({ review, ply, fenBefore, uci }: { review: GameReview; ply: number; fenBefore: string; uci: string }): React.JSX.Element {
  const t = useT()
  const [open, setOpen] = useState(false)
  useEffect(() => setOpen(false), [ply])
  const answer = useMemo(() => {
    if (!open) return null
    const move = review.moves[ply]
    if (!move) return null
    try {
      return askCoach({ fenBefore, uci, move, replyPv: review.moves[ply + 1]?.bestPv ?? [] }, phaseOf(ply, review.split))
    } catch {
      return null
    }
  }, [open, review, ply, fenBefore, uci])

  if (!open) {
    return (
      <button className="btn small" onClick={() => setOpen(true)} data-testid="ask-coach">
        <Icon name="user" size={14} /> {t('ask.button')}
      </button>
    )
  }
  return (
    <div className="coach-note ask-coach" data-testid="ask-coach-panel" data-good={answer?.good ? '1' : '0'}>
      <div className="coach-note-head">
        <span className="coach-avatar">
          <Icon name="user" size={14} />
        </span>
        <strong className="grow">{t('ask.title')}</strong>
        <button className="icon-btn" onClick={() => setOpen(false)} aria-label={t('ask.close')} data-testid="ask-coach-close">
          <Icon name="close" size={14} />
        </button>
      </div>
      {answer && (
        <>
          <p className="small">{answer.good ? t('ask.good') : t('ask.loss', { n: answer.loss })}</p>
          {answer.good ? (
            answer.playedPoints.length > 0 && (
              <>
                <p className="small">
                  <strong>{t('ask.playedGoodIntro', { move: fmtSan(answer.played) })}</strong>
                </p>
                <ul className="ask-list small" data-testid="ask-played">
                  {answer.playedPoints.map((p, i) => (
                    <li key={i}>{principleText(t, p)}</li>
                  ))}
                </ul>
              </>
            )
          ) : (
            <>
              {answer.playedPoints.length > 0 && (
                <>
                  <p className="small">
                    <strong>{t('ask.playedIntro', { move: fmtSan(answer.played) })}</strong>
                  </p>
                  <ul className="ask-list small" data-testid="ask-played">
                    {answer.playedPoints.map((p, i) => (
                      <li key={i}>{principleText(t, p)}</li>
                    ))}
                  </ul>
                </>
              )}
              {answer.best && (
                <>
                  <p className="small">
                    <strong>{t(answer.bestPoints.length > 0 ? 'ask.bestIntro' : 'ask.bestPlain', { move: fmtSan(answer.best) })}</strong>
                  </p>
                  {answer.bestPoints.length > 0 && (
                    <ul className="ask-list small" data-testid="ask-best">
                      {answer.bestPoints.map((p, i) => (
                        <li key={i}>{principleText(t, p)}</li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </>
          )}
          <p className="muted small">{t(`ask.tip.${answer.tip}`)}</p>
        </>
      )}
    </div>
  )
}
