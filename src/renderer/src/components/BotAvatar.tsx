import type { BotPersonality } from '@/engine/personalities'

/** Kişilik için baş harfli yuvarlak avatar (görsel dosya gerektirmez). */
export function BotAvatar({ bot, size = 40 }: { bot: Pick<BotPersonality, 'name' | 'color'>; size?: number }): React.JSX.Element {
  const initials = bot.name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toLocaleUpperCase('tr')
  return (
    <span
      className="avatar"
      style={{ width: size, height: size, background: bot.color, fontSize: size * 0.38 }}
      aria-hidden="true"
    >
      {initials}
    </span>
  )
}

export function UserAvatar({ name, size = 40 }: { name: string; size?: number }): React.JSX.Element {
  return <BotAvatar bot={{ name: name || '?', color: '#4b4847' }} size={size} />
}
