import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AppProvider } from './services/appState';
import { AppShell } from './components/AppShell';
import { MandatoryAuthGate } from './components/MandatoryAuthGate';
import { AICoachDrawer } from './components/AICoachDrawer';
import { ScoreUploadModal } from './components/ScoreUploadModal';
import { PracticePosterModal } from './components/PracticePosterModal';
import { StoreBookingModal } from './components/StoreBookingModal';

import { LibraryPage } from './pages/LibraryPage';
import { ScoreDetailPage } from './pages/ScoreDetailPage';
import { LiveBreakdownPage } from './pages/LiveBreakdownPage';
import { PracticePlayerPage } from './pages/PracticePlayerPage';
import { TrainingPage } from './pages/TrainingPage';
import { ToolsHubPage } from './pages/ToolsHubPage';
import { TunerPage } from './pages/tools/TunerPage';
import { CheckupPage } from './pages/tools/CheckupPage';
import { MetronomePage } from './pages/tools/MetronomePage';
import { ChordsPage } from './pages/tools/ChordsPage';
import { FretboardPage } from './pages/tools/FretboardPage';
import { CagedPage } from './pages/tools/CagedPage';
import { CircleCapoPage } from './pages/tools/CircleCapoPage';
import { TheoryPage } from './pages/tools/TheoryPage';
import { SizingPage } from './pages/tools/SizingPage';
import { AuthPage } from './pages/AuthPage';

const TeacherAdminPage = lazy(() =>
  import('./pages/TeacherAdminPage').then((m) => ({ default: m.TeacherAdminPage }))
);
const DownloadPage = lazy(() =>
  import('./pages/DownloadPage').then((m) => ({ default: m.DownloadPage }))
);
const BoardStudioPage = lazy(() =>
  import('./pages/BoardStudioPage').then((m) => ({ default: m.BoardStudioPage }))
);
const CoursesRewardsPage = lazy(() =>
  import('./pages/CoursesRewardsPage').then((m) => ({ default: m.CoursesRewardsPage }))
);

const ScrollToTop: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

const RouteFallback: React.FC = () => (
  <div className="min-h-[60dvh] flex items-center justify-center text-[13.5px] text-[var(--text-muted)]">
    正在加载页面…
  </div>
);

const AppContent: React.FC = () => {
  const { pathname } = useLocation();
  const isStandaloneTeacher = pathname === '/teacher' || pathname.startsWith('/teacher/');

  // Completely independent Teacher Admin Console (no student AppShell or bottom tabs)
  if (isStandaloneTeacher) {
    return (
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/teacher" element={<TeacherAdminPage />} />
          <Route path="/teacher/*" element={<TeacherAdminPage />} />
        </Routes>
      </Suspense>
    );
  }

  return (
    <MandatoryAuthGate>
      <AppShell>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<LibraryPage />} />
            <Route path="/score/:id" element={<ScoreDetailPage />} />
            <Route path="/score/:id/live" element={<LiveBreakdownPage />} />
            <Route path="/practice/:id" element={<PracticePlayerPage />} />
            <Route path="/training" element={<TrainingPage />} />
            <Route path="/tools" element={<ToolsHubPage />} />
            <Route path="/tools/tuner" element={<TunerPage />} />
            <Route path="/tools/checkup" element={<CheckupPage />} />
            <Route path="/tools/metronome" element={<MetronomePage />} />
            <Route path="/tools/chords" element={<ChordsPage />} />
            <Route path="/tools/fretboard" element={<FretboardPage />} />
            <Route path="/tools/caged" element={<CagedPage />} />
            <Route path="/tools/circle" element={<CircleCapoPage />} />
            <Route path="/circle" element={<CircleCapoPage />} />
            <Route path="/tools/theory" element={<TheoryPage />} />
            <Route path="/tools/sizing" element={<SizingPage />} />
            <Route path="/courses" element={<CoursesRewardsPage />} />
            <Route path="/rewards" element={<CoursesRewardsPage />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/download" element={<DownloadPage />} />
            <Route path="/dl" element={<Navigate to="/download" replace />} />
            <Route path="/studio" element={<BoardStudioPage />} />
            <Route path="/lesson/:id" element={<BoardStudioPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </AppShell>

      {/* Global Floating Overlays (0ms instant open) */}
      <AICoachDrawer />
      <ScoreUploadModal />
      <PracticePosterModal />
      <StoreBookingModal />
    </MandatoryAuthGate>
  );
};

export const App: React.FC = () => {
  return (
    <AppProvider>
      <BrowserRouter>
        <ScrollToTop />
        <AppContent />
      </BrowserRouter>
    </AppProvider>
  );
};

export default App;
