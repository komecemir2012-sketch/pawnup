import { useNavigate } from 'react-router-dom'
import { dailyPlan, planMinutes, type PlanTask } from '@shared/insights'
import { Icon, type IconName } from '@/components/Icon'
import { themeName } from '@/features/puzzles/themes'
import { tc, useT } from '@/i18n'
import { useSettings } from '@/store/settings'
import type { StatsData } from './statsData'

const ICONS: Record<PlanTask['kind'], IconName> = {
  daily: 'calendar',
  review: 'repeat',
  theme: 'target',
  puzzles: 'puzzle',
  mine: 'puzzle',
  opening: 'openings',
  lesson: 'lessons',
  endgame: 'endgames',
  game: 'bot'
}

/** Bugünün otomatik antrenman planı: görev listesi, yapılanlar işaretli. */
export function DailyPlanCard({ data, compact }: { data: StatsData; compact?: boolean }): React.JSX.Element {
  const t = useT()
  const nav = useNavigate()
  const lang = useSettings((s) => s.language)
  const tasks = dailyPlan(data.raw, data.nextLesson?.id ?? null, data.goal)
  const done = tasks.filter((x) => x.done).length

  const label = (task: PlanTask): string => {
    switch (task.kind) {
      case 'theme':
        return t('ins.plan.theme', { theme: themeName(task.theme ?? '', lang), n: task.count ?? 0 })
      case 'lesson':
        return t('ins.plan.lesson', { title: tc(data.nextLesson?.title ?? '') })
      case 'daily':
        return t('ins.plan.daily')
      case 'game':
        return t('ins.plan.game')
      case 'endgame':
        return t('ins.plan.endgame')
      default:
        return t(`ins.plan.${task.kind}`, { n: task.count ?? 0 })
    }
  }

  return (
    <section className="card plan-card" data-testid="daily-plan" data-done={done} data-total={tasks.length}>
      <div className="row between">
        <h2>{t('ins.plan')}</h2>
        <span className="badge">{t('ins.planDone', { done, total: tasks.length })}</span>
      </div>
      {!compact && <p className="muted small">{t('ins.planAuto')}</p>}
      <ul className="plan-list">
        {tasks.map((task) => (
          <li key={task.kind} className={task.done ? 'done' : ''} data-testid={`plan-${task.kind}`} data-done={task.done ? '1' : '0'}>
            <span className="plan-check">{task.done ? <Icon name="check" size={16} /> : <Icon name={ICONS[task.kind]} size={16} />}</span>
            <span className="grow">{label(task)}</span>
            {!task.done && <span className="plan-mins">{t('ins.planMinutes', { n: planMinutes(task) })}</span>}
            <button className="btn small" onClick={() => nav(task.route)} data-testid={`plan-go-${task.kind}`}>
              {t('ins.planGo')}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
