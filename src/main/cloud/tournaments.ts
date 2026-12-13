import type { SupabaseClient } from '@supabase/supabase-js'
import type { CloudResult, RatingCategory, TournamentDetail, TournamentInfo, TournamentStanding } from '../../shared/cloud'
import { rankStandings } from '../../../supabase/functions/_shared/tournament'
import { LIVE_FUNCTION, mapFunctionError } from './live'

/**
 * Arena turnuvaları (ana süreç ve web ortak). Okumalar RLS'li tablolardan, katılma/ayrılma security definer
 * RPC'lerle, eşleşme live-game `tseek/tunseek` ile. Electron/Node bağımlılığı yok (web de kullanır).
 */
interface TournamentRow {
  id: string
  tc: string
  category: RatingCategory
  starts_at: string
  ends_at: string
}
interface PlayerRow {
  tournament_id: string
  user_id: string
  score: number
  games: number
  wins: number
  draws: number
  losses: number
  streak: number
  rating: number
  active: boolean
  joined_at: string
}

export function createTournamentService(client: SupabaseClient) {
  const myId = async (): Promise<string | null> => {
    try {
      const { data } = await client.auth.getSession()
      return data.session?.user.id ?? null
    } catch {
      return null
    }
  }

  async function invoke<T>(body: Record<string, unknown>): Promise<CloudResult<T>> {
    try {
      const { data, error } = await client.functions.invoke(LIVE_FUNCTION, { body })
      if (error) {
        let code: unknown
        try {
          code = ((await (error as { context?: Response }).context?.json()) as { error?: string })?.error
        } catch {
          return { ok: false, error: error.name === 'FunctionsFetchError' ? 'network' : 'gameError' }
        }
        return { ok: false, error: mapFunctionError(code) }
      }
      const d = data as { ok: boolean; value?: T; error?: string }
      return d.ok ? { ok: true, value: d.value as T } : { ok: false, error: mapFunctionError(d.error) }
    } catch {
      return { ok: false, error: 'network' }
    }
  }

  const info = (t: TournamentRow, players: PlayerRow[], uid: string | null): TournamentInfo => {
    const mine = uid ? players.find((p) => p.tournament_id === t.id && p.user_id === uid) : undefined
    return {
      id: t.id,
      tc: t.tc,
      category: t.category,
      startsAt: t.starts_at,
      endsAt: t.ends_at,
      players: players.filter((p) => p.tournament_id === t.id).length,
      joined: !!mine,
      active: mine?.active === true
    }
  }

  return {
    async list(): Promise<CloudResult<TournamentInfo[]>> {
      try {
        const uid = await myId()
        const since = new Date(Date.now() - 3 * 3_600_000).toISOString()
        const until = new Date(Date.now() + 6 * 3_600_000).toISOString()
        const { data, error } = await client
          .from('tournaments')
          .select('id, tc, category, starts_at, ends_at')
          .gt('ends_at', since)
          .lt('starts_at', until)
          .order('starts_at', { ascending: true })
          .limit(20)
        if (error) return { ok: false, error: 'network' }
        const rows = (data ?? []) as TournamentRow[]
        const ids = rows.map((r) => r.id)
        const { data: ps } = ids.length
          ? await client.from('tournament_players').select('tournament_id, user_id, active').in('tournament_id', ids)
          : { data: [] }
        return { ok: true, value: rows.map((r) => info(r, (ps ?? []) as PlayerRow[], uid)) }
      } catch {
        return { ok: false, error: 'network' }
      }
    },

    async get(id: unknown): Promise<CloudResult<TournamentDetail>> {
      try {
        const tid = String(id)
        const uid = await myId()
        const [t, p, g] = await Promise.all([
          client.from('tournaments').select('id, tc, category, starts_at, ends_at').eq('id', tid).maybeSingle(),
          client
            .from('tournament_players')
            .select('tournament_id, user_id, score, games, wins, draws, losses, streak, rating, active, joined_at')
            .eq('tournament_id', tid)
            .limit(500),
          client.from('games').select('id').eq('tournament_id', tid).eq('status', 'active').limit(20)
        ])
        if (t.error || p.error) return { ok: false, error: 'network' }
        if (!t.data) return { ok: false, error: 'notFound' }
        const players = (p.data ?? []) as PlayerRow[]
        const ids = players.map((x) => x.user_id)
        const names = new Map<string, string>()
        for (let i = 0; i < ids.length; i += 100) {
          const { data } = await client.from('profiles').select('id, username').in('id', ids.slice(i, i + 100))
          for (const r of (data ?? []) as { id: string; username: string }[]) names.set(r.id, r.username)
        }
        const standings: TournamentStanding[] = rankStandings(players).map((r) => ({
          rank: r.rank,
          userId: r.user_id,
          username: names.get(r.user_id) ?? '?',
          score: r.score,
          games: r.games,
          wins: r.wins,
          draws: r.draws,
          losses: r.losses,
          streak: r.streak,
          rating: Math.round(Number(r.rating)),
          active: r.active
        }))
        return {
          ok: true,
          value: { ...info(t.data as TournamentRow, players, uid), standings, liveGameIds: ((g.data ?? []) as { id: string }[]).map((x) => x.id) }
        }
      } catch {
        return { ok: false, error: 'network' }
      }
    },

    async join(id: unknown): Promise<CloudResult> {
      try {
        const { data, error } = await client.rpc('tournament_join', { p_tournament: String(id) })
        if (error) return { ok: false, error: 'network' }
        if (data === 'joined') return { ok: true, value: undefined }
        return { ok: false, error: data === 'guest' ? 'guest' : data === 'finished' ? 'tooLate' : 'notFound' }
      } catch {
        return { ok: false, error: 'network' }
      }
    },

    async leave(id: unknown): Promise<CloudResult> {
      try {
        const { error } = await client.rpc('tournament_leave', { p_tournament: String(id) })
        return error ? { ok: false, error: 'network' } : { ok: true, value: undefined }
      } catch {
        return { ok: false, error: 'network' }
      }
    },

    seek: (id: unknown) => invoke<{ gameId: string | null }>({ op: 'tseek', tournamentId: String(id) }),

    async unseek(): Promise<void> {
      await invoke<void>({ op: 'tunseek' })
    }
  }
}
export type TournamentService = ReturnType<typeof createTournamentService>
