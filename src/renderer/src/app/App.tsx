import { lazy, Suspense, useEffect, useRef, type ComponentType } from 'react'
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AppOnly } from '@/features/web/AppOnly'
import { ReviewTaster } from '@/features/web/taster'
import { WebAuthGate } from '@/features/web/WebSignIn'
import { isLocked, WEB_LOCKED, WEB_PUBLIC } from '@/lib/platform'
import { LogoMark } from '@/components/Logo'
import { Toasts } from '@/components/Toasts'
import { RouteErrorBoundary } from '@/components/ErrorBoundary'
import { UpdateBanner } from '@/components/UpdateBanner'
import { disposeEngines } from '@/engine/engines'
import { PlayScreen } from '@/features/play/PlayScreen'
import { SettingsScreen } from '@/features/settings/SettingsScreen'
import { useFocus } from '@/features/tools/toolStore'
import { autoCloudBackup } from '@/features/settings/CommunityCards'
import { pickLanguage, useContentCatalog, useT } from '@/i18n'
import { applyPieceSet } from '@/lib/pieceSets'
import { toast } from '@/store/toast'
import { NOTICE_KEY } from '@/features/settings/SettingsScreen'
import { ProfileGate } from '@/features/profile/ProfileGate'
import { OnlineScreen } from '@/features/online/OnlineScreen'
import { LiveGameScreen } from '@/features/online/LiveGameScreen'
import { FriendsScreen } from '@/features/online/FriendsScreen'
import { ChallengeInbox, FriendRequestWatcher } from '@/features/online/social'
import { ResumeBanner } from '@/features/online/ResumeBanner'
import { useAccount } from '@/store/account'
import { useProfile } from '@/store/profile'
import { useSettings } from '@/store/settings'
import { Sidebar } from './Sidebar'

/**
 * Ekranlar ihtiyaç olunca yüklenir (1.3.3: web'in ana JS dosyası 2,2 MB'tı). Oyna / çevrimiçi / ana sayfa hemen gelir;
 * dersler, açılışlar, bulmacalar, araçlar… ilk açılışta ayrı dosyadan. Adlandırılmış dışa aktarımlar için küçük sarmalayıcı.
 */
function lazyNamed<M extends Record<string, unknown>, K extends keyof M>(load: () => Promise<M>, name: K): M[K] {
  return lazy(() => load().then((m) => ({ default: m[name] as ComponentType<any> }))) as unknown as M[K]
}

