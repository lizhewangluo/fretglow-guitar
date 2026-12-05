import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider } from './services/appState';
import { AppShell } from './components/AppShell';
import { AICoachDrawer } from './components/AICoachDrawer';
import { LibraryPage } from './pages/LibraryPage';
import { TrainingPage } from './pages/TrainingPage';
import { ToolsHubPage } from './pages/ToolsHubPage';
import { AuthPage } from './pages/AuthPage';
import { ScoreDetailPage } from './pages/ScoreDetailPage';
import { PracticePlayerPage } from './pages/PracticePlayerPage';

const ScoreUploadModal = lazy(() => import('./components/ScoreUploadModal').then((m) => ({ default: m.ScoreUploadModal })));
const PracticePosterModal = lazy(() => import('./components/PracticePosterModal').then((m) => ({ default: m.PracticePosterModal })));
const StoreBookingModal = lazy(() => import('./components/StoreBookingModal').then((m) => ({ default: m.StoreBookingModal })));

const LiveBreakdownPage = lazy(() => import('./pages/LiveBreakdownPage').then((m) => ({ default: m.LiveBreakdownPage })));
const TunerPage = lazy(() => import('./pages/tools/TunerPage').then((m) => ({ default: m.TunerPage })));
const CheckupPage = lazy(() => import('./pages/tools/CheckupPage').then((m) => ({ default: m.CheckupPage })));
const MetronomePage = lazy(() => import('./pages/tools/MetronomePage').then((m) => ({ default: m.MetronomePage })));
const ChordsPage = lazy(() => import('./pages/tools/ChordsPage').then((m) => ({ default: m.ChordsPage })));
const FretboardPage = lazy(() => import('./pages/tools/FretboardPage').then((m) => ({ default: m.FretboardPage })));
const CagedPage = lazy(() => import('./pages/tools/CagedPage').then((m) => ({ default: m.CagedPage })));
const CircleCapoPage = lazy(() => import('./pages/tools/CircleCapoPage').then((m) => ({ default: m.CircleCapoPage })));
const TheoryPage = lazy(() => import('./pages/tools/TheoryPage').then((m) => ({ default: m.TheoryPage })));
const SizingPage = lazy(() => import('./pages/tools/SizingPage').then((m) => ({ default: m.SizingPage })));
const TeacherAdminPage = lazy(() => import('./pages/TeacherAdminPage').then((m) => ({ default: m.TeacherAdminPage })));
const DownloadPage = lazy(() => import('./pages/DownloadPage').then((m) => ({ default: m.DownloadPage })));
const BoardStudioPage = lazy(() => import('./pages/BoardStudioPage'));

const PageLoading: React.FC = () => (
  <div className="p-10 text-center text-[13px] text-[var(--text-muted)]">正在加载页面…</div>
);

export const App: React.FC = () => {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppShell>
          <Suspense fallback={<PageLoading />}>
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
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/teacher" element={<TeacherAdminPage />} />
              <Route path="/download" element={<DownloadPage />} />
              <Route path="/dl" element={<Navigate to="/download" replace />} />
              <Route path="/studio" element={<BoardStudioPage />} />
              <Route path="/lesson/:id" element={<BoardStudioPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </AppShell>

        {/* Global Floating Overlays */}
        <AICoachDrawer />
        <Suspense fallback={null}>
          <ScoreUploadModal />
          <PracticePosterModal />
          <StoreBookingModal />
        </Suspense>
      </BrowserRouter>
    </AppProvider>
  );
};

export default App;
