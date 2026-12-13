import { useNavigate } from 'react-router-dom'
import { drillById } from '@shared/data/endgames'
import { lessonById } from '@shared/data/lessons'
import { localDateKey } from '@shared/puzzles'
import { autoDone, planProgress, type StoredPlan, type StudyTask } from '@shared/studyPlan'
import type { StatsDay } from '@shared/insights'
import { Icon, type IconName } from '@/components/Icon'
import { themeName } from '@/features/puzzles/themes'
import { LOCALE, tc, useLang, useT, type TKey } from '@/i18n'

const ICONS: Record<StudyTask['kind'], IconName> = {
  theme: 'target',
  lesson: 'lessons',
  endgame: 'endgames',
  game: 'bot',
  mine: 'puzzle',
  openings: 'openings',
  rush: 'bolt',
  reviewGame: 'analysis'
}

/** Görev satırının metni */
export function useTaskLabel(): (task: StudyTask) => string {
  const t = useT()
  const lang = useLang()
  return (task) => {
    switch (task.kind) {
      case 'theme':
        return t('c150.task.theme', { theme: themeName(task.theme ?? '', lang), n: task.count ?? 0 })
      case 'lesson': {
        const l = task.lessonId ? lessonById(task.lessonId) : undefined
        return t('c150.task.lesson', { title: l ? tc(l.title) : '' })
      }
      case 'endgame': {
        const d = task.endgameId ? drillById(task.endgameId) : undefined
        return d ? t('c150.task.endgame', { title: tc(d.title) }) : t('c150.task.endgameAny')
      }
      default:
        return t(`c150.task.${task.kind}` as TKey)
    }
  }
}

function TaskRow({ task, done, auto, onToggle }: { task: StudyTask; done: boolean; auto: boolean; onToggle: () => void }): React.JSX.Element {
  const t = useT()
  const nav = useNavigate()
  const label = useTaskLabel()
  return (
    <li className={done ? 'done' : ''} data-testid="study-task" data-kind={task.kind} data-done={done ? '1' : '0'}>
      <button
        className="plan-check study-check"
        onClick={onToggle}
        disabled={auto}
        aria-pressed={done}
        aria-label={label(task)}
        data-testid={`study-check-${task.id}`}
      >
        {done ? <Icon name="check" size={16} /> : <Icon name={ICONS[task.kind]} size={16} />}
      </button>
      <span className="grow">
        {label(task)}
        {task.category && <span className="muted small study-why"> · {t('c150.task.for', { cat: t(`c150.cat.${task.category}` as TKey) })}</span>}
      </span>
      {!done && (
        <button className="btn small" onClick={() => nav(task.route)} data-testid="study-go">
          {t('c150.go')}
        </button>
      )}
    </li>
  )
}

/**
 * Haftalık çalışma programı. `compact`: yalnızca bugünün görevleri (ana sayfa). Görevler elle işaretlenir;
 * oyun / ders / oyun sonu / tema görevleri o günün etkinliğinden kendiliğinden tamamlanır.
 */
export function WeeklyPlanCard({
  stored,
  days,
  onToggle,
  onRegen,
  compact
}: {
  stored: StoredPlan | null
  days: StatsDay[]
  onToggle: (id: string) => void
  onRegen?: () => void
  compact?: boolean
}): React.JSX.Element {
  const t = useT()
  const nav = useNavigate()
  const lang = useLang()
  const today = localDateKey(new Date())
  if (!stored) return <section className="card study-card" data-testid="study-plan" data-ready="0" />
  const checked = new Set(stored.checked)
  const prog = planProgress(stored.plan, checked, days)
  const shown = compact ? stored.plan.filter((d) => d.day === today) : stored.plan
  const todayDone = shown.every((d) => d.tasks.every((x) => checked.has(x.id) || autoDone(x, days.find((s) => s.day === d.day))))

  return (
    <section className="card study-card" data-testid="study-plan" data-ready="1" data-done={prog.done} data-total={prog.total}>
      <div className="row between">
        <h2>{t(compact ? 'c150.homeTitle' : 'c150.week')}</h2>
        <span className="badge" data-testid="study-progress">
          {t('c150.weekDone', { done: prog.done, total: prog.total })}
        </span>
      </div>
      {!compact && <p className="muted small">{t('c150.planHint')}</p>}
      {compact && todayDone && <p className="muted small">{t('c150.homeRest')}</p>}
      {shown.map((d) => {
        const stat = days.find((s) => s.day === d.day)
        return (
          <div key={d.day} className={`study-day ${d.day === today ? 'today' : ''} ${d.day < today ? 'past' : ''}`} data-testid={`study-day-${d.weekday}`}>
            {!compact && (
              <div className="study-day-head">
                <strong>{new Date(`${d.day}T12:00:00`).toLocaleDateString(LOCALE[lang], { weekday: 'long', day: 'numeric', month: 'short' })}</strong>
                {d.day === today && <span className="badge">{t('c150.today')}</span>}
              </div>
            )}
            <ul className="plan-list">
              {d.tasks.map((task) => {
                const auto = autoDone(task, stat)
                return <TaskRow key={task.id} task={task} auto={auto} done={auto || checked.has(task.id)} onToggle={() => onToggle(task.id)} />
              })}
            </ul>
          </div>
        )
      })}
      <div className="row gap">
        {compact ? (
          <button className="btn ghost small" onClick={() => nav('/coach')} data-testid="study-open">
            <Icon name="calendar" size={16} /> {t('c150.homeAll')}
          </button>
        ) : (
          onRegen && (
            <button className="btn ghost small" onClick={onRegen} data-testid="study-regen">
              <Icon name="repeat" size={16} /> {t('c150.regen')}
            </button>
          )
        )}
      </div>
    </section>
  )
}
