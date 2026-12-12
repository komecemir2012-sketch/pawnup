import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import type { CloudError, LiveColorChoice, LiveGame } from '@shared/cloud'
import { LIVE_TIME_CONTROLS } from '@shared/liveGame'
import { gameLink } from '../../../../../supabase/functions/_shared/social'
import { Icon } from '@/components/Icon'
import { Modal } from '@/components/Modal'
import { useT, type TKey } from '@/i18n'
import { api } from '@/lib/api'
import { toast } from '@/store/toast'
import { useFriendRequests } from '@/store/friendRequests'
import { tcLabel, useDisplayName } from './parts'

const errKey = (e: CloudError): TKey => `online.err.${e}` as TKey

/**
 * Rövanş: biten oyunda iki oyuncu da isterse renkler değişmiş yeni oyun açılır ve ikisi de oraya geçer.
 * Durum oyun satırından gelir (`rematch_offer`, `rematch_id`), bu yüzden rakibin isteği canlı görünür.
 */
export function RematchPanel({ game, myColor }: { game: LiveGame; myColor: 'w' | 'b' }): React.JSX.Element | null {
  const t = useT()
  const nav = useNavigate()
  const [busy, setBusy] = useState(false)
  const opp = myColor === 'w' ? 'b' : 'w'

  // rövanş açıldı (kim kabul ettiyse): iki taraf da yeni oyuna geçer. Eski bir oyunu sonradan açınca
  // (rövanşı çoktan oynanmış) yönlendirme yok, yalnızca bağlantı görünür.
  const initialRematch = useRef(game.rematch_id ?? null)
  useEffect(() => {
    if (game.rematch_id && game.rematch_id !== initialRematch.current) {
      toast(t('rematch.starting'), 'success')
      nav(`/online/game/${game.rematch_id}`, { replace: true })
    }
  }, [game.rematch_id, nav, t])

  if (game.status !== 'finished' || !game.white_id || !game.black_id) return null
  if (game.rematch_id) {
    return (
      <button className="btn" onClick={() => nav(`/online/game/${game.rematch_id}`)} data-testid="rematch-open">
        <Icon name="repeat" size={18} />
        <span>{t('rematch.ask')}</span>
      </button>
    )
  }

  const ask = async (): Promise<void> => {
    setBusy(true)
    try {
      const r = await api().cloud.live.rematch(game.id)
      if (!r.ok) return toast(t(errKey(r.error)), 'error')
      if (r.value.gameId) nav(`/online/game/${r.value.gameId}`, { replace: true })
    } finally {
      setBusy(false)
    }
  }
  const decline = async (): Promise<void> => {
    setBusy(true)
    try {
      const r = await api().cloud.live.declineRematch(game.id)
      if (!r.ok) toast(t(errKey(r.error)), 'error')
    } finally {
      setBusy(false)
    }
  }

  if (game.rematch_offer === 'no') {
    return (
      <p className="muted small" data-testid="rematch-declined">
        {t('rematch.declined')}
      </p>
    )
  }
  if (game.rematch_offer === opp) {
    return (
      <div className="notice rematch-offer" data-testid="rematch-offer">
        <p>
          <strong>{t('rematch.fromOpp')}</strong>
        </p>
        <div className="form-actions">
          <button className="btn primary" disabled={busy} onClick={() => void ask()} data-testid="rematch-accept">
            <Icon name="repeat" size={18} />
            <span>{t('rematch.accept')}</span>
          </button>
          <button className="btn" disabled={busy} onClick={() => void decline()} data-testid="rematch-decline">
            {t('rematch.decline')}
          </button>
        </div>
      </div>
    )
  }
  if (game.rematch_offer === myColor) {
    return (
      <p className="notice" data-testid="rematch-sent">
        {t('rematch.sent')}
      </p>
    )
  }
  return (
    <button className="btn primary big rematch-btn" disabled={busy} onClick={() => void ask()} data-testid="rematch-ask">
      <Icon name="repeat" size={18} />
      <span>{t('rematch.ask')}</span>
    </button>
  )
}

/**
 * Oyunu paylaş: pawnup.net/play bağlantısı (giriş yapmadan da izlenir). Telefonda sistem paylaşım menüsü,
 * diğerlerinde panoya kopyalama.
 */
export function ShareGameButton({ game, className = 'btn' }: { game: LiveGame; className?: string }): React.JSX.Element {
  const t = useT()
  const show = useDisplayName()
  const share = async (): Promise<void> => {
    const url = gameLink(game.id)
    const text = t('share.text', { white: show(game.white?.username), black: show(game.black?.username) })
    const nav = globalThis.navigator as Navigator | undefined
    if (nav?.share && nav.maxTouchPoints > 0) {
      try {
        await nav.share({ title: 'PawnUp', text, url })
        return
      } catch {
        // kullanıcı vazgeçti ya da desteklenmiyor: panoya kopyala
      }
    }
    await api().files.copyText(url)
    toast(t('share.copied'), 'success')
  }
  return (
    <button className={className} onClick={() => void share()} data-testid="live-share">
      <Icon name="share" size={18} />
      <span>{t('share.link')}</span>
    </button>
  )
}

