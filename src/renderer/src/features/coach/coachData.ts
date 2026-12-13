import { useCallback, useEffect, useState } from 'react'
import { ENDGAME_DRILLS } from '@shared/data/endgames'
import { LESSONS } from '@shared/data/lessons'
import { mistakeProfile, playerMistakes, type MistakeProfile, type ProfileGame } from '@shared/mistakes'
import { parseStoredPlan, planKey, planNeedsRebuild, weekStartOf, weeklyPlan, type StoredPlan } from '@shared/studyPlan'
import type { StatsRaw } from '@shared/insights'
import { lineOf } from '@/features/review/line'
import { userColorOf } from '@/features/review/reviewQueue'
import { useReviewQueue } from '@/features/review/reviewQueue'
import { api } from '@/lib/api'

/** Hata profili için bakılan en çok oyun */
export const PROFILE_GAMES = 20

/** Son incelenen oyunlardan hata olayları (en yeni önce). Bozuk PGN'li ya da rengi bilinmeyen oyunlar atlanır. */
export async function loadProfileGames(limit = PROFILE_GAMES): Promise<ProfileGame[]> {
  const page = await api().games.query({ reviewed: true, limit: limit + 10 })
  const out: ProfileGame[] = []
  for (const g of page.items) {
    if (out.length >= limit) break
    const color = userColorOf(g)
    if (!color) continue
    const detail = await api().games.get(g.id)
    if (!detail?.review) continue
    try {
      out.push({
        id: g.id,
        createdAt: g.createdAt,
        accuracy: g.accuracy ? Math.round(g.accuracy[color]) : null,
        mistakes: playerMistakes(detail.review, lineOf(detail.pgn).moves, color)
      })
    } catch {
      // bozuk kayıt: atla
    }
  }
  return out
}

/** Hata profili (inceleme bitince yenilenir) */
export function useMistakeProfile(themes: StatsRaw['themes'] | undefined): { profile: MistakeProfile | null; games: ProfileGame[] | null } {
  const [games, setGames] = useState<ProfileGame[] | null>(null)
  const finished = useReviewQueue((s) => Object.values(s.finished).reduce((a, b) => a + b, 0))
  useEffect(() => {
    let alive = true
    void loadProfileGames()
      .then((g) => alive && setGames(g))
      .catch(() => alive && setGames([]))
    return () => {
      alive = false
    }
  }, [finished])
  return { games, profile: games && themes ? mistakeProfile(games, themes) : null }
}

/**
 * Bu haftanın programı: kayıtlıysa o (hafta içinde değişmez), yoksa hata profilinden kurulur ve kaydedilir.
 * Profil yalnızca gerektiğinde hesaplanır (ana sayfa her açılışta 20 oyunu taramasın): `profile` verilmişse o,
 * verilmemişse kayıt yoksa `loadProfileGames` ile. `regen` programı yeniden kurar (işaretler korunur).
 */
export function useWeeklyPlan(
  raw: StatsRaw | null,
  profile: MistakeProfile | null | undefined,
  dailyPuzzles: number,
  rating: number
): { stored: StoredPlan | null; toggle: (id: string) => void; regen: () => void } {
  const week = weekStartOf(new Date())
  const [stored, setStored] = useState<StoredPlan | null>(null)

  const build = useCallback(
    (prof: MistakeProfile | null, checked: string[]): StoredPlan | null => {
      if (!raw) return null
      const done = new Set(raw.lessonsDone)
      const won = new Set(raw.endgamesWon)
      return {
        version: 1,
        checked,
        basis: prof?.games ?? 0,
        plan: weeklyPlan({
          weekStart: week,
          profile: prof,
          rating,
          dailyPuzzles,
          nextLessons: LESSONS.filter((l) => !done.has(l.id)).map((l) => l.id),
          endgames: ENDGAME_DRILLS.filter((d) => !won.has(d.id)).map((d) => d.id),
          openingsDue: raw.due.openings > 0
        })
      }
    },
    [raw, rating, dailyPuzzles, week]
  )
  const getProfile = useCallback(async (): Promise<MistakeProfile> => {
    if (profile) return profile
    return mistakeProfile(await loadProfileGames().catch(() => []), raw?.themes ?? [])
  }, [profile, raw])

  const ready = raw !== null && profile !== null
  useEffect(() => {
    if (!ready) return
    let alive = true
    void (async () => {
      const s = parseStoredPlan(await api().store.get(planKey(week)), week)
      if (!alive) return
      // incelenmiş oyun sayısı (bot + içe aktarılan + çevrimiçi): az veriyle kurulmuş plan yenilensin mi
      const reviewed = s ? (await api().games.query({ reviewed: true, limit: 1 }).catch(() => null))?.total ?? 0 : 0
      if (!alive) return
      if (s && !planNeedsRebuild(s, reviewed)) return setStored(s)
      const fresh = build(await getProfile(), s?.checked ?? [])
      if (!alive || !fresh) return
      setStored(fresh)
      void api().store.set(planKey(week), fresh)
    })()
    return () => {
      alive = false
    }
    // hafta boyunca kayıtlı plan kullanılır; yalnızca veriler ilk hazır olduğunda bakılır
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, week])

  const save = (s: StoredPlan): void => {
    setStored(s)
    void api().store.set(planKey(week), s)
  }
  return {
    stored,
    toggle: (id) => {
      if (!stored) return
      const has = stored.checked.includes(id)
      save({ ...stored, checked: has ? stored.checked.filter((x) => x !== id) : [...stored.checked, id] })
    },
    regen: () => {
      void getProfile().then((p) => {
        const fresh = build(p, stored?.checked ?? [])
        if (fresh) save(fresh)
      })
    }
  }
}
