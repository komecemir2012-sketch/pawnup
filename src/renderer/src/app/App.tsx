import { useEffect } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { LogoMark } from '@/components/Logo'
import { Toasts } from '@/components/Toasts'
import { disposeEngines } from '@/engine/engines'
import { EndgameScreen } from '@/features/endgames/EndgameScreen'
import { EndgamesHub } from '@/features/endgames/EndgamesHub'
import { HomeScreen } from '@/features/home/HomeScreen'
import { ComingSoon } from '@/features/placeholder/ComingSoon'
import { PlayScreen } from '@/features/play/PlayScreen'
import { AnalysisScreen } from '@/features/analysis/AnalysisScreen'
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
import { applyPieceSet } from '@/lib/pieceSets'
import { useProfile } from '@/store/profile'
import { useSettings } from '@/store/settings'
import { Sidebar } from './Sidebar'

export function App(): React.JSX.Element {
  const loaded = useSettings((s) => s.loaded)
  const theme = useSettings((s) => s.theme)
  const pieceSet = useSettings((s) => s.pieceSet)
  const lang = useSettings((s) => s.language)

  useEffect(() => {
    void useSettings.getState().load()
    void useProfile.getState().load()
    window.addEventListener('beforeunload', disposeEngines)
    return () => window.removeEventListener('beforeunload', disposeEngines)
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])
  useEffect(() => {
    applyPieceSet(pieceSet)
  }, [pieceSet])
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  if (!loaded) {
    return (
      <div className="splash">
        <LogoMark size={72} />
      </div>
    )
  }

  return (
    <HashRouter>
      <div className="app">
        <Sidebar />
        <main className="main">
          <Routes>
            <Route path="/" element={<HomeScreen />} />
            <Route path="/play" element={<PlayScreen />} />
            <Route path="/settings" element={<SettingsScreen />} />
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
            <Route path="/review/:id" element={<GameReviewScreen />} />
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
            <Route path="/insights" element={<ComingSoon section="nav.insights" description="coming.insights" phase={6} icon="insights" />} />
            <Route path="/tools" element={<ComingSoon section="nav.tools" description="coming.tools" phase={6} icon="tools" />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <Toasts />
      </div>
    </HashRouter>
  )
}
