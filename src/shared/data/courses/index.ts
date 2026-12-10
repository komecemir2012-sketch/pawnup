import { OPEN_GAMES } from './openGames'
import { SICILIAN } from './sicilian'
import { SEMI_OPEN } from './semiOpen'
import { CLOSED } from './closed'
import { INDIAN } from './indian'
import { FLANK } from './flank'
import { TRAPS } from './traps'
import type { OpeningCourse } from './types'

export * from './types'

/** Açılış kütüphanesindeki bütün kurslar (gruplara göre sıralı) */
export const OPENING_COURSES: OpeningCourse[] = [
  ...OPEN_GAMES,
  ...SICILIAN,
  ...SEMI_OPEN,
  ...CLOSED,
  ...INDIAN,
  ...FLANK,
  ...TRAPS
]

export const courseById = (id: string): OpeningCourse | undefined => OPENING_COURSES.find((c) => c.id === id)

/** Arama için küçük harfe çevirip Türkçe/İngilizce aksanları sadeleştirir */
export function normalizeSearch(s: string): string {
  return s
    .toLocaleLowerCase('tr')
    .replace(/̇/g, '')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[éè]/g, 'e')
    .replace(/[’'`.,()]/g, '')
    .replace(/[-–]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Satırlardaki hamleleri (yorumsuz, numarasız) tek metin olarak döndürür: "e4 e5 nf3 ..." */
function movesText(c: OpeningCourse): string {
  return c.lines
    .map((l) =>
      l
        .replace(/\{[^}]*\}/g, ' ')
        .replace(/\d+\.(\.\.)?/g, ' ')
        .replace(/[?!]+/g, '')
    )
    .join(' ')
    .replace(/\s+/g, ' ')
}

/**
 * Kursun aranabilir metni. Ad (Türkçe + İngilizce), ECO, açıklama ve hamleler. Hamle araması için
 * "1.e4 c5" gibi yazımlar da çalışsın diye numaralar atılır.
 */
export function courseSearchText(c: OpeningCourse): string {
  return normalizeSearch([c.name, c.en, c.eco, c.desc, movesText(c)].join(' '))
}

/** Sorgudaki her kelime kursun metninde geçiyorsa eşleşir */
export function searchCourses(courses: OpeningCourse[], query: string): OpeningCourse[] {
  const q = normalizeSearch(query.replace(/\d+\.(\.\.)?/g, ' '))
  if (!q) return courses
  const words = q.split(' ')
  return courses.filter((c) => {
    const text = courseSearchText(c)
    return words.every((w) => text.includes(w))
  })
}
