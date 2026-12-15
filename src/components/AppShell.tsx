import React, { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Music2,
  Flame,
  SlidersHorizontal,
  Headphones,
  UserCircle2,
  ChevronLeft,
  Plus,
  Sun,
  Moon,
  MapPin,
} from 'lucide-react';
import { useApp } from '../services/appState';
import { GuestTrialBanner } from './MandatoryAuthGate';

const TOOL_TITLES: Record<string, { zh: string; en: string }> = {
  '/tools/checkup': { zh: '吉他声音体检', en: 'Guitar Checkup' },
  '/tools/tuner': { zh: '调音器', en: 'Tuner' },
  '/tools/metronome': { zh: '节拍器', en: 'Metronome' },
  '/tools/chords': { zh: '和弦速查', en: 'Chords' },
  '/tools/fretboard': { zh: '查指板音名', en: 'Fretboard' },
  '/tools/caged': { zh: '全指板指型', en: 'CAGED System' },
  '/tools/circle': { zh: '变调夹换调', en: 'Capo & Key' },
  '/tools/theory': { zh: '入门乐理', en: 'Music Theory' },
  '/tools/sizing': { zh: '选琴尺寸', en: 'Guitar Sizing' },
};

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    theme,
    toggleTheme,
    t,
    user,
    coachOpen,
    openCoach,
    closeCoach,
    setUploadOpen,
    setStoreModalOpen,
  } = useApp();

  const location = useLocation();
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [location.pathname]);

  const path = location.pathname;
  const isRootTab = path === '/' || path === '/training' || path === '/tools' || path === '/auth';
  const isPracticeImmersive = path.startsWith('/practice/') || path.endsWith('/live');

  const getNavMeta = (): { title: string; backLabel?: string; backTo?: string } => {
    if (path === '/') return { title: t('曲谱库', 'Library') };
    if (path === '/training') return { title: t('从零学琴', 'Learn Guitar') };
    if (path === '/curriculum' || path.startsWith('/curriculum/')) {
      return { title: t('佳茵系统教程', 'Curriculum'), backLabel: t('学琴', 'Learn'), backTo: '/training' };
    }
    if (path === '/tools') return { title: t('工具箱', 'Tools') };
    if (path === '/auth') return { title: t('我的', 'Account') };
    if (path === '/teacher') {
      return { title: t('老师教研后台', 'Teacher Console'), backLabel: t('我的', 'Account'), backTo: '/auth' };
    }
    if (path === '/download') {
      return { title: t('下载指板光 App', 'Download App'), backLabel: t('首页', 'Home'), backTo: '/' };
    }
    if (path === '/courses' || path === '/rewards') {
      return {
        title: path === '/rewards' ? t('推荐抽成与积分', 'Referral Rewards') : t('佳茵选课中心', 'Courses & Rewards'),
        backLabel: t('我的', 'Account'),
        backTo: '/auth',
      };
    }
    if (path === '/studio' || path.startsWith('/lesson/')) {
      return { title: t('AI 白板讲题', 'AI Step Tutor'), backLabel: t('工具箱', 'Tools'), backTo: '/tools' };
    }
    if (path.startsWith('/practice/')) {
      const songId = path.replace('/practice/', '');
      return { title: t('动态跟弹', 'Play Along'), backLabel: t('曲谱', 'Score'), backTo: `/score/${songId}` };
    }
    if (path.endsWith('/live')) {
      const songId = path.replace('/score/', '').replace('/live', '');
      return { title: t('现场解析', 'Live Guide'), backLabel: t('曲谱', 'Score'), backTo: `/score/${songId}` };
    }
    if (path.startsWith('/score/')) {
      return { title: t('曲谱详情', 'Chart'), backLabel: t('曲谱库', 'Library'), backTo: '/' };
    }
    if (TOOL_TITLES[path]) {
      return {
        title: t(TOOL_TITLES[path].zh, TOOL_TITLES[path].en),
        backLabel: t('工具箱', 'Tools'),
        backTo: '/tools',
      };
    }
    return { title: t('指板光', 'FretGlow'), backLabel: t('返回', 'Back'), backTo: '/' };
  };

  const navMeta = getNavMeta();
  const isAuthenticated = Boolean(user.loggedIn && user.userId);
  const showBottomTabs = isAuthenticated;
  const showBarGlass = !isRootTab || scrolled || path === '/auth';
  const showCenterTitle = !isRootTab || scrolled;

  // Wide Studio routes expand gracefully on iPad & desktop; focused tools stay balanced at max-w-4xl
  const isWideStudioRoute =
    path === '/' ||
    path === '/training' ||
    path === '/curriculum' ||
    path.startsWith('/curriculum/') ||
    path.startsWith('/practice/') ||
    path.startsWith('/score/') ||
    path === '/studio' ||
    path.startsWith('/lesson/') ||
    path === '/tools/fretboard' ||
    path === '/tools/caged' ||
    path === '/tools/chords';

  const containerMaxCls = isWideStudioRoute ? 'max-w-5xl xl:max-w-6xl' : 'max-w-4xl';

  return (
    <div
      className={`min-h-[100dvh] flex flex-col pt-[calc(var(--nav-h)+env(safe-area-inset-top,0px))] ${
        showBottomTabs
          ? 'pb-[calc(var(--tab-h)+14px+env(safe-area-inset-bottom,0px))] lg:pb-[calc(20px+env(safe-area-inset-bottom,0px))] lg:pl-[calc(var(--rail-w)+env(safe-area-inset-left,0px))]'
          : 'pb-[calc(20px+env(safe-area-inset-bottom,0px))]'
      }`}
    >
      {/* Crisp Adaptive Translucent Studio Navigation Bar */}
      <header
        className={`fixed top-0 left-0 right-0 z-30 safe-top transition-colors duration-200 ${
          showBottomTabs ? 'lg:left-[calc(var(--rail-w)+env(safe-area-inset-left,0px))]' : ''
        } ${showBarGlass ? 'ios-nav-glass' : 'bg-transparent border-b border-transparent'}`}
      >
        <div
          className={`${containerMaxCls} mx-auto h-[var(--nav-h)] grid grid-cols-[1fr_auto_1fr] gap-2 items-center px-[max(14px,env(safe-area-inset-left,0px))] lg:px-6`}
        >
          {/* Left: Back Chevron on sub-pages, or restrained brand mark on root */}
          <div className="flex items-center justify-start min-w-0">
            {!isRootTab && navMeta.backTo ? (
              <button
                type="button"
                onClick={() => navigate(navMeta.backTo!)}
                className="inline-flex items-center -ml-1.5 py-1 pr-2 text-[var(--accent)] text-[15.5px] font-medium active:opacity-55 transition-opacity whitespace-nowrap"
              >
                <ChevronLeft className="w-5 h-5 stroke-[2.2] -mr-0.5 shrink-0" />
                <span className="truncate">{navMeta.backLabel}</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold tracking-tight text-[var(--text-secondary)] whitespace-nowrap">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] shrink-0" aria-hidden="true" />
                <span>{t('指板光', 'FretGlow')}</span>
              </span>
            )}
          </div>

          {/* Center: 16.5px Semibold Navigation Title */}
          <div className="flex items-center justify-center min-w-0">
            <span
              className={`text-[16px] font-semibold tracking-tight text-[var(--text-primary)] truncate transition-opacity duration-200 ${
                showCenterTitle ? 'opacity-100' : 'opacity-0'
              }`}
            >
              {navMeta.title}
            </span>
          </div>

          {/* Right: Max 2 clean studio action buttons */}
          <div className="flex items-center justify-end gap-2">
            {path === '/' && (
              <button
                type="button"
                onClick={() => setUploadOpen(true)}
                aria-label={t('导入或拍谱', 'Import or scan chart')}
                className="w-8 h-8 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] inline-flex items-center justify-center hover:brightness-95 active:scale-95 transition"
              >
                <Plus className="w-[17px] h-[17px] stroke-[2.3]" />
              </button>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={t('切换浅色与深色模式', 'Toggle appearance')}
              className="w-8 h-8 rounded-full bg-[var(--bg-soft)] text-[var(--text-secondary)] inline-flex items-center justify-center hover:text-[var(--text-primary)] active:scale-95 transition"
            >
              {theme === 'light' ? (
                <Moon className="w-[15px] h-[15px]" />
              ) : (
                <Sun className="w-[15px] h-[15px] text-[var(--color-warn)]" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container (Expands smoothly on iPad/Tablets & Desktop) */}
      <main
        className={`flex-1 w-full ${containerMaxCls} mx-auto pt-2 pb-6 px-[max(16px,env(safe-area-inset-left,0px))] sm:px-5 lg:px-6`}
      >
        <GuestTrialBanner />
        {children}
      </main>

      {/* Subtle Grouped Footer */}
      {!isPracticeImmersive && (
        <footer className={`${containerMaxCls} w-full mx-auto px-4 lg:px-6 pt-2 pb-6 text-center text-[12px] text-[var(--text-muted)]`}>
          <button
            type="button"
            onClick={() => setStoreModalOpen(true)}
            className="inline-flex items-center gap-1 hover:text-[var(--accent)] transition-colors"
          >
            <MapPin className="w-3 h-3 text-[var(--accent)]" />
            <span>{t('指板光 FretGlow · 佳茵乐器教研出品', 'FretGlow · Crafted by Jiayin Music')}</span>
          </button>
        </footer>
      )}

      {/* Adaptive Translucent Navigation: Bottom TabBar (<1024px) & Left Studio Rail (iPad Landscape / Desktop >=1024px) */}
      {showBottomTabs && (
        <nav
          aria-label="主导航"
          className="fixed bottom-0 left-0 right-0 z-40 ios-tab-glass tablet-rail-adaptive pb-[env(safe-area-inset-bottom,0px)] pl-[env(safe-area-inset-left,0px)] pr-[env(safe-area-inset-right,0px)] lg:top-0 lg:right-auto lg:w-[calc(var(--rail-w)+env(safe-area-inset-left,0px))] lg:pr-0 lg:pt-[calc(14px+env(safe-area-inset-top,0px))] lg:pb-[calc(16px+env(safe-area-inset-bottom,0px))] lg:flex lg:flex-col lg:items-center"
        >
          {/* Tablet / Desktop Left Rail Brand Emblem */}
          <div className="hidden lg:flex flex-col items-center gap-1 pb-5 pt-1 select-none">
            <span className="w-9 h-9 rounded-[11px] bg-[var(--accent)] text-white inline-flex items-center justify-center shadow-xs">
              <Music2 className="w-5 h-5 stroke-[2.2]" />
            </span>
            <span className="text-[10px] font-bold tracking-tight text-[var(--text-secondary)]">
              {t('指板光', 'FretGlow')}
            </span>
          </div>

          <div className="max-w-2xl mx-auto h-[var(--tab-h)] grid grid-cols-5 items-center lg:w-full lg:max-w-none lg:h-auto lg:flex lg:flex-col lg:gap-2 lg:px-2">
            <NavLink
              to="/"
              end
              onClick={() => coachOpen && closeCoach()}
              className={({ isActive }) =>
                `landscape-tab-item relative flex flex-col items-center justify-center gap-[3px] h-full lg:h-auto lg:w-full lg:py-2.5 lg:rounded-[14px] transition-colors active:scale-95 ${
                  isActive && !coachOpen
                    ? 'text-[var(--accent)] lg:bg-[var(--accent-soft)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] lg:hover:bg-[var(--bg-soft)]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && !coachOpen && (
                    <span
                      className="landscape-tab-indicator absolute top-0 w-5 h-[2px] rounded-full bg-[var(--accent)] lg:hidden"
                      aria-hidden="true"
                    />
                  )}
                  <Music2 className="w-[21px] h-[21px] stroke-[1.9] shrink-0" />
                  <span className="text-[10px] lg:text-[11px] font-medium leading-none">{t('曲谱', 'Library')}</span>
                </>
              )}
            </NavLink>

            <NavLink
              to="/training"
              onClick={() => coachOpen && closeCoach()}
              className={({ isActive }) =>
                `landscape-tab-item relative flex flex-col items-center justify-center gap-[3px] h-full lg:h-auto lg:w-full lg:py-2.5 lg:rounded-[14px] transition-colors active:scale-95 ${
                  isActive && !coachOpen
                    ? 'text-[var(--accent)] lg:bg-[var(--accent-soft)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] lg:hover:bg-[var(--bg-soft)]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && !coachOpen && (
                    <span
                      className="landscape-tab-indicator absolute top-0 w-5 h-[2px] rounded-full bg-[var(--accent)] lg:hidden"
                      aria-hidden="true"
                    />
                  )}
                  <Flame className="w-[21px] h-[21px] stroke-[1.9] shrink-0" />
                  <span className="text-[10px] lg:text-[11px] font-medium leading-none">{t('练习', 'Practice')}</span>
                </>
              )}
            </NavLink>

            <NavLink
              to="/tools"
              onClick={() => coachOpen && closeCoach()}
              className={({ isActive }) =>
                `landscape-tab-item relative flex flex-col items-center justify-center gap-[3px] h-full lg:h-auto lg:w-full lg:py-2.5 lg:rounded-[14px] transition-colors active:scale-95 ${
                  isActive && !coachOpen
                    ? 'text-[var(--accent)] lg:bg-[var(--accent-soft)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] lg:hover:bg-[var(--bg-soft)]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && !coachOpen && (
                    <span
                      className="landscape-tab-indicator absolute top-0 w-5 h-[2px] rounded-full bg-[var(--accent)] lg:hidden"
                      aria-hidden="true"
                    />
                  )}
                  <SlidersHorizontal className="w-[21px] h-[21px] stroke-[1.9] shrink-0" />
                  <span className="text-[10px] lg:text-[11px] font-medium leading-none">{t('工具', 'Tools')}</span>
                </>
              )}
            </NavLink>

            <button
              type="button"
              onClick={() => (coachOpen ? closeCoach() : openCoach({ page: location.pathname }))}
              className={`landscape-tab-item relative flex flex-col items-center justify-center gap-[3px] h-full lg:h-auto lg:w-full lg:py-2.5 lg:rounded-[14px] transition-colors active:scale-95 ${
                coachOpen
                  ? 'text-[var(--accent)] lg:bg-[var(--accent-soft)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] lg:hover:bg-[var(--bg-soft)]'
              }`}
            >
              {coachOpen && (
                <span
                  className="landscape-tab-indicator absolute top-0 w-5 h-[2px] rounded-full bg-[var(--accent)] lg:hidden"
                  aria-hidden="true"
                />
              )}
              <Headphones className="w-[21px] h-[21px] stroke-[1.9] shrink-0" />
              <span className="text-[10px] lg:text-[11px] font-medium leading-none">{t('AI 陪练', 'AI Coach')}</span>
            </button>

            <NavLink
              to="/auth"
              onClick={() => coachOpen && closeCoach()}
              className={({ isActive }) =>
                `landscape-tab-item relative flex flex-col items-center justify-center gap-[3px] h-full lg:h-auto lg:w-full lg:py-2.5 lg:rounded-[14px] transition-colors active:scale-95 ${
                  isActive && !coachOpen
                    ? 'text-[var(--accent)] lg:bg-[var(--accent-soft)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] lg:hover:bg-[var(--bg-soft)]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && !coachOpen && (
                    <span
                      className="landscape-tab-indicator absolute top-0 w-5 h-[2px] rounded-full bg-[var(--accent)] lg:hidden"
                      aria-hidden="true"
                    />
                  )}
                  <UserCircle2 className="w-[21px] h-[21px] stroke-[1.9] shrink-0" />
                  <span className="text-[10px] lg:text-[11px] font-medium leading-none">{t('我的', 'Account')}</span>
                </>
              )}
            </NavLink>
          </div>
        </nav>
      )}
    </div>
  );
};
