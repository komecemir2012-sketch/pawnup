/**
 * Çevrilmesi gereken bütün içerik metinlerini toplar (yalnızca test ve `npm run i18n:content` kullanır;
 * uygulama paketine girmez).
 */
import { LESSONS, LEVEL_INFO } from '../data/lessons'
import { COURSE_GROUPS, OPENING_COURSES } from '../data/courses'
import { REPERTOIRE_PACKS } from '../data/repertoirePacks'
import { GLOSSARY } from '../data/glossary'
import { DRILL_GROUPS, ENDGAME_DRILLS } from '../data/endgames'
import { MODEL_GAMES } from '../data/modelGames'
import { BADGES } from '../insights'
import { CONTENT_FIELDS, contentKey } from './content'

export interface ContentString {
  key: string
  text: string
  /** İlk görüldüğü yer (hata iletileri için) */
  where: string
}

const PROSE = /[A-Za-zÇĞİÖŞÜçğıöşü]{2,}/

function pushText(out: Map<string, ContentString>, text: string, where: string): void {
  const t = text.replace(/\s+/g, ' ').trim()
  if (!t || !PROSE.test(t)) return
  const key = contentKey(t)
  if (!out.has(key)) out.set(key, { key, text: t, where })
}

function scan(out: Map<string, ContentString>, v: unknown, where: string, fields: Set<string>): void {
  if (Array.isArray(v)) return v.forEach((x, i) => scan(out, x, `${where}[${i}]`, fields))
  if (v === null || typeof v !== 'object') return
  for (const [k, x] of Object.entries(v)) {
    const at = `${where}.${k}`
    if (fields.has(k)) {
      const list = typeof x === 'string' ? [x] : Array.isArray(x) && x.every((y) => typeof y === 'string') ? (x as string[]) : null
      if (list) {
        for (const s of list) {
          if (k === 'lines') for (const m of s.matchAll(/\{([^}]*)\}/g)) pushText(out, m[1], at)
          else pushText(out, s, at)
        }
        continue
      }
    }
    scan(out, x, at, fields)
  }
}

export function collectContentStrings(): ContentString[] {
  const out = new Map<string, ContentString>()
  const fields = new Set<string>(CONTENT_FIELDS)
  const glossFields = new Set<string>(['term', 'def'])
  scan(out, LESSONS, 'lessons', fields)
  scan(out, LEVEL_INFO, 'levels', fields)
  scan(out, OPENING_COURSES, 'courses', fields)
  scan(out, COURSE_GROUPS, 'courseGroups', fields)
  scan(out, REPERTOIRE_PACKS, 'packs', fields)
  scan(out, GLOSSARY, 'glossary', glossFields)
  scan(out, ENDGAME_DRILLS, 'endgames', fields)
  scan(out, DRILL_GROUPS, 'drillGroups', fields)
  scan(out, MODEL_GAMES, 'modelGames', fields)
  scan(
    out,
    BADGES.map((b) => ({ name: b.name, desc: b.desc })),
    'badges',
    fields
  )
  return [...out.values()]
}
