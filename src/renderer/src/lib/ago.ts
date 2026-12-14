import type { Lang } from '@shared/lang'
import { LOCALE } from '@/i18n'

/** "5 dakika önce" / "vor 5 Minuten" / "5 minutes ago" (Intl, dile göre) */
export function agoText(ms: number, lang: Lang, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - ms) / 1000))
  const rtf = new Intl.RelativeTimeFormat(LOCALE[lang], { numeric: 'auto' })
  if (s < 60) return rtf.format(0, 'minute')
  if (s < 3600) return rtf.format(-Math.floor(s / 60), 'minute')
  if (s < 86_400) return rtf.format(-Math.floor(s / 3600), 'hour')
  return rtf.format(-Math.floor(s / 86_400), 'day')
}
