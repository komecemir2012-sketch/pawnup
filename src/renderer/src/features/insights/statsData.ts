import { useCallback, useEffect, useState } from 'react'
import { ENDGAME_DRILLS } from '@shared/data/endgames'
import { LESSONS } from '@shared/data/lessons'
import { normalizeGoal, type BadgeContext, type DailyGoal, type StatsRaw } from '@shared/insights'
import type { Lesson } from '@shared/lessons'
import { api } from '@/lib/api'

export const GOAL_KEY = 'goal.daily'

export interface StatsData {
  raw: StatsRaw
  goal: DailyGoal
  /** Rehberli yolda sıradaki ders */
  nextLesson: Lesson | null
  badgeCtx: BadgeContext
}

/** İstatistik özeti + günlük hedef (ana sayfa ve istatistik ekranı ortak kullanır). */
export function useStats(): { data: StatsData | null; reload: () => void; saveGoal: (g: DailyGoal) => Promise<void> } {
  const [data, setData] = useState<StatsData | null>(null)

  const reload = useCallback(() => {
    void Promise.all([api().stats.raw(), api().store.get(GOAL_KEY)]).then(([raw, goal]) => {
      const done = new Set(raw.lessonsDone)
      const levels = [1, 2, 3, 4].filter((lv) => LESSONS.filter((l) => l.level === lv).every((l) => done.has(l.id)))
      setData({
        raw,
        goal: normalizeGoal(goal),
        nextLesson: LESSONS.find((l) => !done.has(l.id)) ?? null,
        badgeCtx: { levelsComplete: levels, endgamesTotal: ENDGAME_DRILLS.length }
      })
    })
  }, [])
  useEffect(reload, [reload])

  const saveGoal = useCallback(
    async (g: DailyGoal) => {
      await api().store.set(GOAL_KEY, normalizeGoal(g))
      reload()
    },
    [reload]
  )
  return { data, reload, saveGoal }
}
