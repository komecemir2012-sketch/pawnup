import { useNavigate } from 'react-router-dom'
import type { StatsRaw } from '@shared/insights'
import { questStates, questSummary, type QuestSlot } from '@shared/quests'
import { Icon, type IconName } from '@/components/Icon'
import { useT, type TKey } from '@/i18n'

const SLOT_ICON: Record<QuestSlot, IconName> = { puzzle: 'puzzle', game: 'bot', study: 'lessons' }

/** Ana sayfa: bugünün üç görevi (bulmaca, oyun, çalışma), ilerleme çubukları ve görev serisi */
export function QuestsCard({ raw }: { raw: StatsRaw }): React.JSX.Element {
  const t = useT()
  const nav = useNavigate()
  const quests = questStates(raw, raw.today)
  const sum = questSummary(raw)
  const done = quests.filter((q) => q.done).length
  return (
    <section className="card quests-card" data-testid="home-quests" data-done={done}>
      <div className="quests-head">
        <div>
          <div className="eyebrow">{t('quest.eyebrow')}</div>
          <h2>{done === quests.length ? t('quest.allDone') : t('quest.title', { done, total: quests.length })}</h2>
        </div>
        {sum.streak > 0 && (
          <span className="badge quests-streak" data-testid="quests-streak">
            <Icon name="bolt" size={14} /> {t('quest.streak', { n: sum.streak })}
          </span>
        )}
      </div>
      <ul className="quest-list">
        {quests.map((q) => (
          <li key={q.id} className={`quest ${q.done ? 'done' : ''}`} data-testid={`quest-${q.id}`} data-done={q.done ? '1' : '0'}>
            <span className="q-icon">
              <Icon name={q.done ? 'check' : SLOT_ICON[q.slot]} size={18} />
            </span>
            <span className="grow">
              <span className="quest-name">{t(`quest.${q.id}` as TKey, { n: q.target })}</span>
              <span className="quest-bar" aria-hidden="true">
                <span style={{ width: `${Math.round((q.current / q.target) * 100)}%` }} />
              </span>
            </span>
            <span className="muted small quest-count">
              {q.current}/{q.target}
            </span>
            {!q.done && (
              <button className="btn small" onClick={() => nav(q.route)} data-testid={`quest-go-${q.id}`}>
                {t('quest.go')}
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
