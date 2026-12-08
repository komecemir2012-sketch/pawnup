import { LESSONS } from '@shared/data/lessons'
import { lessonKey, type LessonProgress } from '@shared/lessons'
import { api } from '@/lib/api'

export type ProgressMap = Record<string, LessonProgress | undefined>

/** Tüm derslerin kayıtlı ilerlemesi (kv deposu, `lesson:<id>`). */
export async function loadLessonProgress(): Promise<ProgressMap> {
  const all = await api().store.all('lesson:')
  const out: ProgressMap = {}
  for (const l of LESSONS) {
    const v = all[lessonKey(l.id)] as LessonProgress | undefined
    if (v && typeof v === 'object') out[l.id] = v
  }
  return out
}
