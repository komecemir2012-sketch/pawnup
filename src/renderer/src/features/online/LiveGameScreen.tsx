import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useNavigate, useParams } from 'react-router-dom'
import type { Key } from 'chessground/types'
import type { CloudError, LiveGame } from '@shared/cloud'
import { colorOf, opponentGone, PING_EVERY_MS, remainingMs, replay, type Color, type GameAction } from '@shared/liveGame'
import { keepNewer, safeReplay, viewMoves, type PendingMove } from '@shared/liveView'
import { Board } from '@/components/Board'
import { UserAvatar } from '@/components/BotAvatar'
import { ConfirmDialog } from '@/components/Modal'
import { MoveList } from '@/components/MoveList'
import { PlayerBar } from '@/components/PlayerBar'
import { buildPgn, pgnDate } from '@/chess/pgn'
import { materialInfo } from '@/chess/rules'
import { useT, type TKey } from '@/i18n'
import { api } from '@/lib/api'
import { playSound, soundForMove } from '@/lib/sound'
import { toast } from '@/store/toast'
import { useSettings } from '@/store/settings'
import { useBoardSize, useNow } from '@/features/play/hooks'
import { deltaText, tcLabel, useDisplayName } from './parts'
import { QuickChat } from './QuickChat'
import { ReportDialog } from './ReportDialog'
import { RematchPanel, ShareGameButton } from './social'
import { Icon } from '@/components/Icon'
import { scrollToTop } from '@/lib/scroll'
import { TournamentReturnButton } from './TournamentScreens'

const errKey = (e: CloudError): TKey => `online.err.${e}` as TKey
/** Bağlantı hatasında hamleyi yeniden gönderme aralıkları (ms) */
const RETRY_DELAYS_MS = [700, 1500, 3000, 5000]

/** Tarayıcı / işletim sistemi çevrimiçi mi (ağ kopunca uyarı gösterilir) */
function useOnline(): boolean {
  const [on, setOn] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false))
  useEffect(() => {
    const up = (): void => setOn(true)
    const down = (): void => setOn(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => {
      window.removeEventListener('online', up)
      window.removeEventListener('offline', down)
    }
  }, [])
  return on
}

