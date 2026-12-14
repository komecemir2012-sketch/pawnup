import { useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { Icon, type IconName } from '@/components/Icon'
import { Logo } from '@/components/Logo'
import { ProfileAvatar } from '@/components/ProfileAvatar'
import { useT, type TKey } from '@/i18n'
import { useAccount } from '@/store/account'
import { useFriendRequests } from '@/store/friendRequests'
import { HAS_PROFILES, IS_WEB, isLocked, WEB_LOCKED, WEB_PUBLIC, IS_PHONE, SHOW_STORE } from '@/lib/platform'
import { StoreButton } from '@/features/web/AppOnly'
import { STORE_URL } from '@shared/appMeta'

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
  // "Oyna" çevrimiçi oyuna gider, bota karşı ayrı (Emir, 2026-12-09); test kimlikleri rotadan gelir (nav-online, nav-play)
  { to: '/online', icon: 'play', label: 'nav.play', phase: 1, group: 'main' },
  { to: '/play', icon: 'bot', label: 'nav.playBot', phase: 1, group: 'main' },
  { to: '/online/friends', icon: 'users', label: 'nav.friends', phase: 1, group: 'main' },
  { to: '/online/leaderboard', icon: 'trophy', label: 'nav.leaderboard', phase: 1, group: 'main' },
  { to: '/online/tournaments', icon: 'flag', label: 'nav.tournaments', phase: 1, group: 'main' },
  { to: '/puzzles', icon: 'puzzle', label: 'nav.puzzles', phase: 2, group: 'train' },
  { to: '/tools', icon: 'tools', label: 'nav.tools', phase: 6, group: 'train' },
  { to: '/endgames', icon: 'endgames', label: 'nav.endgames', phase: 5, group: 'train' },
  { to: '/lessons', icon: 'lessons', label: 'nav.lessons', phase: 5, group: 'study' },
  { to: '/openings', icon: 'openings', label: 'nav.openings', phase: 4, group: 'study' },
  { to: '/analysis', icon: 'analysis', label: 'nav.analysis', phase: 3, group: 'study' },
  { to: '/library', icon: 'library', label: 'nav.library', phase: 3, group: 'study' },
  { to: '/insights', icon: 'insights', label: 'nav.insights', phase: 6, group: 'progress' },
  { to: '/report', icon: 'report', label: 'nav.report', phase: 1, group: 'progress' },
  { to: '/coach', icon: 'target', label: 'nav.coach', phase: 1, group: 'progress' }
]

/** Kendi menü öğesi olan çevrimiçi alt sayfaları ("Oyna" bunlarda seçili görünmez) */
const SUB_PAGES = /^\/online\/(friends|leaderboard|tournament)/

/**
 * Web'de tadımlık (2026-12-10): Bulmacalar bölümü kilitli kalır ama günün bulmacası açıktır;
 * menüdeki öğe doğrudan oraya gider.
 */
function webItem(item: NavItem): NavItem {
  if (WEB_LOCKED && item.to === '/puzzles') return { ...item, to: '/puzzles/daily', label: 'nav.dailyPuzzle' }
  return item
}

export function Sidebar(): React.JSX.Element {
  const t = useT()
  // Dar ekranda (telefon, web sürümü) menü üst çubukta bir düğmeyle açılan çekmecedir; sayfa değişince kapanır.
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => setOpen(false), [pathname])
  const requests = useFriendRequests((s) => s.incoming.length)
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
          {requests > 0 && !open && <span className="tab-dot" />}
        </button>
      </div>
      <div className="nav-items">
        {GROUPS.map((g) => [
          <div key={`g-${g.id}`} className="nav-group-label">
            {t(g.label)}
          </div>,
          ...NAV_ITEMS.filter((item) => item.group === g.id && !(WEB_LOCKED && item.to === '/')).map(webItem).map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) => `nav-item ${isActive && !(item.to === '/online' && SUB_PAGES.test(pathname)) ? 'active' : ''}`}
            data-testid={`nav-${item.to === '/' ? 'home' : item.to.slice(1).replace(/\//g, '-')}`}
          >
            <Icon name={item.icon} size={22} />
            <span>{t(item.label)}</span>
            {item.to === '/online/friends' && requests > 0 && (
              <span className="nav-count" title={t('friends.incoming')} data-testid="nav-friends-count">
                {requests}
              </span>
            )}
            {item.phase > CURRENT_PHASE && <span className="soon-dot" title={t('common.soon')} />}
            {isLocked(item.to) && <Icon name="lock" size={14} className="nav-lock" />}
          </NavLink>
          ))
        ])}
      </div>
      <TabBar open={open} onMore={() => setOpen((o) => !o)} />
      <div className="nav-bottom">
        {IS_WEB && <StoreButton className="btn primary nav-store" />}
        {HAS_PROFILES && <ProfileChip />}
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

