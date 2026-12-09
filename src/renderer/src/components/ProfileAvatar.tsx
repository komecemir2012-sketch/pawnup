import { AVATAR_COLORS, AVATAR_PIECES, DEFAULT_AVATAR, isAvatarId, type AvatarId } from '@shared/account'

/** Avatar renkleri (beyaz taş simgesiyle WCAG AA kontrastı sağlar) */
export const AVATAR_HEX: Record<(typeof AVATAR_COLORS)[number], string> = {
  violet: '#6D28D9',
  indigo: '#4338CA',
  teal: '#0F766E',
  amber: '#B45309',
  rose: '#BE123C',
  slate: '#475569'
}

/** Dolu taş simgeleri (Unicode satranç glifleri; sistem yazı tipiyle çizilir) */
const GLYPH: Record<(typeof AVATAR_PIECES)[number], string> = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }

export function ProfileAvatar({ avatar, size = 40, title }: { avatar: AvatarId | string; size?: number; title?: string }): React.JSX.Element {
  const id = isAvatarId(avatar) ? avatar : DEFAULT_AVATAR
  const [piece, color] = id.split('-') as [keyof typeof GLYPH, keyof typeof AVATAR_HEX]
  return (
    <span
      className="profile-avatar"
      style={{ width: size, height: size, background: AVATAR_HEX[color], fontSize: Math.round(size * 0.62) }}
      title={title}
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
      aria-label={title}
    >
      {GLYPH[piece]}
    </span>
  )
}

export function AvatarPicker({ value, onChange }: { value: AvatarId; onChange: (v: AvatarId) => void }): React.JSX.Element {
  const [piece, color] = value.split('-') as [(typeof AVATAR_PIECES)[number], (typeof AVATAR_COLORS)[number]]
  return (
    <div className="avatar-picker" data-testid="avatar-picker">
      <div className="avatar-row" role="radiogroup">
        {AVATAR_PIECES.map((p) => (
          <button
            key={p}
            type="button"
            role="radio"
            aria-checked={p === piece}
            className={`avatar-opt ${p === piece ? 'selected' : ''}`}
            onClick={() => onChange(`${p}-${color}`)}
          >
            <ProfileAvatar avatar={`${p}-${color}`} size={40} />
          </button>
        ))}
      </div>
      <div className="avatar-row" role="radiogroup">
        {AVATAR_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={c === color}
            aria-label={c}
            className={`avatar-swatch ${c === color ? 'selected' : ''}`}
            style={{ background: AVATAR_HEX[c] }}
            onClick={() => onChange(`${piece}-${c}`)}
          />
        ))}
      </div>
    </div>
  )
}
