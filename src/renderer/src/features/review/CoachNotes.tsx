import { useNavigate } from 'react-router-dom'
import { COACH_SESSION_COUNT, MOTIF_TOPIC, TOPIC_TRAINING, type CoachNote, type CoachTopic } from '@shared/coach'
import { Icon } from '@/components/Icon'
import { useT, type TFunction, type TKey } from '@/i18n'
import { fmtSan } from '@/lib/notation'

/** Koç yorumunu seçili dilde cümleye çevirir. */
export function coachText(t: TFunction, n: CoachNote): string {
  const piece = (p?: string): string => (p ? t(`piece.${p}` as TKey) : '')
  return t(`coach.${n.motif}` as TKey, {
    move: n.move ? fmtSan(n.move) : '',
    square: n.square ?? '',
    piece: piece(n.piece),
    by: piece(n.by),
    targets: (n.targets ?? []).join(t('coach.and')),
    mate: n.mate ?? 0
  })
}

/** Konunun özel antrenman oturumu rotası (tema bulmacaları + ders bağlantısı). */
export function coachRoute(topic: CoachTopic, count = COACH_SESSION_COUNT): string {
  const tt = TOPIC_TRAINING[topic]
  return `/puzzles/train?theme=${tt.theme}&session=${count}&lesson=${tt.lesson}`
}

/** İnceleme ekranında seçili hamlenin koç yorumları. */
export function CoachNotes({ notes }: { notes: CoachNote[] }): React.JSX.Element | null {
  const t = useT()
  const nav = useNavigate()
  if (notes.length === 0) return null
  const topic = notes.map((n) => MOTIF_TOPIC[n.motif]).find((x): x is CoachTopic => x !== null) ?? null
  const praise = notes.every((n) => n.motif.startsWith('played'))
  return (
    <div className={`coach-note ${praise ? 'praise' : ''}`} data-testid="coach-note" data-motifs={notes.map((n) => n.motif).join(' ')}>
      <div className="coach-note-head">
        <span className="coach-avatar">
          <Icon name="target" size={14} />
        </span>
        <strong>{t('coach.title')}</strong>
      </div>
      {notes.map((n, i) => (
        <p key={i} className="small">
          {coachText(t, n)}
        </p>
      ))}
      {topic && (
        <button className="btn small ghost" onClick={() => nav(coachRoute(topic))} data-testid="coach-train">
          <Icon name="puzzle" size={14} /> {t('coach.train')}
        </button>
      )}
    </div>
  )
}
