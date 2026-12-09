import type { BotPersonality } from '@/engine/personalities'

/**
 * Yuvarlak köşeli avatar (görsel dosya gerektirmez). Seviyeli botlarda seviye numarası,
 * diğerlerinde (kullanıcı, özel ELO botu) adın baş harfleri gösterilir.
 */
export function BotAvatar({
  bot,
  size = 40
}: {
  bot: Pick<BotPersonality, 'name' | 'color'> & { level?: number }
  size?: number
}): React.JSX.Element {
  const text = bot.level
    ? String(bot.level)
    : bot.name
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
      {text}
    </span>
  )
}

export function UserAvatar({ name, size = 40 }: { name: string; size?: number }): React.JSX.Element {
  return <BotAvatar bot={{ name: name || '?', color: '#4b4847' }} size={size} />
}
