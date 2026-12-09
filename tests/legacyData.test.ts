import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { migrateLegacyData } from '../src/main/legacyData'

function setup(): { appData: string; legacy: string; fresh: string } {
  const appData = mkdtempSync(join(tmpdir(), 'pawnup-mig-'))
  const legacy = join(appData, 'Hamle')
  const fresh = join(appData, 'PawnUp')
  mkdirSync(legacy, { recursive: true })
  mkdirSync(fresh, { recursive: true })
  return { appData, legacy, fresh }
}

describe('eski (Hamle) veri klasörünün taşınması', () => {
  it('yeni klasör boşsa profiller kopyalanır, eski klasör kalır, önbellek kopyalanmaz', () => {
    const { appData, legacy, fresh } = setup()
    writeFileSync(join(legacy, 'profiles.json'), '{"profiles":[]}')
    mkdirSync(join(legacy, 'profiles', 'p1'), { recursive: true })
    writeFileSync(join(legacy, 'profiles', 'p1', 'hamle.db'), 'db')
    mkdirSync(join(legacy, 'Cache'))
    expect(migrateLegacyData(appData, fresh).sort()).toEqual(['profiles', 'profiles.json'])
    expect(readFileSync(join(fresh, 'profiles', 'p1', 'hamle.db'), 'utf8')).toBe('db')
    expect(existsSync(join(fresh, 'Cache'))).toBe(false)
    expect(existsSync(join(legacy, 'profiles.json'))).toBe(true)
  })

  it('yeni klasörde zaten veri varsa hiçbir şey yapılmaz', () => {
    const { appData, legacy, fresh } = setup()
    writeFileSync(join(legacy, 'profiles.json'), 'old')
    writeFileSync(join(fresh, 'profiles.json'), 'new')
    expect(migrateLegacyData(appData, fresh)).toEqual([])
    expect(readFileSync(join(fresh, 'profiles.json'), 'utf8')).toBe('new')
  })

  it('eski klasör yoksa ya da boşsa hiçbir şey yapılmaz', () => {
    const appData = mkdtempSync(join(tmpdir(), 'pawnup-mig-'))
    expect(migrateLegacyData(appData, join(appData, 'PawnUp'))).toEqual([])
    const { appData: a2, fresh } = setup()
    expect(migrateLegacyData(a2, fresh)).toEqual([])
  })
})