const EndgameScreen = lazyNamed(() => import('@/features/endgames/EndgameScreen'), 'EndgameScreen')
const EndgamesHub = lazyNamed(() => import('@/features/endgames/EndgamesHub'), 'EndgamesHub')
const AnalysisScreen = lazyNamed(() => import('@/features/analysis/AnalysisScreen'), 'AnalysisScreen')
const WeaknessReportScreen = lazyNamed(() => import('@/features/insights/ReportScreen'), 'ReportScreen')
const InsightsScreen = lazyNamed(() => import('@/features/insights/InsightsScreen'), 'InsightsScreen')
const LessonScreen = lazyNamed(() => import('@/features/lessons/LessonScreen'), 'LessonScreen')
const LessonsHub = lazyNamed(() => import('@/features/lessons/LessonsHub'), 'LessonsHub')
const LibraryScreen = lazyNamed(() => import('@/features/library/LibraryScreen'), 'LibraryScreen')
const ExplorerScreen = lazyNamed(() => import('@/features/openings/ExplorerScreen'), 'ExplorerScreen')
const OpeningsHub = lazyNamed(() => import('@/features/openings/OpeningsHub'), 'OpeningsHub')
const RepertoireScreen = lazyNamed(() => import('@/features/openings/RepertoireScreen'), 'RepertoireScreen')
const OpeningReportScreen = lazyNamed(() => import('@/features/openings/ReportScreen'), 'ReportScreen')
const RepTrainScreen = lazyNamed(() => import('@/features/openings/TrainScreen'), 'TrainScreen')
const DailyScreen = lazyNamed(() => import('@/features/puzzles/DailyScreen'), 'DailyScreen')
const MyPuzzlesScreen = lazyNamed(() => import('@/features/puzzles/MyPuzzlesScreen'), 'MyPuzzlesScreen')
const PuzzlesHub = lazyNamed(() => import('@/features/puzzles/PuzzlesHub'), 'PuzzlesHub')
const ReviewScreen = lazyNamed(() => import('@/features/puzzles/ReviewScreen'), 'ReviewScreen')
const RunScreen = lazyNamed(() => import('@/features/puzzles/RunScreen'), 'RunScreen')
const ThemesScreen = lazyNamed(() => import('@/features/puzzles/ThemesScreen'), 'ThemesScreen')
const TrainScreen = lazyNamed(() => import('@/features/puzzles/TrainScreen'), 'TrainScreen')
const GameReviewScreen = lazyNamed(() => import('@/features/review/ReviewScreen'), 'ReviewScreen')
const SelfTestScreen = lazyNamed(() => import('@/features/review/SelfTestScreen'), 'SelfTestScreen')
const AttackedScreen = lazyNamed(() => import('@/features/tools/AttackedScreen'), 'AttackedScreen')
const CoordsScreen = lazyNamed(() => import('@/features/tools/CoordsScreen'), 'CoordsScreen')
const EditorScreen = lazyNamed(() => import('@/features/tools/EditorScreen'), 'EditorScreen')
const GlossaryScreen = lazyNamed(() => import('@/features/tools/GlossaryScreen'), 'GlossaryScreen')
const MateRaceScreen = lazyNamed(() => import('@/features/tools/MateRaceScreen'), 'MateRaceScreen')
const GuessHub = lazyNamed(() => import('@/features/tools/GuessScreen'), 'GuessHub')
const GuessScreen = lazyNamed(() => import('@/features/tools/GuessScreen'), 'GuessScreen')
const KnightScreen = lazyNamed(() => import('@/features/tools/KnightScreen'), 'KnightScreen')
const ToolsHub = lazyNamed(() => import('@/features/tools/ToolsHub'), 'ToolsHub')
const AboutScreen = lazyNamed(() => import('@/features/about/AboutScreen'), 'AboutScreen')
const VisionScreen = lazyNamed(() => import('@/features/tools/VisionScreen'), 'VisionScreen')
const ProfileScreen = lazyNamed(() => import('@/features/profile/ProfileScreen'), 'ProfileScreen')
const PlayerScreen = lazyNamed(() => import('@/features/online/PlayerScreen'), 'PlayerScreen')
const WatchScreen = lazyNamed(() => import('@/features/online/WatchScreen'), 'WatchScreen')
const HomeScreen = lazyNamed(() => import('@/features/home/HomeScreen'), 'HomeScreen')
const CoachScreen = lazyNamed(() => import('@/features/coach/CoachScreen'), 'CoachScreen')
const TournamentsScreen = lazyNamed(() => import('@/features/online/TournamentScreens'), 'TournamentsScreen')
const TournamentScreen = lazyNamed(() => import('@/features/online/TournamentScreens'), 'TournamentScreen')
const LeaguesScreen = lazyNamed(() => import('@/features/online/LeaguesScreen'), 'LeaguesScreen')
const LeaderboardScreen = lazyNamed(() => import('@/features/online/LeaderboardScreen'), 'LeaderboardScreen')

