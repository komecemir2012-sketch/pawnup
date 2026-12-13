/**
 * live-game: arena turnuvası işlemleri (index.ts yalnızca yönlendirir).
 * `tseek`: turnuvanın eşleşme kuyruğuna gir / "buradayım" de; eşleşince oyun kimliği döner (uygulama 2 sn'de bir sorar).
 * `tunseek`: kuyruktan çık. Katılma/ayrılma istemciden doğrudan `tournament_join/leave` RPC'leriyle; puan tetikleyicide.
 */
import type { SupabaseClient } from '@supabase/supabase-js'

export const TOURNAMENT_OPS: ReadonlySet<string> = new Set(['tseek', 'tunseek'])

export interface TournamentCtx {
  admin: SupabaseClient
  userId: string
  guest: boolean
  body: Record<string, unknown>
  ratingOf: (userId: string, category: string) => Promise<{ rating: number; rd: number }>
  json: (status: number, body: Record<string, unknown>) => Response
  fail: (error: string, status?: number) => Response
}

export async function handleTournamentOp(ctx: TournamentCtx): Promise<Response> {
  const { admin, userId, body, json, fail } = ctx
  switch (body.op) {
    case 'tseek': {
      if (ctx.guest) return fail('guest')
      const id = String(body.tournamentId ?? '')
      const { data: t } = await admin.from('tournaments').select('id, category').eq('id', id).maybeSingle()
      if (!t) return fail('notFound')
      const me = await ctx.ratingOf(userId, t.category)
      const { data, error } = await admin.rpc('tournament_seek', { p_user: userId, p_tournament: id, p_rating: me.rating })
      if (error) return fail('db', 500)
      return json(200, { ok: true, value: { gameId: (data as string | null) ?? null } })
    }
    case 'tunseek': {
      await admin.from('tournament_queue').delete().eq('user_id', userId)
      return json(200, { ok: true })
    }
    default:
      return fail('badRequest')
  }
}
