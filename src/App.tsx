import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { RefreshCw } from 'lucide-react';
import { AppProvider, useApp } from './services/appState';
import { AppShell } from './components/AppShell';
import { EdgeSwipeBack } from './components/EdgeSwipeBack';
import {
  canPopNavHistory,
  claimBackAction,
  getActiveBackInterceptor,
  getSavedScrollPosition,
  saveScrollPosition,
} from './utils/navHistory';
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
const CurriculumPage = lazy(() =>
  import('./pages/CurriculumPage').then((m) => ({ default: m.CurriculumPage }))
);
const TranscribePage = lazy(() =>
  import('./pages/tools/TranscribePage').then((m) => ({ default: m.TranscribePage }))
);

interface ErrorBoundaryState {
  hasError: boolean;
}

class RouteErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[55dvh] flex items-center justify-center px-4">
          <div className="ios-group max-w-sm w-full p-6 text-center space-y-3">
            <div className="text-[16px] font-semibold text-[var(--text-primary)]">
              页面加载异常
            </div>
            <p className="text-[13px] text-[var(--text-muted)] leading-relaxed">
              可能是网络波动或版本刚更新，点击下方重新加载即可恢复。
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="h-10 px-5 rounded-[10px] bg-[var(--accent)] text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-1.5 active:scale-95 transition"
            >
              <RefreshCw className="w-4 h-4" />
              重新加载
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const ScrollToTop: React.FC = () => {
  const { key, pathname } = useLocation();
  const navType = useNavigationType();
  const prevPathRef = useRef(pathname);

  useEffect(() => {
    const onScroll = () => saveScrollPosition(key, window.scrollY);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      saveScrollPosition(key, window.scrollY);
      window.removeEventListener('scroll', onScroll);
    };
  }, [key]);

  useEffect(() => {
    const pathChanged = prevPathRef.current !== pathname;
    prevPathRef.current = pathname;
    if (navType === 'POP') {
      const saved = getSavedScrollPosition(key);
      if (typeof saved === 'number') {
        requestAnimationFrame(() => window.scrollTo(0, saved));
        return;
      }
    }
    if (navType === 'PUSH' && pathChanged) {
      window.scrollTo(0, 0);
    }
  }, [key, pathname, navType]);

  return null;
};

/**
 * Native Android physical/gesture Back button handler:
 * 1) Close any open modal/drawer first
 * 2) Navigate back inside React Router on non-root pages
 * 3) On root tabs, show subtle toast & require double-press within 2s before exiting
 */
const NativeBackHandler: React.FC = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const {
    t,
    coachOpen,
    closeCoach,
    uploadOpen,
    setUploadOpen,
    posterOpen,
    setPosterOpen,
    storeModalOpen,
    setStoreModalOpen,
  } = useApp();
  const lastBackAtRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);
  const [exitToast, setExitToast] = useState(false);
  const stateRef = useRef({ pathname, coachOpen, uploadOpen, posterOpen, storeModalOpen });

  useEffect(() => {
    stateRef.current = { pathname, coachOpen, uploadOpen, posterOpen, storeModalOpen };
  }, [pathname, coachOpen, uploadOpen, posterOpen, storeModalOpen]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let removed = false;
    let handle: { remove: () => Promise<void> } | null = null;

    void CapApp.addListener('backButton', ({ canGoBack }) => {
      if (!claimBackAction()) return;
      const interceptor = getActiveBackInterceptor();
      if (interceptor) {
        interceptor.onBack();
        return;
      }
      const st = stateRef.current;
      if (st.coachOpen) {
        closeCoach();
        return;
      }
      if (st.uploadOpen) {
        setUploadOpen(false);
        return;
      }
      if (st.posterOpen) {
        setPosterOpen(false);
        return;
      }
      if (st.storeModalOpen) {
        setStoreModalOpen(false);
        return;
      }
      if (canPopNavHistory()) {
        navigate(-1);
        return;
      }
      const isRoot =
        st.pathname === '/' ||
        st.pathname === '/training' ||
        st.pathname === '/tools' ||
        st.pathname === '/auth';
      if (!isRoot) {
        if (canGoBack) {
          navigate(-1);
        } else {
          navigate('/', { replace: true });
        }
        return;
      }
      if (st.pathname !== '/') {
        navigate('/', { replace: true, state: { tabSwitch: true } });
        return;
      }
      const now = Date.now();
      if (now - lastBackAtRef.current < 2000) {
        void CapApp.exitApp();
      } else {
        lastBackAtRef.current = now;
        setExitToast(true);
        if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = window.setTimeout(() => setExitToast(false), 2000);
      }
    }).then((h) => {
      if (removed) {
        void h.remove();
      } else {
        handle = h;
      }
    });

    return () => {
      removed = true;
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (handle) void handle.remove();
    };
  }, [closeCoach, navigate, setPosterOpen, setStoreModalOpen, setUploadOpen]);

  if (!exitToast) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[100] px-4 py-2 rounded-full bg-[var(--text-primary)] text-[var(--bg-page)] text-[12.5px] font-medium shadow-lg pointer-events-none"
    >
      {t('再按一次返回键退出指板光', 'Press back again to exit')}
    </div>
  );
};

const RouteFallback: React.FC = () => {
  const { t } = useApp();
  return (
    <div className="min-h-[55dvh] flex flex-col items-center justify-center gap-2.5 text-[13px] text-[var(--text-muted)]">
      <span
        className="w-5 h-5 rounded-full border-2 border-[var(--border-subtle)] border-t-[var(--accent)] animate-spin"
        aria-hidden="true"
      />
      <span>{t('正在加载页面…', 'Loading…')}</span>
    </div>
  );
};

const PitchRedirect: React.FC = () => {
  useEffect(() => {
    window.location.replace('/pitch.html');
  }, []);
  return <RouteFallback />;
};

const AppContent: React.FC = () => {
  const { pathname } = useLocation();
  const isStandaloneTeacher = pathname === '/teacher' || pathname.startsWith('/teacher/');
  const isPitchPage = pathname === '/pitch' || pathname === '/pitch/';

  if (isPitchPage) {
    return <PitchRedirect />;
  }

  if (isStandaloneTeacher) {
    return (
      <RouteErrorBoundary>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/teacher" element={<TeacherAdminPage />} />
            <Route path="/teacher/*" element={<TeacherAdminPage />} />
          </Routes>
        </Suspense>
      </RouteErrorBoundary>
    );
  }

  return (
    <MandatoryAuthGate>
      <AppShell>
        <RouteErrorBoundary>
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
              <Route path="/circle" element={<Navigate to="/tools/circle" replace />} />
              <Route path="/tools/theory" element={<TheoryPage />} />
              <Route path="/tools/sizing" element={<SizingPage />} />
              <Route path="/tools/transcribe" element={<TranscribePage />} />
              <Route path="/courses" element={<CoursesRewardsPage />} />
              <Route path="/rewards" element={<CoursesRewardsPage />} />
              <Route path="/curriculum" element={<CurriculumPage />} />
              <Route path="/curriculum/:lessonId" element={<CurriculumPage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/download" element={<DownloadPage />} />
              <Route path="/dl" element={<Navigate to="/download" replace />} />
              <Route path="/studio" element={<BoardStudioPage />} />
              <Route path="/lesson/:id" element={<BoardStudioPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </RouteErrorBoundary>
      </AppShell>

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
        <NativeBackHandler />
        <EdgeSwipeBack />
        <AppContent />
      </BrowserRouter>
    </AppProvider>
  );
};

export default App;
