import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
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
import { TeacherAdminPage } from './pages/TeacherAdminPage';
import { DownloadPage } from './pages/DownloadPage';
import { BoardStudioPage } from './pages/BoardStudioPage';

export const App: React.FC = () => {
  return (
    <AppProvider>
      <BrowserRouter>
        <MandatoryAuthGate>
          <AppShell>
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
          </AppShell>

          {/* Global Floating Overlays (0ms instant open) */}
          <AICoachDrawer />
          <ScoreUploadModal />
          <PracticePosterModal />
          <StoreBookingModal />
        </MandatoryAuthGate>
      </BrowserRouter>
    </AppProvider>
  );
};

export default App;
