import { useT } from '@/i18n'

/** Hamle logosu: yeşil zemin üzerinde piyon ve ileri ok — "bir hamle ileri". Özgün tasarım. */
export function LogoMark({ size = 36 }: { size?: number }): React.JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <linearGradient id="hamle-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#95c95a" />
          <stop offset="1" stopColor="#5a8f2f" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="44" height="44" rx="11" fill="url(#hamle-g)" />
      <g fill="#fff">
        <circle cx="20" cy="15" r="5.6" />
        <path d="M13.6 22.4h12.8l-1.4 3H15z" />
        <path d="M15.4 25.4h9.2c0 4.8 1.4 8.2 3.8 10.6H11.6c2.4-2.4 3.8-5.8 3.8-10.6z" />
        <rect x="9.5" y="36" width="21" height="4.6" rx="2.2" />
      </g>
      <path
        d="M29.5 21.5L38.5 12.5 M32.5 12.2h6.3v6.3"
        fill="none"
        stroke="#fff"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function Logo(): React.JSX.Element {
  const t = useT()
  return (
    <div className="logo">
      <LogoMark />
      <span>
        <span className="logo-word">Hamle</span>
        <span className="logo-tag">{t('app.taglineShort')}</span>
      </span>
    </div>
  )
}