/** Telefon: ekranın altında başparmakla ulaşılan sekmeler; "Menü" tüm bölümlerin çekmecesini açar. */
const TABS: readonly { to: string; icon: IconName; label: TKey; id: string }[] = WEB_LOCKED
  ? [
      { to: '/online', icon: 'play', label: 'nav.play', id: 'online' },
      { to: '/play', icon: 'bot', label: 'nav.playBot', id: 'play' },
      // Arkadaşlar yalnızca Menü çekmecesindeyken telefonda gözden kaçıyordu (Emir, 2026-12-11)
      { to: '/online/friends', icon: 'users', label: 'nav.friends', id: 'friends' }
    ]
  : WEB_PUBLIC
  ? [
      // Web'de her bölüm açık (2026-12-14): Ana sayfa (görevler, koç), Oyna, Bulmacalar, Arkadaşlar; botla oyun Menü'de ve ana sayfada
      { to: '/', icon: 'home', label: 'nav.home', id: 'home' },
      { to: '/online', icon: 'play', label: 'nav.play', id: 'online' },
      { to: '/puzzles', icon: 'puzzle', label: 'nav.puzzles', id: 'puzzles' },
      { to: '/online/friends', icon: 'users', label: 'nav.friends', id: 'friends' }
    ]
  : [
      { to: '/', icon: 'home', label: 'nav.home', id: 'home' },
      { to: '/online', icon: 'play', label: 'nav.play', id: 'online' },
      { to: '/play', icon: 'bot', label: 'nav.playBot', id: 'play' },
      { to: '/puzzles', icon: 'puzzle', label: 'nav.puzzles', id: 'puzzles' }
    ]

/** Kendi sekmesi olan çevrimiçi alt sayfalar: bunlarda "Oyna" sekmesi seçili görünmez */
const TAB_SUB_PAGES = /^\/online\/(friends|watch)/

function TabBar({ open, onMore }: { open: boolean; onMore: () => void }): React.JSX.Element {
  const t = useT()
  const { pathname } = useLocation()
  // Bekleyen istek varsa Arkadaşlar sekmesinde (yoksa, Arkadaşlar çekmecedeyse "Menü"de) nokta görünür
  const requests = useFriendRequests((s) => s.incoming.length)
  const friendsTab = TABS.some((tab) => tab.to === '/online/friends')
  return (
    <div className="tabbar" role="navigation">
      {TABS.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.to === '/'}
          className={({ isActive }) =>
            `tab ${isActive && !open && !(tab.to === '/online' && TAB_SUB_PAGES.test(pathname)) ? 'active' : ''}`
          }
          data-testid={`tab-${tab.id}`}
        >
          <span className="tab-icon">
            <Icon name={tab.icon} size={24} />
            {tab.to === '/online/friends' && requests > 0 && <span className="tab-dot" data-testid="tab-friends-dot" />}
          </span>
          <span>{t(tab.label)}</span>
        </NavLink>
      ))}
      {WEB_LOCKED && IS_PHONE && (
        <NavLink to="/online/watch" className={({ isActive }) => `tab ${isActive && !open ? 'active' : ''}`} data-testid="tab-watch">
          <Icon name="eye" size={24} />
          <span>{t('web.watchShort')}</span>
        </NavLink>
      )}
      {SHOW_STORE && (
        <a className="tab tab-store" href={STORE_URL} target="_blank" rel="noopener noreferrer" data-testid="tab-store">
          <Icon name="download" size={24} />
          <span>{t('web.getAppShort')}</span>
        </a>
      )}
      <button className={`tab ${open ? 'active' : ''}`} onClick={onMore} aria-expanded={open} data-testid="tab-more">
        <span className="tab-icon">
          <Icon name={open ? 'close' : 'menu'} size={24} />
          {requests > 0 && !open && !friendsTab && <span className="tab-dot" data-testid="tab-more-dot" />}
        </span>
        <span>{t('nav.menu')}</span>
      </button>
    </div>
  )
}
