/** Profil görünümü seçenekleri SQL check kısıtlarıyla aynı mı */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { AVATAR_COLOR_IDS, avatarHex, FLAIRS, isAvatarColor, isFlair } from '../supabase/functions/_shared/profileStyle'

const sql = readFileSync(new URL('../supabase/migrations/20261213000102_profile_style_presence.sql', import.meta.url), 'utf8')
const listIn = (constraint: string): string[] => {
  const m = new RegExp(`${constraint}[\\s\\S]*?in \\(([^)]*)\\)`).exec(sql)
  return m ? [...m[1].matchAll(/'([a-z]+)'/g)].map((x) => x[1]) : []
}

describe('profil görünümü', () => {
  it('renkler ve unvanlar SQL ile aynı', () => {
    expect(listIn('profiles_avatar_color_check')).toEqual(AVATAR_COLOR_IDS)
    expect(listIn('profiles_flair_check')).toEqual([...FLAIRS])
  })
  it('doğrulama ve varsayılan', () => {
    expect(isAvatarColor('teal')).toBe(true)
    expect(isAvatarColor('#fff')).toBe(false)
    expect(isFlair('tactician')).toBe(true)
    expect(isFlair('<script>')).toBe(false)
    expect(avatarHex(null)).toBe('#4b4847')
    expect(avatarHex('purple')).toBe('#6D28D9')
  })
})
