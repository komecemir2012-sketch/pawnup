/**
 * Çevrimiçi profil görünümü: yalnızca hazır seçenekler (serbest metin yok → denetim gerekmez).
 * Liste `supabase/migrations/20261213000102_profile_style_presence.sql` içindeki check kısıtlarıyla aynı olmalı
 * (`tests/profileStyle.test.ts` denetler).
 */
export const AVATAR_COLORS = {
  purple: '#6D28D9',
  indigo: '#4338CA',
  blue: '#2563EB',
  teal: '#0F766E',
  green: '#15803D',
  lime: '#65A30D',
  amber: '#B45309',
  orange: '#EA580C',
  red: '#DC2626',
  pink: '#DB2777',
  brown: '#7C4A2D',
  slate: '#475569'
} as const
export type AvatarColor = keyof typeof AVATAR_COLORS
export const AVATAR_COLOR_IDS = Object.keys(AVATAR_COLORS) as AvatarColor[]

/** Unvanlar; ekranda `flair.<id>` metniyle gösterilir */
export const FLAIRS = ['learner', 'tactician', 'attacker', 'defender', 'endgame', 'gambiteer', 'speedster', 'thinker', 'puzzler', 'collector'] as const
export type Flair = (typeof FLAIRS)[number]

export const isAvatarColor = (v: unknown): v is AvatarColor => typeof v === 'string' && v in AVATAR_COLORS
export const isFlair = (v: unknown): v is Flair => typeof v === 'string' && (FLAIRS as readonly string[]).includes(v)

/** Varsayılan avatar rengi (seçim yapılmadıysa) */
export const DEFAULT_AVATAR = '#4b4847'
export const avatarHex = (c: string | null | undefined): string => (isAvatarColor(c) ? AVATAR_COLORS[c] : DEFAULT_AVATAR)