/** Kabuk: önce profil durumu; profil yoksa giriş ekranı, varsa uygulama. */
export function App(): React.JSX.Element {
  const checked = useAccount((s) => s.checked)
  const current = useAccount((s) => s.current)
  const prefs = useAccount((s) => s.prefs)
  const locale = useAccount((s) => s.systemLocale)
  const leaving = useAccount((s) => s.leaving)

  useEffect(() => {
    void useAccount.getState().init()
  }, [])
  // giriş ekranı: son kullanılan (yoksa sistem) dil ve tema; profil ayarları henüz yüklenmedi
  useEffect(() => {
    if (!checked || current) return
    const language = pickLanguage(prefs.language, locale)
    const theme = prefs.theme ?? 'dark'
    useSettings.setState({ language, theme })
    document.documentElement.dataset.theme = theme
    document.documentElement.lang = language
  }, [checked, current, prefs, locale])

  if (!checked) {
    return (
      <div className="splash">
        <LogoMark size={72} />
      </div>
    )
  }
  if (!current) return <ProfileGate />
  if (leaving) {
    return (
      <div className="splash">
        <LogoMark size={72} />
      </div>
    )
  }
  return <MainApp />
}

function MainApp(): React.JSX.Element {
  const settingsLoaded = useSettings((s) => s.loaded)
  // EN/DE içerik kataloğu da gelsin (yalnızca ilk açılışta; birkaç yüz ms), yoksa metin bir an Türkçe görünür
  const catalogReady = useContentCatalog((s) => s.ready)
  // dil sonradan değişince açılış ekranına dönülmez (katalog arkada yüklenir, ekran sonra yeniden çizilir)
  const opened = useRef(false)
  if (settingsLoaded && catalogReady) opened.current = true
  const loaded = opened.current
  const current = useAccount((s) => s.current)
  const theme = useSettings((s) => s.theme)
  const pieceSet = useSettings((s) => s.pieceSet)
  const lang = useSettings((s) => s.language)
  const focus = useFocus()
  const t = useT()

  useEffect(() => {
    void useSettings.getState().load()
    void useProfile.getState().load()
    window.addEventListener('beforeunload', disposeEngines)
    return () => window.removeEventListener('beforeunload', disposeEngines)
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])
  // oyunlarda (PGN, inceleme) görünen ad = profil adı
  useEffect(() => {
    if (!loaded || !current) return
    const name = current.guest ? t('profile.guestName') : current.name
    if (useSettings.getState().playerName !== name) useSettings.getState().set('playerName', name)
  }, [loaded, current, t])
  // yedek geri yükleme / sıfırlama sonrası yeniden açılış bildirimi
  useEffect(() => {
    if (!loaded) return
    const notice = sessionStorage.getItem(NOTICE_KEY)
    if (!notice) return
    sessionStorage.removeItem(NOTICE_KEY)
    toast(notice, 'success', 6000)
  }, [loaded])
  // isteğe bağlı otomatik bulut yedeği (Ayarlar → Bulut yedeği); açılıştan biraz sonra, sessizce
  useEffect(() => {
    if (!loaded) return
    const timer = setTimeout(() => void autoCloudBackup(), 8000)
    return () => clearTimeout(timer)
  }, [loaded])
  useEffect(() => {
    applyPieceSet(pieceSet, lang)
  }, [pieceSet, lang])
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])
  // odak modu: Esc ile çıkılır
  useEffect(() => {
    if (!focus.on) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') useFocus.getState().set(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [focus.on])

  if (!loaded) {
    return (
      <div className="splash">
        <LogoMark size={72} />
      </div>
    )
  }

  const app = (
    <HashRouter>
      <div className={`app ${focus.on ? 'focus' : ''}`} data-focus={focus.on ? '1' : '0'}>
        {!focus.on && <Sidebar />}
        {focus.on && (
          <button className="btn small focus-exit" onClick={() => focus.set(false)} data-testid="focus-exit">
            {t('tool.focusExit')}
          </button>
        )}
        <main className="main">
          <ResumeBanner />
          <WebGate>
          <RouteErrorBoundary>
          <Suspense fallback={<div className="page route-loading" data-testid="route-loading" />}>
          <Routes>
            <Route path="/" element={WEB_LOCKED ? <Navigate to="/online" replace /> : <HomeScreen />} />
            <Route path="/play" element={<PlayScreen />} />
            <Route path="/settings" element={<SettingsScreen />} />
            <Route path="/about" element={<AboutScreen />} />
            <Route path="/profile" element={<ProfileScreen />} />
            <Route path="/online" element={<OnlineScreen />} />
            <Route path="/online/game/:id" element={<LiveGameScreen />} />
            <Route path="/online/watch" element={<WatchScreen />} />
            <Route path="/online/player/:id" element={<PlayerScreen />} />
            <Route path="/online/friends" element={<FriendsScreen />} />
            <Route path="/online/leaderboard" element={<LeaderboardScreen />} />
            <Route path="/online/leagues" element={<LeaguesScreen />} />
            <Route path="/online/tournaments" element={<TournamentsScreen />} />
            <Route path="/online/tournament/:id" element={<TournamentScreen />} />
            <Route path="/puzzles" element={<PuzzlesHub />} />
            <Route path="/puzzles/rated" element={<TrainScreen />} />
            <Route path="/puzzles/train" element={<TrainScreen />} />
            <Route path="/puzzles/themes" element={<ThemesScreen />} />
            <Route path="/puzzles/rush/3" element={<RunScreen key="rush3" mode="rush3" />} />
            <Route path="/puzzles/rush/5" element={<RunScreen key="rush5" mode="rush5" />} />
            <Route path="/puzzles/survival" element={<RunScreen key="survival" mode="survival" />} />
            <Route path="/puzzles/daily" element={<DailyScreen />} />
            <Route path="/puzzles/review" element={<ReviewScreen />} />
            <Route path="/puzzles/mine" element={<MyPuzzlesScreen />} />
            <Route path="/review/:id" element={WEB_LOCKED ? <ReviewTaster><GameReviewScreen /></ReviewTaster> : <GameReviewScreen />} />
            <Route path="/review/:id/test" element={<SelfTestScreen />} />
            <Route path="/analysis" element={<AnalysisScreen />} />
            <Route path="/library" element={<LibraryScreen />} />
            <Route path="/lessons" element={<LessonsHub />} />
            <Route path="/lessons/:id" element={<LessonScreen />} />
            <Route path="/openings" element={<OpeningsHub />} />
            <Route path="/openings/explorer" element={<ExplorerScreen />} />
            <Route path="/openings/report" element={<OpeningReportScreen />} />
            <Route path="/openings/rep/:id" element={<RepertoireScreen />} />
            <Route path="/openings/rep/:id/train" element={<RepTrainScreen />} />
            <Route path="/endgames" element={<EndgamesHub />} />
            <Route path="/endgames/:id" element={<EndgameScreen />} />
            <Route path="/insights" element={<InsightsScreen />} />
            <Route path="/tools" element={<ToolsHub />} />
            <Route path="/tools/coords" element={<CoordsScreen />} />
            <Route path="/tools/vision" element={<VisionScreen />} />
            <Route path="/tools/knight" element={<KnightScreen />} />
            <Route path="/tools/attacked" element={<AttackedScreen />} />
            <Route path="/tools/guess" element={<GuessHub />} />
            <Route path="/tools/guess/:id" element={<GuessScreen />} />
            <Route path="/tools/glossary" element={<GlossaryScreen />} />
            <Route path="/tools/editor" element={<EditorScreen />} />
            <Route path="/tools/mate" element={<MateRaceScreen />} />
            <Route path="/report" element={<WeaknessReportScreen />} />
            <Route path="/coach" element={<CoachScreen />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </Suspense>
          </RouteErrorBoundary>
          </WebGate>
        </main>
        <ChallengeInbox />
        <FriendRequestWatcher />
        <Toasts />
        <UpdateBanner />
      </div>
    </HashRouter>
  )
  return WEB_PUBLIC ? <WebAuthGate>{app}</WebAuthGate> : app
}

/** Web sürümü (pawnup.net/play): yalnızca oyun bölümleri açık, gerisi "uygulamada" ekranı. */
function WebGate({ children }: { children: React.ReactNode }): React.JSX.Element {
  const { pathname } = useLocation()
  return isLocked(pathname) ? <AppOnly /> : <>{children}</>
}
