/**
 * Arena turnuvası kuralları (saf TypeScript). Uygulama (`@shared/tournament`), testler ve Edge Function aynı dosyayı
 * kullanır; puanlamanın SQL karşılığı `supabase/migrations/20261213000104_tournaments.sql` içindeki
 * `tournament_on_game_end` tetikleyicisidir (sabitler aynı olmalı, test denetler).
 *
 * Arena: belli bir süre (ör. 45 dk) boyunca oyuncular oyun bitince yeniden eşleşir. Galibiyet 2, beraberlik 1,
 * yenilgi 0 puan. Üst üste 2 galibiyetten sonra "ateş" (seri): sonraki oyunların puanı ikiye katlanır,
 * beraberlik ya da yenilgi seriyi bitirir. Bitiş saatinden önce başlayan oyunlar sayılır.
 */
export type ArenaOutcome = 'win' | 'draw' | 'loss'

export const ARENA = {
  win: 2,
  draw: 1,
  loss: 0,
  /** Bu kadar üst üste galibiyetten sonra puanlar ikiye katlanır */
  fireAfter: 2,
  /** Bitişe bu kadar kala yeni eşleşme yapılmaz */
  pairingCutoffMs: 30_000,
  /** Kuyrukta "buradayım" süresi (uygulama 2 sn'de bir yeniler) */
  queueFreshMs: 10_000,
  /** Son rakiple hemen yeniden eşleşmemek için bekleme */
  rematchAvoidMs: 15_000
} as const

/** Düzenli turnuvalar: her saat başı, 45 dk; süre kontrolü saate göre sırayla (UTC saat % 4) */
export const ARENA_SCHEDULE = {
  durationMin: 45,
  rotation: ['3+0', '3+2', '5+0', '10+0'] as const,
  /** Kaç saat ilerisi hazır tutulur */
  aheadHours: 24
}

export interface ArenaScore {
  points: number
  streak: number
  /** Bu oyun "ateş" altında mı oynandı (puan ikiye katlandı) */
  fire: boolean
}

/** Bir oyunun turnuva puanı. `streak` = oyundan önceki üst üste galibiyet sayısı. */
export function arenaScore(streak: number, outcome: ArenaOutcome): ArenaScore {
  const fire = streak >= ARENA.fireAfter
  const base = ARENA[outcome]
  return { points: fire ? base * 2 : base, streak: outcome === 'win' ? streak + 1 : 0, fire }
}

export function outcomeFor(result: string | null, color: 'w' | 'b'): ArenaOutcome | null {
  if (result === '1/2-1/2') return 'draw'
  if (result === '1-0') return color === 'w' ? 'win' : 'loss'
  if (result === '0-1') return color === 'b' ? 'win' : 'loss'
  return null
}

export interface TournamentTimes {
  starts_at: string
  ends_at: string
}

export type TournamentState = 'upcoming' | 'running' | 'finished'

export function tournamentState(t: TournamentTimes, now: number): TournamentState {
  if (now < Date.parse(t.starts_at)) return 'upcoming'
  if (now >= Date.parse(t.ends_at)) return 'finished'
  return 'running'
}

/** Yeni eşleşme yapılabilir mi (turnuva sürüyor ve bitişe yeterince var) */
export function canPair(t: TournamentTimes, now: number): boolean {
  return tournamentState(t, now) === 'running' && Date.parse(t.ends_at) - now > ARENA.pairingCutoffMs
}

/** Kalan süre (ms; başlamadıysa başlangıca, sürüyorsa bitişe) */
export function timeLeft(t: TournamentTimes, now: number): number {
  const s = tournamentState(t, now)
  if (s === 'upcoming') return Date.parse(t.starts_at) - now
  if (s === 'running') return Date.parse(t.ends_at) - now
  return 0
}

export interface StandingRow {
  user_id: string
  score: number
  games: number
  wins: number
  draws: number
  losses: number
  streak: number
  joined_at: string
}

/**
 * Sıralama: puan, sonra galibiyet, sonra daha az oyun (aynı puana daha az oyunla ulaşan önde), sonra katılış sırası.
 * Eşit olanlar aynı sırayı paylaşmaz (tablo kararlı olsun diye katılış sırası son ölçüt).
 */
export function rankStandings<T extends StandingRow>(rows: readonly T[]): (T & { rank: number })[] {
  return [...rows]
    .sort((a, b) => b.score - a.score || b.wins - a.wins || a.games - b.games || Date.parse(a.joined_at) - Date.parse(b.joined_at))
    .map((r, i) => ({ ...r, rank: i + 1 }))
}

/** Saat başı turnuva yuvası: anahtar, süre kontrolü, zamanlar (SQL `tournament_schedule` ile aynı kural) */
export function arenaSlot(hourStartMs: number): { slot_key: string; tc: string; starts_at: string; ends_at: string } {
  const start = new Date(Math.floor(hourStartMs / 3_600_000) * 3_600_000)
  const tc = ARENA_SCHEDULE.rotation[start.getUTCHours() % ARENA_SCHEDULE.rotation.length]
  const end = new Date(start.getTime() + ARENA_SCHEDULE.durationMin * 60_000)
  return { slot_key: `arena-${start.toISOString().slice(0, 13)}`, tc, starts_at: start.toISOString(), ends_at: end.toISOString() }
}

/** Şu andan itibaren açık / gelecek yuvalar (bitmemiş olanlar) */
export function upcomingSlots(now: number, hours = ARENA_SCHEDULE.aheadHours): ReturnType<typeof arenaSlot>[] {
  const out: ReturnType<typeof arenaSlot>[] = []
  const first = Math.floor(now / 3_600_000) * 3_600_000
  for (let h = 0; h <= hours; h++) {
    const s = arenaSlot(first + h * 3_600_000)
    if (Date.parse(s.ends_at) > now) out.push(s)
  }
  return out
}
