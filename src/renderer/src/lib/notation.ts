import { formatSan } from '@shared/notation'
import { useSettings } from '@/store/settings'

export { formatSan }

/** Çizim sırasında geçerli ayarlarla SAN biçimlendirir (bileşen zaten dile/ayarlara abonedir). */
export const fmtSan = (san: string): string => {
  const s = useSettings.getState()
  return formatSan(san, s.language, s.notation)
}

/** Kanca: ayar değişince yeniden çizilsin diye `notation` ve `language`a abone olur. */
export function useFmtSan(): (san: string) => string {
  const lang = useSettings((s) => s.language)
  const mode = useSettings((s) => s.notation)
  return (san: string) => formatSan(san, lang, mode)
}
