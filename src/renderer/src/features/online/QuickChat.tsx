import { useEffect, useRef, useState } from 'react'
import type { CloudError, LiveGame } from '@shared/cloud'
import { CHAT_MIN_GAP_MS, chatOpen, QUICK_CHAT_AFTER, QUICK_CHAT_DURING, type QuickChatId } from '@shared/community'
import type { Color } from '@shared/liveGame'
import { useT, type TKey } from '@/i18n'
import { api } from '@/lib/api'
import { useSettings } from '@/store/settings'
import { toast } from '@/store/toast'
import { useDisplayName } from './parts'

/**
 * Hazır sohbet (yalnızca oyuncular): serbest yazı yok, düğmelerle hazır mesaj. Sunucu yalnızca kimliği saklar,
 * metin her oyuncunun kendi dilinde gösterilir. Ayarlardan ya da buradan kapatılabilir (kapalıyken hiçbir şey görünmez).
 */
export function QuickChat({ game, myColor, onGame }: { game: LiveGame; myColor: Color; onGame: (g: LiveGame) => void }): React.JSX.Element {
  const t = useT()
  const show = useDisplayName()
  const enabled = useSettings((s) => s.quickChat)
  const setSetting = useSettings((s) => s.set)
  const [busy, setBusy] = useState(false)
  const lastSent = useRef(0)
  const logRef = useRef<HTMLDivElement>(null)
  const chat = game.chat ?? []
  const opp = myColor === 'w' ? game.black : game.white

  // yeni mesaj: listenin sonuna kay
  useEffect(() => {
    logRef.current?.scrollTo?.({ top: logRef.current.scrollHeight })
  }, [chat.length])

  if (!enabled) {
    return (
      <div className="quick-chat muted-chat" data-testid="quick-chat" data-muted="1">
        <span className="muted small">{t('chat.muted')}</span>
        <button className="btn small ghost" onClick={() => setSetting('quickChat', true)} data-testid="chat-unmute">
          {t('chat.unmute')}
        </button>
      </div>
    )
  }

  const open = chatOpen(game, Date.now() - (game.clockSkewMs ?? 0))
  const presets: readonly QuickChatId[] = game.status === 'active' ? QUICK_CHAT_DURING : QUICK_CHAT_AFTER

  const send = async (m: QuickChatId): Promise<void> => {
    if (Date.now() - lastSent.current < CHAT_MIN_GAP_MS) return toast(t('online.err.chatTooFast'), 'info')
    lastSent.current = Date.now()
    setBusy(true)
    const r = await api().cloud.live.chat(game.id, m)
    setBusy(false)
    if (r.ok) onGame(r.value)
    else toast(t(`online.err.${r.error as CloudError}` as TKey), 'error')
  }

  return (
    <div className="quick-chat" data-testid="quick-chat" data-count={chat.length}>
      <div className="row between">
        <h3>{t('chat.title')}</h3>
        <button className="btn small ghost" onClick={() => setSetting('quickChat', false)} data-testid="chat-mute">
          {t('chat.mute')}
        </button>
      </div>
      <div className="chat-log" ref={logRef} data-testid="chat-log">
        {chat.length === 0 && <p className="muted small">{t('chat.empty')}</p>}
        {chat.map((c, i) => {
          const mine = c.by === myColor
          return (
            <div key={i} className={`chat-bubble ${mine ? 'mine' : 'theirs'}`} data-testid={`chat-msg-${c.m}`}>
              <span className="chat-who">{mine ? t('chat.you') : show(opp?.username)}</span>
              {t(`chat.msg.${c.m}` as TKey)}
            </div>
          )
        })}
      </div>
      {open ? (
        <div className="chat-presets">
          {presets.map((m) => (
            <button key={m} className="chip small-chip" disabled={busy} onClick={() => void send(m)} data-testid={`chat-send-${m}`}>
              {t(`chat.msg.${m}` as TKey)}
            </button>
          ))}
        </div>
      ) : (
        <p className="muted small">{t('chat.closed')}</p>
      )}
    </div>
  )
}
