import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import type { LiveGame } from '@shared/cloud'
import { colorOf } from '@shared/liveGame'
import { Icon } from '@/components/Icon'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { usePlay } from '@/features/play/playStore'
import { useDisplayName } from './parts'

/** Süren maç bu aralıkla ve uygulama öne gelince / ağ geri gelince yeniden sorulur */
const CHECK_EVERY_MS = 45_000

/**
 * Maça güvenilir dönüş (1.3.3): uygulama/sekme kapanıp açılınca, bağlantı kopup gelince ya da oyuncu başka bir ekrana
 * geçince, süren çevrimiçi maçı her ekranın üstünde "Maça dön" şeridiyle gösterir (içeriği örtmez). Oyun ekranındayken görünmez.
 */
export function ResumeBanner(): React.JSX.Element | null {
  const t = useT()
  const show = useDisplayName()
  const nav = useNavigate()
  const { pathname } = useLocation()
  const [game, setGame] = useState<LiveGame | null>(null)
  const [me, setMe] = useState<string | null>(null)
  const alive = useRef(true)
  // oyun ekranında ya da süren bir bot oyununun başında gösterilmez (tahtayı aşağı itmesin)
  const botPlaying = usePlay((s) => s.status === 'playing')
  const inGame = pathname.startsWith('/online/game/') || (pathname === '/play' && botPlaying)

  const load = useCallback(async () => {
    const st = await api().cloud.status()
    if (st.state !== 'signedIn') return alive.current && setGame(null)
    const r = await api().cloud.live.mine()
    if (!alive.current || !r.ok) return
    setMe(st.user.id)
    setGame(r.value.find((g) => g.status === 'active' && colorOf(g, st.user.id)) ?? null)
  }, [])

  useEffect(() => {
    alive.current = true
    const again = (): void => {
      if (document.visibilityState !== 'hidden') void load()
    }
    const timer = setInterval(again, CHECK_EVERY_MS)
    document.addEventListener('visibilitychange', again)
    window.addEventListener('online', again)
    return () => {
      alive.current = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', again)
      window.removeEventListener('online', again)
    }
  }, [load])
  // ekran değişince (ör. oyundan çıkınca) hemen sor
  useEffect(() => {
    if (!inGame) void load()
  }, [inGame, load])

  if (inGame || !game || !me) return null
  const opp = colorOf(game, me) === 'w' ? game.black : game.white
  return (
    <div className="resume-banner card" role="status" data-testid="resume-banner">
      <Icon name="play" size={20} />
      <p className="grow">{t('resume.banner', { name: show(opp?.username) })}</p>
      <button className="btn primary small" onClick={() => nav(`/online/game/${game.id}`)} data-testid="resume-go">
        {t('resume.go')}
      </button>
    </div>
  )
}
