import type { Lesson, LessonLevel } from '../../lessons'
import { LEVEL1 } from './level1'
import { LEVEL2 } from './level2'
import { LEVEL3 } from './level3'
import { LEVEL4 } from './level4'

/** Tüm dersler, rehberli yol sırasıyla. */
export const LESSONS: Lesson[] = [...LEVEL1, ...LEVEL2, ...LEVEL3, ...LEVEL4]

export const LEVEL_INFO: Record<LessonLevel, { name: string; range: string; desc: string; badge: string }> = {
  1: { name: 'Temeller', range: '0–600', desc: 'Tahta, taşlar, şah ve mat, özel hamleler, ilk matlar.', badge: 'Çırak' },
  2: { name: 'Taktiğe giriş', range: '600–1000', desc: 'Açılış ilkeleri, askıda taşlar, çatal, açmaz, mat kalıpları.', badge: 'Taktikçi' },
  3: { name: 'Orta seviye', range: '1000–1400', desc: 'Açarak saldırı, savunucuyu kaldırma, piyon yapısı, piyon sonları.', badge: 'Stratejist' },
  4: { name: 'İleri seviye', range: '1400–1800', desc: 'Kale sonları, zayıf kareler, açık hatlar, hesaplama, plan.', badge: 'Usta adayı' }
}

export const lessonById = (id: string): Lesson | undefined => LESSONS.find((l) => l.id === id)