/** Canlı (çevrimiçi) oyun ekranı: tahta, iki saat, hamle listesi, terk/beraberlik. Sunucu tek yetkili. */
export function LiveGameScreen(): React.JSX.Element {
  const t = useT()
  const show = useDisplayName()
  const nav = useNavigate()
  const { id = '' } = useParams()
  const [game, setGame] = useState<LiveGame | null>(null)
  const [me, setMe] = useState<string | null>(null)
  const [pending, setPending] = useState<PendingMove | null>(null)
  const [viewPly, setViewPly] = useState<number | null>(null)
  const [confirmResign, setConfirmResign] = useState(false)
  const [busy, setBusy] = useState(false)
  const [colRef, size] = useBoardSize(0)
  const claimed = useRef(-1)
  const savedLocal = useRef(false)
  const [localId, setLocalId] = useState<number | null>(null)
  const [viewers, setViewers] = useState(0)
  const [reporting, setReporting] = useState(false)
  const [reported, setReported] = useState(false)
  const premoves = useSettings((st) => st.premoves)
  const [reconnecting, setReconnecting] = useState(false)
  const online = useOnline()

  // oyun açılınca tahtanın tamamı görünsün (telefonda önceki ekranın kaydırması kalıyordu)
  useEffect(() => scrollToTop(), [id])

  // yükle + canlı dinle
  useEffect(() => {
    let alive = true
    const cloud = api().cloud
    const off = cloud.live.onGame((g) => {
      if (g.id === id && alive) setGame(keepNewer(g))
    })
    const offViewers = cloud.live.onViewers((v) => {
      if (v.gameId === id && alive) setViewers(v.count)
    })
    void cloud.status().then((s) => alive && setMe(s.state === 'signedIn' ? s.user.id : null))
    void cloud.live.get(id).then((r) => {
      if (!alive) return
      if (r.ok) setGame(keepNewer(r.value))
      else toast(t(errKey(r.error)), 'error')
    })
    void cloud.live.watch(id)
    // Telefon uyandı / sekme öne geldi / ağ geri geldi: Realtime iletisi kaçmış olabilir, oyunu hemen yeniden oku
    const resync = (): void => {
      if (document.visibilityState === 'hidden') return
      void cloud.live.get(id).then((r) => {
        if (alive && r.ok) setGame(keepNewer(r.value))
      })
    }
    document.addEventListener('visibilitychange', resync)
    window.addEventListener('online', resync)
    window.addEventListener('focus', resync)
    return () => {
      alive = false
      off()
      offViewers()
      document.removeEventListener('visibilitychange', resync)
      window.removeEventListener('online', resync)
      window.removeEventListener('focus', resync)
      void cloud.live.unwatch(id)
    }
    // t yalnızca hata metni için; dil değişince oyunu yeniden dinlemeye gerek yok
  }, [id])

  const myColor: Color | null = game && me ? colorOf(game, me) : null
  const moves = useMemo(() => (game ? viewMoves(game, pending) : []), [game, pending])
  const chess = useMemo(() => safeReplay(moves), [moves])
  const history = useMemo(() => chess.history({ verbose: true }), [chess])
  const shownPly = viewPly ?? history.length
  const shown = useMemo(() => (shownPly === history.length ? chess : safeReplay(moves.slice(0, shownPly))), [chess, moves, shownPly, history.length])

  // yeni hamle sesi
  const lastPly = useRef(0)
  useEffect(() => {
    if (history.length > lastPly.current && lastPly.current > 0) playSound(soundForMove(history[history.length - 1]))
    lastPly.current = history.length
    setViewPly(null)
  }, [history])
  // sonuç gelince bir kez: ses + yerel kütüphaneye kaydet (analiz için)
  useEffect(() => {
    if (!game || game.status !== 'finished' || savedLocal.current) return
    savedLocal.current = true
    playSound('gameEnd')
    if (!myColor) return // izleyici: kütüphaneye kaydedilmez
    void saveToLibrary(game, myColor).then((localId) => {
      if (localId) setLocalId(localId)
    })
  }, [game, myColor])
  const active = game?.status === 'active'
  const now = useNow(active ? 100 : null)
  void now
  const serverNow = Date.now() - (game?.clockSkewMs ?? 0)
  const turn = chess.turn() as Color
  // sunucudaki sıra (bekleyen kendi hamlemiz sayılmaz)
  const serverTurn: Color = (game?.ply ?? 0) % 2 === 0 ? 'w' : 'b'
  const clock = (c: Color): number => (game ? Math.max(0, remainingMs(game, c, serverTurn, serverNow)) : 0)

  // süre bitti: sunucuya bildir (sunucu kendi saatine göre karar verir)
  useEffect(() => {
    if (!game || !active || !myColor || claimed.current === game.ply) return
    if (clock(serverTurn) <= 0) {
      claimed.current = game.ply
      void api().cloud.live.act(game.id, { type: 'claimTimeout' }).then((r) => r.ok && setGame(keepNewer(r.value)))
    }
  })

  // Oyuncu ekrandayken "buradayım" der: rakip sayfayı kapatırsa sunucu bunu bilir (terk kuralı)
  const pinging = !!game && active && !!myColor
  useEffect(() => {
    if (!pinging) return
    const ping = (): void => {
      if (document.visibilityState !== 'hidden') void api().cloud.live.ping(id)
    }
    ping()
    const timer = setInterval(ping, PING_EVERY_MS)
    document.addEventListener('visibilitychange', ping)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', ping)
    }
  }, [pinging, id])

  const act = async (action: GameAction): Promise<void> => {
    if (!game) return
    setBusy(true)
    const r = await api().cloud.live.act(game.id, action)
    setBusy(false)
    if (r.ok) setGame(keepNewer(r.value))
    else {
      toast(t(errKey(r.error)), 'error')
      const fresh = await api().cloud.live.get(game.id)
      if (fresh.ok) setGame(keepNewer(fresh.value))
    }
  }

  const onMove = (from: Key, to: Key, promotion?: string): void => {
    if (!game) return
    const uci = `${from}${to}${promotion ?? ''}`
    const mine: PendingMove = { uci, ply: game.ply }
    setPending(mine)
    const gameId = game.id
    const action: GameAction = { type: 'move', uci, ply: game.ply }
    void (async () => {
      // Bağlantı hatasında hamle kısa aralıklarla yeniden gönderilir (1.3.3). Sunucu hamleyi zaten aldıysa
      // tekrar "stale" döner ve güncel oyun okunur; aynı hamle iki kez işlenemez (ply koşulu).
      let r = await api().cloud.live.act(gameId, action)
      for (let attempt = 0; !r.ok && r.error === 'network' && attempt < RETRY_DELAYS_MS.length; attempt++) {
        setReconnecting(true)
        await new Promise((ok) => setTimeout(ok, RETRY_DELAYS_MS[attempt]))
        r = await api().cloud.live.act(gameId, action)
      }
      setReconnecting(false)
      setPending((p) => (p === mine ? null : p))
      if (r.ok) return setGame(keepNewer(r.value))
      const fresh = await api().cloud.live.get(gameId)
      if (fresh.ok) setGame(keepNewer(fresh.value))
      // hamle aslında işlenmişse (cevap yolda kaybolmuştu) hata gösterme
      if (!(r.error === 'stale' && fresh.ok && fresh.value.ply > action.ply)) toast(t(errKey(r.error)), 'error')
    })()
  }

  const dests = useMemo(() => {
    const m = new Map<Key, Key[]>()
    for (const mv of chess.moves({ verbose: true })) m.set(mv.from as Key, [...(m.get(mv.from as Key) ?? []), mv.to as Key])
    return m
  }, [chess])

  if (!game) return <div className="page" data-testid="live-loading">{t('live.loading')}</div>

  if (game.status === 'waiting') return <Waiting game={game} />

  const orientation = myColor === 'b' ? 'black' : 'white'
  const material = materialInfo(shown.fen())
  // Oyuncu kendi taşlarını her zaman tutabilir: sıra rakipteyken (ya da kendi hamlemiz sunucuda beklerken) yapılan hamle
  // ön hamle olarak sıraya girer (vurgulu), rakip oynayınca hâlâ yasalsa hemen oynanır, değilse iptal olur (chessground).
  const canInteract = active && myColor !== null && viewPly === null
  const last = shownPly > 0 ? history[shownPly - 1] : null
  const opp: Color | null = myColor ? (myColor === 'w' ? 'b' : 'w') : null
  const offerFromOpp = active && opp !== null && game.draw_offer === opp
  const offeredByMe = active && myColor !== null && game.draw_offer === myColor
  // sırası gelen rakip uzun süredir yok (sayfayı kapattı): galibiyeti alma düğmesi
  const oppGone = active && opp !== null && serverTurn === opp && opponentGone(game, serverNow)

  const bar = (side: Color, testId: string): React.JSX.Element => {
    const p = side === 'w' ? game.white : game.black
    const r = side === 'w' ? game.white_rating : game.black_rating
    const username = show(p?.username)
    const name = `${username}${game.rated && r !== null ? ` (${Math.round(r)})` : ''}`
    return (
      <PlayerBar
        testId={testId}
        name={name}
        avatar={<UserAvatar name={username} color={p?.avatarColor} />}
        captured={side === 'w' ? material.capturedByWhite : material.capturedByBlack}
        capturedColor={side === 'w' ? 'black' : 'white'}
        materialAdv={side === 'w' ? material.diff : -material.diff}
        clockMs={clock(side)}
        clockRunning={active && turn === side}
      />
    )
  }
  const top: Color = orientation === 'white' ? 'b' : 'w'

  return (
    <div className="play-screen" data-testid="live-game" data-status={game.status} data-ply={game.ply}>
      <div className="board-column" ref={colRef}>
        <div className="board-stack" style={{ width: size }}>
          {bar(top, 'live-bar-top')}
          <div className="board-row">
            <Board
              size={size}
              fen={shown.fen()}
              orientation={orientation}
              turnColor={shown.turn() === 'w' ? 'white' : 'black'}
              movableColor={canInteract ? orientation : undefined}
              dests={dests}
              lastMove={last ? [last.from as Key, last.to as Key] : null}
              check={shown.inCheck()}
              onMove={onMove}
              premovable={premoves}
              viewOnly={!canInteract}
            />
          </div>
          {bar(top === 'w' ? 'b' : 'w', 'live-bar-bottom')}
        </div>
      </div>
      <aside className="side-panel">
        <div className="panel game-panel">
          {active && myColor && (!online || reconnecting) && (
            <p className="live-conn" role="status" data-testid="live-conn">
              {t(online ? 'live.reconnecting' : 'live.offline')}
            </p>
          )}
          <div className="game-head">
            <div className="grow">
              <div className="game-head-title">
                {t('live.vs', { white: show(game.white?.username), black: show(game.black?.username) })}
              </div>
              <div className="muted small">
                {tcLabel(game)} · {game.rated ? t('live.rated') : t('live.unrated')}
                {!myColor && <span data-testid="live-spectating"> · {t('live.spectating')}</span>}
                {viewers > 0 && <span data-testid="live-viewers"> · {t('live.viewers', { n: viewers })}</span>}
              </div>
            </div>
          </div>
          {active && myColor && (
            <p className="notice" data-testid="live-turn">
              {myColor === turn ? t('live.yourTurn') : t('live.theirTurn')}
            </p>
          )}
          {!active && <Result game={game} myColor={myColor} />}
          {offerFromOpp && (
            <div className="notice" data-testid="live-draw-offer">
              <p>{t('live.drawFromOpponent')}</p>
              <div className="form-actions">
                <button className="btn primary" disabled={busy} onClick={() => void act({ type: 'acceptDraw' })} data-testid="live-accept-draw">
                  {t('live.acceptDraw')}
                </button>
                <button className="btn" disabled={busy} onClick={() => void act({ type: 'declineDraw' })} data-testid="live-decline-draw">
                  {t('live.declineDraw')}
                </button>
              </div>
            </div>
          )}
          {offeredByMe && <p className="muted small">{t('live.drawOffered')}</p>}
          {oppGone && (
            <div className="notice" data-testid="live-opp-gone">
              <p>{t('live.oppGone')}</p>
              <div className="form-actions">
                <button className="btn primary" disabled={busy} onClick={() => void act({ type: 'claimAbandon' })} data-testid="live-claim-win">
                  {t('live.claimWin')}
                </button>
              </div>
            </div>
          )}
          <h3>{t('live.moves')}</h3>
          <MoveList
            moves={history}
            current={shownPly}
            startTurn="w"
            startMoveNumber={1}
            onSelect={(p) => setViewPly(p >= history.length ? null : Math.max(0, p))}
            emptyText={t('live.noMoves')}
          />
          {myColor && game.white && game.black && <QuickChat game={game} myColor={myColor} onGame={setGame} />}
          {active && myColor && (
            <div className="form-actions">
              {game.ply < 2 ? (
                <button className="btn" disabled={busy} onClick={() => void act({ type: 'abort' })} data-testid="live-abort">
                  {t('live.abort')}
                </button>
              ) : (
                <button className="btn" disabled={busy || offeredByMe} onClick={() => void act({ type: 'offerDraw' })} data-testid="live-offer-draw">
                  {t('live.offerDraw')}
                </button>
              )}
              <button className="btn danger" disabled={busy} onClick={() => setConfirmResign(true)} data-testid="live-resign">
                {t('live.resign')}
              </button>
            </div>
          )}
          {!active && game.status === 'finished' && myColor && <RematchPanel game={game} myColor={myColor} />}
          {active && !myColor && (
            <div className="form-actions">
              <ShareGameButton game={game} />
            </div>
          )}
          {!active && (
            <div className="form-actions">
              {localId !== null && (
                <button className="btn" onClick={() => nav(`/review/${localId}`)} data-testid="live-review">
                  <Icon name="analysis" size={18} />
                  <span>{t('play.review')}</span>
                </button>
              )}
              {localId !== null && (
                <button className="btn" onClick={() => nav(`/analysis?game=${localId}`)} data-testid="live-analyze">
                  {t('live.analyze')}
                </button>
              )}
              {myColor && opp && (opp === 'w' ? game.white : game.black) && (
                <button className="btn ghost" disabled={reported} onClick={() => setReporting(true)} data-testid="live-report">
                  {reported ? t('report.done') : t('report.button')}
                </button>
              )}
              {game.status === 'finished' && <ShareGameButton game={game} />}
              {!myColor && game.white && (
                <Link className="btn" to="/online/watch">
                  {t('watch.title')}
                </Link>
              )}
              <TournamentReturnButton gameId={game.id} />
              <button className="btn primary" onClick={() => nav('/online')} data-testid="live-back">
                {t('live.back')}
              </button>
            </div>
          )}
        </div>
      </aside>
      {reporting && opp && (
        <ReportDialog
          game={game}
          reported={(opp === 'w' ? game.white_id : game.black_id) ?? ''}
          name={show((opp === 'w' ? game.white : game.black)?.username)}
          onClose={() => setReporting(false)}
          onSent={() => {
            setReporting(false)
            setReported(true)
          }}
        />
      )}
      {confirmResign && (
        <ConfirmDialog
          text={t('live.resignConfirm')}
          confirmLabel={t('live.resign')}
          cancelLabel={t('common.cancel')}
          danger
          onConfirm={() => {
            setConfirmResign(false)
            void act({ type: 'resign' })
          }}
          onCancel={() => setConfirmResign(false)}
        />
      )}
    </div>
  )
}

