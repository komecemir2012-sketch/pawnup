import { KING_PATH, LOGO_PURPLE } from '@/assets/logo'
import { useT } from '@/i18n'
import { APP_META } from '@shared/appMeta'

/** PawnUp logosu: düz mor zemin, ortada beyaz şah silüeti (scripts/make-icons.mjs ile aynı çizim). */
export function LogoMark({ size = 36 }: { size?: number }): React.JSX.Element {
  // 100 birimlik kutu; şah 86 birim yüksekliğinde, %64 oranında ortalanır
  const s = 64 / 86
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className="logo-mark">
      <rect width="100" height="100" rx="19" fill={LOGO_PURPLE} />
      <path transform={`translate(${50 - 50 * s} ${50 - 49 * s}) scale(${s})`} fill="#fff" d={KING_PATH} />
    </svg>
  )
}

export function Logo(): React.JSX.Element {
  const t = useT()
  return (
    <div className="logo">
      <LogoMark />
      <span>
        <span className="logo-word">{APP_META.name}</span>
        <span className="logo-tag">{t('app.taglineShort')}</span>
      </span>
    </div>
  )
}
