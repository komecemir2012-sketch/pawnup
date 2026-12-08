import { useEffect } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { LogoMark } from '@/components/Logo'
import { Toasts } from '@/components/Toasts'
import { disposeEngines } from '@/engine/engines'
import { HomeScreen } from '@/features/home/HomeScreen'
import { ComingSoon } from '@/features/placeholder/ComingSoon'
import { PlayScreen } from '@/features/play/PlayScreen'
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
            <Route path="/puzzles" element={<ComingSoon section="nav.puzzles" description="coming.puzzles" phase={2} icon="puzzle" />} />
            <Route path="/lessons" element={<ComingSoon section="nav.lessons" description="coming.lessons" phase={5} icon="lessons" />} />
            <Route path="/openings" element={<ComingSoon section="nav.openings" description="coming.openings" phase={4} icon="openings" />} />
            <Route path="/endgames" element={<ComingSoon section="nav.endgames" description="coming.endgames" phase={5} icon="endgames" />} />
            <Route path="/analysis" element={<ComingSoon section="nav.analysis" description="coming.analysis" phase={3} icon="analysis" />} />
            <Route path="/library" element={<ComingSoon section="nav.library" description="coming.library" phase={3} icon="library" />} />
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
