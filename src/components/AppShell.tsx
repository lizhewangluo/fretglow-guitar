import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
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
  Download,
} from 'lucide-react';
import { useApp } from '../services/appState';
import { GuestTrialBanner } from './MandatoryAuthGate';
import {
  getNavHistoryStack,
  syncNavHistory,
  type NavHistoryEntry,
} from '../utils/navHistory';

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

const ROOT_TAB_PATHS = new Set(['/', '/training', '/tools', '/auth']);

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
  const navType = useNavigationType();
  const [scrolled, setScrolled] = useState(false);
  const [historyStack, setHistoryStack] = useState<NavHistoryEntry[]>(() => {
    const existing = getNavHistoryStack();
    return existing.length > 0
      ? existing
      : [{ key: location.key, pathname: location.pathname, search: location.search }];
  });

  const isNativeApp = Capacitor.isNativePlatform();

  // Synchronize the universal in-app navigation stack so Back ALWAYS returns to the exact source page
  // (including when entering /training, /tools, or /auth from an in-page card instead of the bottom TabBar!)
  useEffect(() => {
    const isTabSwitch = Boolean((location.state as { tabSwitch?: boolean } | null)?.tabSwitch);
    const next = syncNavHistory(
      { key: location.key, pathname: location.pathname, search: location.search },
      navType,
      isTabSwitch
    );
    setHistoryStack(next);
  }, [location.key, location.pathname, location.search, location.state, navType]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [location.pathname]);

  const path = location.pathname;
  const isRootTab = ROOT_TAB_PATHS.has(path);
  const isPracticeImmersive = path.startsWith('/practice/') || path.endsWith('/live');

  const getShortLabel = (p: string, s = ''): string => {
    if (p === '/') return t('曲谱库', 'Library');
    if (p === '/training') {
      if (s.includes('drill=')) return t('专项练习', 'Drills');
      if (s.includes('lesson=')) return t('当前关卡', 'Lesson');
      return t('学琴', 'Learn');
    }
    if (p === '/curriculum' || p.startsWith('/curriculum/')) return t('系统教程', 'Curriculum');
    if (p === '/tools') return t('工具箱', 'Tools');
    if (p === '/auth') return t('我的', 'Account');
    if (p === '/courses') return t('选课中心', 'Courses');
    if (p === '/rewards') return t('积分收益', 'Rewards');
    if (p === '/download') return t('下载页', 'Download');
    if (p === '/studio' || p.startsWith('/lesson/')) return t('AI 讲题', 'AI Studio');
    if (p.startsWith('/practice/')) return t('动态跟弹', 'Play Along');
    if (p.endsWith('/live')) return t('现场解析', 'Live Guide');
    if (p.startsWith('/score/')) return t('曲谱详情', 'Chart');
    if (TOOL_TITLES[p]) return t(TOOL_TITLES[p].zh, TOOL_TITLES[p].en);
    return t('返回', 'Back');
  };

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
      return { title: t('AI 名师白板讲题', 'AI Step Tutor'), backLabel: t('首页', 'Home'), backTo: '/' };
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
  const prevEntry = historyStack.length >= 2 ? historyStack[historyStack.length - 2] : null;
  const isDifferentPrev = Boolean(
    prevEntry && (prevEntry.pathname !== path || prevEntry.search !== location.search)
  );
  const canHistoryBack =
    isDifferentPrev &&
    ((typeof window !== 'undefined' && (window.history.state?.idx ?? 0) > 0) || historyStack.length >= 2);

  // Show Back button whenever there is a real previous in-app entry (even if current page is /training, /tools, or /auth reached via an in-page link!)
  // or when on any non-root sub-page opened directly via URL.
  const showBackButton = canHistoryBack || (!isRootTab && Boolean(navMeta.backTo));
  const resolvedBackLabel =
    canHistoryBack && prevEntry ? getShortLabel(prevEntry.pathname, prevEntry.search) : navMeta.backLabel;

  const handleBackClick = () => {
    if (canHistoryBack) {
      navigate(-1);
    } else if (navMeta.backTo) {
      navigate(navMeta.backTo);
    } else {
      navigate('/');
    }
  };

  const isAuthenticated = Boolean(user.loggedIn && user.userId);
  const showBottomTabs = isAuthenticated;
  const showBarGlass = showBackButton || scrolled || path === '/auth';
  const showCenterTitle = showBackButton || scrolled;

  // Keep standard browsing pages crisp & well-proportioned (max-w-3xl);
  // expand wide horizontal music-stand pages (TAB / Fretboard / CAGED / Chords) to max-w-5xl on tablets
  const isWideMusicStandRoute =
    path.startsWith('/practice/') ||
    path.startsWith('/score/') ||
    path === '/tools/fretboard' ||
    path === '/tools/caged' ||
    path === '/tools/chords' ||
    path === '/studio' ||
    path.startsWith('/lesson/');

  const containerMaxCls = isWideMusicStandRoute ? 'max-w-5xl' : 'max-w-3xl';

  return (
    <div
      className={`min-h-[100dvh] flex flex-col pt-[calc(var(--nav-h)+env(safe-area-inset-top,0px))] ${
        showBottomTabs
          ? 'pb-[calc(var(--tab-h)+28px+env(safe-area-inset-bottom,0px))]'
          : 'pb-[calc(24px+env(safe-area-inset-bottom,0px))]'
      }`}
    >
      {/* Crisp Adaptive Translucent iOS Navigation Bar */}
      <header
        className={`fixed top-0 left-0 right-0 z-30 safe-top transition-colors duration-200 ${
          showBarGlass ? 'ios-nav-glass' : 'bg-transparent border-b border-transparent'
        }`}
      >
        <div
          className={`${containerMaxCls} mx-auto h-[var(--nav-h)] grid grid-cols-[1fr_auto_1fr] gap-2 items-center px-[max(14px,env(safe-area-inset-left,0px))]`}
        >
          {/* Left: History-Aware Back Chevron on sub-pages or drill-downs, brand mark on clean root tab */}
          <div className="flex items-center justify-start min-w-0">
            {showBackButton ? (
              <button
                type="button"
                onClick={handleBackClick}
                className="inline-flex items-center -ml-1.5 py-1 pr-2 text-[var(--accent)] text-[15.5px] font-medium active:opacity-55 transition-opacity whitespace-nowrap"
              >
                <ChevronLeft className="w-5 h-5 stroke-[2.2] -mr-0.5 shrink-0" />
                <span className="truncate">{resolvedBackLabel}</span>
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

          {/* Right: Web-Only Download App pill + '+' + Theme toggle */}
          <div className="flex items-center justify-end gap-1.5 sm:gap-2">
            {!isNativeApp && path !== '/download' && (
              <Link
                to="/download"
                className="h-8 px-3 rounded-full bg-[var(--bg-card)]/85 border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent)]/40 hover:text-[var(--accent)] text-[12px] font-semibold inline-flex items-center gap-1.5 shadow-xs active:scale-95 transition whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                <span>{t('下载 App', 'App')}</span>
              </Link>
            )}
            {path === '/' && (
              <button
                type="button"
                onClick={() => setUploadOpen(true)}
                aria-label={t('导入或拍谱', 'Import or scan chart')}
                className="w-8 h-8 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] inline-flex items-center justify-center hover:brightness-95 active:scale-95 transition shrink-0"
              >
                <Plus className="w-[17px] h-[17px] stroke-[2.3]" />
              </button>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={t('切换浅色与深色模式', 'Toggle appearance')}
              className="w-8 h-8 rounded-full bg-[var(--bg-soft)] text-[var(--text-secondary)] inline-flex items-center justify-center hover:text-[var(--text-primary)] active:scale-95 transition shrink-0"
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

      {/* Main Content Container */}
      <main
        className={`flex-1 w-full ${containerMaxCls} mx-auto pt-2 pb-6 px-[max(16px,env(safe-area-inset-left,0px))]`}
      >
        <GuestTrialBanner />
        {children}
      </main>

      {/* Subtle Grouped Footer (with Web-Only Download App quick link) */}
      {!isPracticeImmersive && (
        <footer className={`${containerMaxCls} w-full mx-auto px-4 pt-2 pb-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-[12px] text-[var(--text-muted)]`}>
          <button
            type="button"
            onClick={() => setStoreModalOpen(true)}
            className="inline-flex items-center gap-1 hover:text-[var(--accent)] transition-colors"
          >
            <MapPin className="w-3 h-3 text-[var(--accent)]" />
            <span>{t('指板光 FretGlow · 佳茵乐器教研出品', 'FretGlow · Crafted by Jiayin Music')}</span>
          </button>
          {!isNativeApp && path !== '/download' && (
            <Link
              to="/download"
              className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:underline"
            >
              <Download className="w-3 h-3" />
              <span>{t('下载手机 / 平板 App', 'Download App')}</span>
            </Link>
          )}
        </footer>
      )}

      {/* Apple Music iOS 26 Floating Liquid-Glass Pill TabBar */}
      {showBottomTabs && (
        <nav
          aria-label="主导航"
          className="fixed bottom-0 left-0 right-0 z-40 pointer-events-none px-3 pb-[max(10px,env(safe-area-inset-bottom,0px))] pl-[max(12px,env(safe-area-inset-left,0px))] pr-[max(12px,env(safe-area-inset-right,0px))]"
        >
          <div className="pointer-events-auto max-w-[440px] mx-auto h-[var(--tab-h)] p-1.5 rounded-[28px] am-floating-dock grid grid-cols-5 items-center gap-0.5">
            <NavLink
              to="/"
              end
              state={{ tabSwitch: true }}
              onClick={() => coachOpen && closeCoach()}
              className={({ isActive }) =>
                `landscape-tab-item relative flex flex-col items-center justify-center gap-[2px] h-full rounded-[22px] transition-all duration-200 active:scale-95 ${
                  isActive && !coachOpen
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`
              }
            >
              <Music2 className="w-[20px] h-[20px] stroke-[2] shrink-0" />
              <span className="text-[10px] font-semibold leading-none">{t('曲谱', 'Library')}</span>
            </NavLink>

            <NavLink
              to="/training"
              state={{ tabSwitch: true }}
              onClick={() => coachOpen && closeCoach()}
              className={({ isActive }) =>
                `landscape-tab-item relative flex flex-col items-center justify-center gap-[2px] h-full rounded-[22px] transition-all duration-200 active:scale-95 ${
                  isActive && !coachOpen
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`
              }
            >
              <Flame className="w-[20px] h-[20px] stroke-[2] shrink-0" />
              <span className="text-[10px] font-semibold leading-none">{t('练习', 'Practice')}</span>
            </NavLink>

            <NavLink
              to="/tools"
              state={{ tabSwitch: true }}
              onClick={() => coachOpen && closeCoach()}
              className={({ isActive }) =>
                `landscape-tab-item relative flex flex-col items-center justify-center gap-[2px] h-full rounded-[22px] transition-all duration-200 active:scale-95 ${
                  isActive && !coachOpen
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`
              }
            >
              <SlidersHorizontal className="w-[20px] h-[20px] stroke-[2] shrink-0" />
              <span className="text-[10px] font-semibold leading-none">{t('工具', 'Tools')}</span>
            </NavLink>

            <button
              type="button"
              onClick={() => (coachOpen ? closeCoach() : openCoach({ page: location.pathname }))}
              className={`landscape-tab-item relative flex flex-col items-center justify-center gap-[2px] h-full rounded-[22px] transition-all duration-200 active:scale-95 ${
                coachOpen
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Headphones className="w-[20px] h-[20px] stroke-[2] shrink-0" />
              <span className="text-[10px] font-semibold leading-none">{t('AI 陪练', 'AI Coach')}</span>
            </button>

            <NavLink
              to="/auth"
              state={{ tabSwitch: true }}
              onClick={() => coachOpen && closeCoach()}
              className={({ isActive }) =>
                `landscape-tab-item relative flex flex-col items-center justify-center gap-[2px] h-full rounded-[22px] transition-all duration-200 active:scale-95 ${
                  isActive && !coachOpen
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`
              }
            >
              <UserCircle2 className="w-[20px] h-[20px] stroke-[2] shrink-0" />
              <span className="text-[10px] font-semibold leading-none">{t('我的', 'Account')}</span>
            </NavLink>
          </div>
        </nav>
      )}
    </div>
  );
};
