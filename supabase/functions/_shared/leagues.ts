/**
 * Haftalık lig kuralları (saf TypeScript). Uygulama (`@shared/leagues`) ve testler kullanır; SQL tarafı
 * (`supabase/migrations/20261213000103_leagues.sql` → `league_rollover`) aynı kuralları uygular, değişirse ikisi birlikte.
 *
 * - Hafta Pazartesi 00:00 (Europe/Istanbul) başlar.
 * - Puan: haftanın bitmiş dereceli çevrimiçi oyunlarında galibiyet 3, beraberlik 1, yenilgi 0.
 * - Oyuncu lige o haftaki lig ekranını ilk açışında (ya da ilk dereceli oyunundan sonra) katılır; aynı kademede
 *   en çok `GROUP_SIZE` kişilik gruplara yerleşir.
 * - Hafta bitince grupta ilk `promoteCount(n)` (puanı > 0) bir üst kademeye çıkar, son `demoteCount(n)` bir alta iner.
 */
export const LEAGUE_TIERS = ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'champion'] as const
export type LeagueTier = (typeof LEAGUE_TIERS)[number]
export const MAX_TIER = LEAGUE_TIERS.length - 1

export const GROUP_SIZE = 30
export const POINTS = { win: 3, draw: 1, loss: 0 } as const

export const tierName = (i: number): LeagueTier => LEAGUE_TIERS[Math.max(0, Math.min(MAX_TIER, Math.trunc(i)))]

/** Grupta yükselecek kişi sayısı (en az 1, en çok 5, grubun üçte biri) */
export const promoteCount = (n: number): number => (n <= 0 ? 0 : Math.max(1, Math.min(5, Math.floor(n / 3))))
/** Grupta düşecek kişi sayısı (6 kişiden küçük grupta kimse düşmez) */
export const demoteCount = (n: number): number => (n < 6 ? 0 : Math.min(5, Math.floor(n / 3)))

export interface LeagueMember {
  userId: string
  points: number
  wins: number
  /** lige katılma anı (eşitlikte önce katılan önde) */
  joinedAt: string
}

/** Sıralama: puan, sonra galibiyet, sonra önce katılan */
export function rankMembers<T extends LeagueMember>(members: readonly T[]): T[] {
  return [...members].sort(
    (a, b) => b.points - a.points || b.wins - a.wins || Date.parse(a.joinedAt) - Date.parse(b.joinedAt) || a.userId.localeCompare(b.userId)
  )
}

export type Zone = 'up' | 'stay' | 'down'

/** Sıralanmış gruptaki yerin (1'den) hafta sonu sonucu */
export function zoneOf(rank: number, n: number, tier: number, points: number): Zone {
  if (rank <= promoteCount(n) && points > 0 && tier < MAX_TIER) return 'up'
  if (rank > n - demoteCount(n) && tier > 0 && rank > promoteCount(n)) return 'down'
  return 'stay'
}

export const nextTier = (tier: number, zone: Zone): number =>
  zone === 'up' ? Math.min(MAX_TIER, tier + 1) : zone === 'down' ? Math.max(0, tier - 1) : tier

export const gamePoints = (outcome: 'win' | 'draw' | 'loss'): number => POINTS[outcome]

/** Haftanın başlangıcı (Pazartesi 00:00, İstanbul = UTC+3, yaz saati yok) → ISO tarih 'YYYY-MM-DD' */
export function leagueWeek(nowMs: number): string {
  const ist = new Date(nowMs + 3 * 3_600_000)
  const dow = (ist.getUTCDay() + 6) % 7 // Pazartesi = 0
  const start = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()) - dow * 86_400_000
  return new Date(start).toISOString().slice(0, 10)
}

/** Haftanın bitimine kalan süre (ms) */
export function msUntilWeekEnd(nowMs: number): number {
  const startUtc = Date.parse(`${leagueWeek(nowMs)}T00:00:00Z`) - 3 * 3_600_000
  return startUtc + 7 * 86_400_000 - nowMs
}
