// Toplu katalog: parça dosyaları birleştirir
import { EN_COURSES1 } from './en/courses1'
import { EN_COURSES2 } from './en/courses2'
import { EN_COURSES3 } from './en/courses3'
import { EN_LESSONS1 } from './en/lessons1'
import { EN_LESSONS2 } from './en/lessons2'
import { EN_LESSONS3 } from './en/lessons3'
import { EN_MISC } from './en/misc'
import { EN_PACKS } from './en/packs'
import { EN_TRAPS } from './en/traps'

export const EN: Record<string, string> = {
  ...EN_COURSES1,
  ...EN_COURSES2,
  ...EN_COURSES3,
  ...EN_LESSONS1,
  ...EN_LESSONS2,
  ...EN_LESSONS3,
  ...EN_MISC,
  ...EN_PACKS,
  ...EN_TRAPS,
}
