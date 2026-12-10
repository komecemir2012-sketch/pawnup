// Toplu katalog: parça dosyaları birleştirir
import { DE_COURSES1 } from './de/courses1'
import { DE_COURSES2 } from './de/courses2'
import { DE_COURSES3 } from './de/courses3'
import { DE_LESSONS1 } from './de/lessons1'
import { DE_LESSONS2 } from './de/lessons2'
import { DE_LESSONS3 } from './de/lessons3'
import { DE_MISC } from './de/misc'
import { DE_PACKS } from './de/packs'
import { DE_TRAPS } from './de/traps'

export const DE: Record<string, string> = {
  ...DE_COURSES1,
  ...DE_COURSES2,
  ...DE_COURSES3,
  ...DE_LESSONS1,
  ...DE_LESSONS2,
  ...DE_LESSONS3,
  ...DE_MISC,
  ...DE_PACKS,
  ...DE_TRAPS,
}
