import { avatarHex } from '@shared/profileStyle'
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

/** Kullanıcı avatarı; `color` = çevrimiçi profilde seçilen hazır renk kimliği (`@shared/profileStyle`) */
export function UserAvatar({ name, size = 40, color }: { name: string; size?: number; color?: string | null }): React.JSX.Element {
  return <BotAvatar bot={{ name: name || '?', color: avatarHex(color) }} size={size} />
}