function Result({ game, myColor }: { game: LiveGame; myColor: Color | null }): React.JSX.Element {
  const t = useT()
  let key: TKey = 'live.result.aborted'
  if (game.status === 'finished') {
    if (game.result === '1/2-1/2') key = 'live.result.draw'
    else if (myColor) key = (game.result === '1-0') === (myColor === 'w') ? 'live.result.win' : 'live.result.loss'
    else key = game.result === '1-0' ? 'live.result.whiteWins' : 'live.result.blackWins'
  }
  const mine = myColor === 'w' ? { r: game.white_rating, d: game.white_delta } : myColor === 'b' ? { r: game.black_rating, d: game.black_delta } : null
  return (
    <div className="notice" data-testid="live-result" data-result={game.result ?? ''}>
      <strong>{t(key)}</strong>
      {game.termination && <span className="muted"> · {t(`live.term.${game.termination}` as TKey)}</span>}
      {game.rated && mine && mine.r !== null && mine.d !== null && (
        <div data-testid="live-rating-change">{t('live.ratingChange', { rating: Math.round(mine.r + mine.d), delta: deltaText(mine.d) })}</div>
      )}
    </div>
  )
}

function Waiting({ game }: { game: LiveGame }): React.JSX.Element {
  const t = useT()
  const nav = useNavigate()
  const show = useDisplayName()
  // arkadaşa meydan okuma: davet edilen kişinin adı
  const [friend, setFriend] = useState<string | null>(null)
  useEffect(() => {
    if (!game.challenged_id) return
    void api()
      .cloud.live.profile(game.challenged_id)
      .then((r) => r.ok && setFriend(r.value.username))
  }, [game.challenged_id])
  const copy = async (): Promise<void> => {
    // app:// kaynağında navigator.clipboard izin vermiyor: ana süreç üzerinden kopyala
    await api().files.copyText(game.invite_code ?? '')
    toast(t('live.copied'))
  }
  const cancel = async (): Promise<void> => {
    const r = await api().cloud.live.cancel(game.id)
    if (r.ok) toast(t('live.cancelled'))
    nav('/online')
  }
  return (
    <div className="page" data-testid="live-waiting">
      <section className="card" style={{ maxWidth: 520 }}>
        <h1 data-testid={game.challenged_id ? 'live-challenge-waiting' : undefined}>
          {game.challenged_id ? t('challenge.waitingFor', { name: show(friend ?? '…') }) : t('live.waitingTitle')}
        </h1>
        <p className="muted">{t(game.challenged_id ? 'challenge.waitingBody' : 'live.waitingBody')}</p>
        <p className="invite-code" data-testid="live-code" style={{ fontSize: 40, fontWeight: 700, letterSpacing: 8, margin: '16px 0' }}>
          {game.invite_code}
        </p>
        <div className="form-actions">
          <button className="btn" onClick={() => void cancel()} data-testid="live-cancel">
            {t('live.cancelInvite')}
          </button>
          <button className="btn primary" onClick={() => void copy()} data-testid="live-copy">
            {t('live.copy')}
          </button>
        </div>
      </section>
    </div>
  )
}

/** Biten oyunu yerel kütüphaneye kaydeder (analiz ve inceleme için). İstatistiklere bot oyunu gibi girmez. */
async function saveToLibrary(game: LiveGame, myColor: Color | null): Promise<number | null> {
  try {
    const chess = replay(game.moves)
    const white = game.white?.username ?? '?'
    const black = game.black?.username ?? '?'
    const tc = `${Math.round(game.initial_ms / 1000)}+${Math.round(game.increment_ms / 1000)}`
    const pgn = buildPgn(chess, {
      Event: 'PawnUp çevrimiçi',
      Site: 'PawnUp',
      Date: pgnDate(),
      White: white,
      Black: black,
      Result: game.result ?? '*',
      TimeControl: tc
    })
    return await api().games.save({
      mode: 'friend',
      rated: false,
      white,
      black,
      userColor: myColor,
      botId: null,
      botElo: null,
      timeControl: tc,
      startFen: null,
      result: game.result ?? '*',
      termination: game.termination ?? '',
      plies: game.moves.length,
      pgn,
      event: 'PawnUp çevrimiçi',
      site: 'PawnUp'
    })
  } catch {
    return null
  }
}
