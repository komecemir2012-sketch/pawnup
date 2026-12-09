import { useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { Icon, type IconName } from '@/components/Icon'
import { Logo } from '@/components/Logo'
import { ProfileAvatar } from '@/components/ProfileAvatar'
import { useT, type TKey } from '@/i18n'
import { useAccount } from '@/store/account'

/** Tamamlanan son geliştirme aşaması; bu ve öncesindeki bölümler hazırdır. */
export const CURRENT_PHASE = 7

export interface NavItem {
  to: string
  icon: IconName
  label: TKey
  /** Hangi geliştirme aşamasında açılacağı (1 = hazır) */
  phase: number
  /** Menüde hangi başlık altında durduğu */
  group: NavGroup
}

export type NavGroup = 'main' | 'train' | 'study' | 'progress'
const GROUPS: readonly { id: NavGroup; label: TKey }[] = [
  { id: 'main', label: 'navg.main' },
  { id: 'train', label: 'navg.train' },
  { id: 'study', label: 'navg.study' },
  { id: 'progress', label: 'navg.progress' }
]

export const NAV_ITEMS: readonly NavItem[] = [
  { to: '/', icon: 'home', label: 'nav.home', phase: 1, group: 'main' },
  { to: '/play', icon: 'play', label: 'nav.play', phase: 1, group: 'main' },
  { to: '/online', icon: 'users', label: 'nav.online', phase: 1, group: 'main' },
  { to: '/puzzles', icon: 'puzzle', label: 'nav.puzzles', phase: 2, group: 'train' },
  { to: '/tools', icon: 'tools', label: 'nav.tools', phase: 6, group: 'train' },
  { to: '/endgames', icon: 'endgames', label: 'nav.endgames', phase: 5, group: 'train' },
  { to: '/lessons', icon: 'lessons', label: 'nav.lessons', phase: 5, group: 'study' },
  { to: '/openings', icon: 'openings', label: 'nav.openings', phase: 4, group: 'study' },
  { to: '/analysis', icon: 'analysis', label: 'nav.analysis', phase: 3, group: 'study' },
  { to: '/library', icon: 'library', label: 'nav.library', phase: 3, group: 'study' },
  { to: '/insights', icon: 'insights', label: 'nav.insights', phase: 6, group: 'progress' },
  { to: '/report', icon: 'report', label: 'nav.report', phase: 1, group: 'progress' }
]

export function Sidebar(): React.JSX.Element {
  const t = useT()
  // Dar ekranda (telefon, web sürümü) menü üst çubukta bir düğmeyle açılan çekmecedir; sayfa değişince kapanır.
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => setOpen(false), [pathname])
  return (
    <nav className={`sidebar ${open ? 'open' : ''}`}>
      <div className="sidebar-top">
        <Logo />
        <button
          className="icon-btn nav-toggle"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label={t(open ? 'common.close' : 'nav.menu')}
          data-testid="nav-toggle"
        >
          <Icon name={open ? 'close' : 'menu'} size={22} />
        </button>
      </div>
      <div className="nav-items">
        {GROUPS.map((g) => [
          <div key={`g-${g.id}`} className="nav-group-label">
            {t(g.label)}
          </div>,
          ...NAV_ITEMS.filter((item) => item.group === g.id).map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            data-testid={`nav-${item.to === '/' ? 'home' : item.to.slice(1)}`}
          >
            <Icon name={item.icon} size={22} />
            <span>{t(item.label)}</span>
            {item.phase > CURRENT_PHASE && <span className="soon-dot" title={t('common.soon')} />}
          </NavLink>
          ))
        ])}
      </div>
      <div className="nav-bottom">
        <ProfileChip />
        <NavLink to="/settings" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} data-testid="nav-settings">
          <Icon name="settings" size={22} />
          <span>{t('nav.settings')}</span>
        </NavLink>
      </div>
    </nav>
  )
}

/** Menü altında o anki profil; tıklayınca Profil sayfası. */
function ProfileChip(): React.JSX.Element | null {
  const t = useT()
  const current = useAccount((s) => s.current)
  if (!current) return null
  const name = current.guest ? t('profile.guestName') : current.name
  return (
    <NavLink to="/profile" className={({ isActive }) => `nav-item profile-chip ${isActive ? 'active' : ''}`} data-testid="nav-profile">
      <ProfileAvatar avatar={current.avatar} size={26} />
      <span className="profile-chip-name">{name}</span>
      {current.guest && <span className="badge">{t('profile.guestName')}</span>}
    </NavLink>
  )
}