/** Arkadaşa meydan okuma: süre ve renk seçilir, bekleyen oyun açılır */
export function ChallengeDialog({ friend, onClose }: { friend: { id: string; username: string }; onClose: () => void }): React.JSX.Element {
  const t = useT()
  const nav = useNavigate()
  const show = useDisplayName()
  const [tc, setTc] = useState('5+3')
  const [color, setColor] = useState<LiveColorChoice>('random')
  const [busy, setBusy] = useState(false)
  const send = async (): Promise<void> => {
    setBusy(true)
    try {
      const r = await api().cloud.live.challenge(friend.id, tc, color)
      if (!r.ok) return toast(t(errKey(r.error)), 'error')
      onClose()
      nav(`/online/game/${r.value.gameId}`)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal title={t('challenge.title', { name: show(friend.username) })} onClose={onClose}>
      <div data-testid="challenge-dialog">
        <div className="field">
          <span>{t('live.timeControl')}</span>
          <div className="segmented small wrap" role="radiogroup">
            {LIVE_TIME_CONTROLS.map((x) => (
              <button key={x.id} className={tc === x.id ? 'active' : ''} aria-pressed={tc === x.id} onClick={() => setTc(x.id)} data-testid={`challenge-tc-${x.id}`}>
                {x.id}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <span>{t('live.color')}</span>
          <div className="segmented small" role="radiogroup">
            {(['w', 'random', 'b'] as const).map((c) => (
              <button key={c} className={color === c ? 'active' : ''} aria-pressed={color === c} onClick={() => setColor(c)}>
                {t(`live.color.${c}`)}
              </button>
            ))}
          </div>
        </div>
        <div className="form-actions">
          <button className="btn" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button className="btn primary" disabled={busy} onClick={() => void send()} data-testid="challenge-send">
            {t('challenge.send')}
          </button>
        </div>
      </div>
    </Modal>
  )
}

const INCOMING_EVERY_MS = 15_000

/**
 * Bana gelen meydan okumalar: giriş yapılmışken her ekranda sağ altta kart olarak görünür
 * (oyun ekranında değil, oyun bölünmesin). 15 sn'de bir sorulur.
 */
export function ChallengeInbox(): React.JSX.Element | null {
  const t = useT()
  const show = useDisplayName()
  const nav = useNavigate()
  const { pathname } = useLocation()
  const [games, setGames] = useState<LiveGame[]>([])
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const alive = useRef(true)
  const inGame = pathname.startsWith('/online/game/')

  const load = useCallback(async () => {
    const st = await api().cloud.status()
    if (st.state !== 'signedIn' || st.user.guest) return setGames([])
    const r = await api().cloud.live.incoming()
    if (alive.current && r.ok) setGames(r.value)
  }, [])
  useEffect(() => {
    alive.current = true
    void load()
    const id = setInterval(() => void load(), INCOMING_EVERY_MS)
    return () => {
      alive.current = false
      clearInterval(id)
    }
  }, [load])

  const shown = games.filter((g) => !hidden.has(g.id))
  if (inGame || shown.length === 0) return null
  const g = shown[0]
  const from = g.white ?? g.black
  const accept = async (): Promise<void> => {
    const r = await api().cloud.live.acceptChallenge(g.id)
    setHidden((h) => new Set(h).add(g.id))
    if (!r.ok) return toast(t(errKey(r.error)), 'error')
    nav(`/online/game/${r.value.gameId}`)
  }
  const decline = async (): Promise<void> => {
    setHidden((h) => new Set(h).add(g.id))
    await api().cloud.live.declineChallenge(g.id)
  }
  return (
    <div className="challenge-inbox card" role="alert" data-testid="challenge-inbox">
      <Icon name="users" size={22} />
      <div className="grow">
        <p>{t('challenge.incoming', { name: show(from?.username), tc: tcLabel(g) })}</p>
        <div className="form-actions">
          <button className="btn" onClick={() => void decline()} data-testid="challenge-decline">
            {t('challenge.decline')}
          </button>
          <button className="btn primary" onClick={() => void accept()} data-testid="challenge-accept">
            {t('challenge.accept')}
          </button>
        </div>
      </div>
    </div>
  )
}

const FRIEND_REQUESTS_EVERY_MS = 30_000

/**
 * Gelen arkadaşlık isteklerini 30 sn'de bir sorar ve `useFriendRequests` deposuna yazar (rozetler buradan okur).
 * Yeni bir istek gelince bir kez bildirim gösterir. İlk yüklemede bildirim yok, yalnızca rozet.
 */
export function FriendRequestWatcher(): null {
  const t = useT()
  const show = useDisplayName()
  const seen = useRef<Set<string> | null>(null)
  const tRef = useRef({ t, show })
  tRef.current = { t, show }

  const load = useCallback(async () => {
    const st = await api().cloud.status()
    if (st.state !== 'signedIn' || st.user.guest) {
      seen.current = null
      return useFriendRequests.getState().set([])
    }
    const r = await api().cloud.live.friends()
    if (!r.ok) return
    const incoming = r.value.incoming
    useFriendRequests.getState().set(incoming)
    const prev = seen.current
    seen.current = new Set(incoming.map((f) => f.id))
    if (!prev) return
    const fresh = incoming.filter((f) => !prev.has(f.id))
    if (fresh.length > 0) {
      const { t: tt, show: sh } = tRef.current
      toast(tt('friends.newRequest', { name: sh(fresh[0].username) }), 'info', 6000)
    }
  }, [])
  useEffect(() => {
    void load()
    const id = setInterval(() => void load(), FRIEND_REQUESTS_EVERY_MS)
    return () => clearInterval(id)
  }, [load])
  return null
}
