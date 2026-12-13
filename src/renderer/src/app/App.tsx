import { useEffect } from 'react'
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AppOnly } from '@/features/web/AppOnly'
import { ReviewTaster } from '@/features/web/taster'
import { WebAuthGate } from '@/features/web/WebSignIn'
import { isLocked, WEB_LOCKED } from '@/lib/platform'
import { LogoMark } from '@/components/Logo'
import { Toasts } from '@/components/Toasts'
import { RouteErrorBoundary } from '@/components/ErrorBoundary'
import { UpdateBanner } from '@/components/UpdateBanner'
import { disposeEngines } from '@/engine/engines'
import { EndgameScreen } from '@/features/endgames/EndgameScreen'
import { EndgamesHub } from '@/features/endgames/EndgamesHub'
import { HomeScreen } from '@/features/home/HomeScreen'
import { PlayScreen } from '@/features/play/PlayScreen'
import { AnalysisScreen } from '@/features/analysis/AnalysisScreen'
import { ReportScreen as WeaknessReportScreen } from '@/features/insights/ReportScreen'
import { CoachScreen } from '@/features/coach/CoachScreen'
import { TournamentScreen, TournamentsScreen } from '@/features/online/TournamentScreens'
import { InsightsScreen } from '@/features/insights/InsightsScreen'
import { LessonScreen } from '@/features/lessons/LessonScreen'
import { LessonsHub } from '@/features/lessons/LessonsHub'
import { LibraryScreen } from '@/features/library/LibraryScreen'
import { ExplorerScreen } from '@/features/openings/ExplorerScreen'
import { OpeningsHub } from '@/features/openings/OpeningsHub'
import { RepertoireScreen } from '@/features/openings/RepertoireScreen'
import { ReportScreen as OpeningReportScreen } from '@/features/openings/ReportScreen'
import { TrainScreen as RepTrainScreen } from '@/features/openings/TrainScreen'
import { DailyScreen } from '@/features/puzzles/DailyScreen'
import { MyPuzzlesScreen } from '@/features/puzzles/MyPuzzlesScreen'
import { PuzzlesHub } from '@/features/puzzles/PuzzlesHub'
import { ReviewScreen } from '@/features/puzzles/ReviewScreen'
import { RunScreen } from '@/features/puzzles/RunScreen'
import { ThemesScreen } from '@/features/puzzles/ThemesScreen'
import { TrainScreen } from '@/features/puzzles/TrainScreen'
import { ReviewScreen as GameReviewScreen } from '@/features/review/ReviewScreen'
import { SelfTestScreen } from '@/features/review/SelfTestScreen'
import { SettingsScreen } from '@/features/settings/SettingsScreen'
import { AttackedScreen } from '@/features/tools/AttackedScreen'
import { CoordsScreen } from '@/features/tools/CoordsScreen'
import { EditorScreen } from '@/features/tools/EditorScreen'
import { GlossaryScreen } from '@/features/tools/GlossaryScreen'
import { MateRaceScreen } from '@/features/tools/MateRaceScreen'
import { GuessHub, GuessScreen } from '@/features/tools/GuessScreen'
import { KnightScreen } from '@/features/tools/KnightScreen'
import { ToolsHub } from '@/features/tools/ToolsHub'
import { AboutScreen } from '@/features/about/AboutScreen'
import { useFocus } from '@/features/tools/toolStore'
import { autoCloudBackup } from '@/features/settings/CommunityCards'
import { VisionScreen } from '@/features/tools/VisionScreen'
import { pickLanguage, useT } from '@/i18n'
import { applyPieceSet } from '@/lib/pieceSets'
import { toast } from '@/store/toast'
import { NOTICE_KEY } from '@/features/settings/SettingsScreen'
import { ProfileGate } from '@/features/profile/ProfileGate'
import { ProfileScreen } from '@/features/profile/ProfileScreen'
import { OnlineScreen } from '@/features/online/OnlineScreen'
import { LiveGameScreen } from '@/features/online/LiveGameScreen'
import { PlayerScreen } from '@/features/online/PlayerScreen'
import { WatchScreen } from '@/features/online/WatchScreen'
import { FriendsScreen } from '@/features/online/FriendsScreen'
import { LeaderboardScreen } from '@/features/online/LeaderboardScreen'
import { ChallengeInbox, FriendRequestWatcher } from '@/features/online/social'
import { useAccount } from '@/store/account'
import { useProfile } from '@/store/profile'
import { useSettings } from '@/store/settings'
import { Sidebar } from './Sidebar'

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
  const loaded = useSettings((s) => s.loaded)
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
          <WebGate>
          <RouteErrorBoundary>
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
  return WEB_LOCKED ? <WebAuthGate>{app}</WebAuthGate> : app
}

/** Web sürümü (pawnup.net/play): yalnızca oyun bölümleri açık, gerisi "uygulamada" ekranı. */
function WebGate({ children }: { children: React.ReactNode }): React.JSX.Element {
  const { pathname } = useLocation()
  return isLocked(pathname) ? <AppOnly /> : <>{children}</>
}
