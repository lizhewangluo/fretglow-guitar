import React, { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Music2,
  Flame,
  SlidersHorizontal,
  Sparkles,
  UserCircle2,
  ChevronLeft,
  Plus,
  Sun,
  Moon,
  MapPin,
} from 'lucide-react';
import { useApp } from '../services/appState';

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

  // Resolve native iOS navigation bar title & back destination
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
      return { title: t('下载指板光 App', 'Download App'), backLabel: t('登录', 'Sign In'), backTo: '/' };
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

  return (
    <div
      className="min-h-[100dvh] flex flex-col"
      style={{
        paddingTop: 'calc(44px + env(safe-area-inset-top, 0px))',
        paddingBottom: showBottomTabs ? 'calc(66px + env(safe-area-inset-bottom, 0px))' : 'calc(20px + env(safe-area-inset-bottom, 0px))',
      }}
    >
      {/* Authentic iOS 44pt Translucent Navigation Bar */}
      <header
        className={`fixed top-0 left-0 right-0 z-30 safe-top transition-colors duration-200 ${
          showBarGlass ? 'ios-nav-glass' : 'bg-transparent border-b border-transparent'
        }`}
      >
        <div
          className="max-w-3xl mx-auto h-[44px] grid grid-cols-[1fr_auto_1fr] gap-2 items-center"
          style={{
            paddingLeft: 'max(14px, env(safe-area-inset-left, 0px))',
            paddingRight: 'max(14px, env(safe-area-inset-right, 0px))',
          }}
        >
          {/* Left: iOS Back Chevron on sub-pages, or subtle brand label on root */}
          <div className="flex items-center justify-start min-w-0">
            {!isRootTab && navMeta.backTo ? (
              <button
                type="button"
                onClick={() => navigate(navMeta.backTo!)}
                className="inline-flex items-center -ml-1.5 py-1 pr-2 text-[var(--accent)] text-[16px] font-normal active:opacity-50 transition-opacity whitespace-nowrap"
              >
                <ChevronLeft className="w-6 h-6 stroke-[2.2] -mr-0.5 shrink-0" />
                <span className="truncate">{navMeta.backLabel}</span>
              </button>
            ) : (
              <span className="text-[12px] font-semibold tracking-tight text-[var(--accent)] opacity-90 whitespace-nowrap">
                {t('指板光', 'FretGlow')}
              </span>
            )}
          </div>

          {/* Center: Native 17px Semibold Navigation Title (fades in smoothly on scroll for root tabs) */}
          <div className="flex items-center justify-center min-w-0">
            <span
              className={`text-[17px] font-semibold tracking-tight text-[var(--text-primary)] truncate transition-opacity duration-200 ${
                showCenterTitle ? 'opacity-100' : 'opacity-0'
              }`}
            >
              {navMeta.title}
            </span>
          </div>

          {/* Right: Max 2 clean iOS tinted toolbar buttons */}
          <div className="flex items-center justify-end gap-2">
            {path === '/' && (
              <button
                type="button"
                onClick={() => setUploadOpen(true)}
                aria-label={t('导入或拍谱', 'Import or scan chart')}
                className="w-8 h-8 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] inline-flex items-center justify-center active:opacity-60 transition-opacity"
              >
                <Plus className="w-[18px] h-[18px] stroke-[2.4]" />
              </button>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={t('切换浅色与深色模式', 'Toggle appearance')}
              className="w-8 h-8 rounded-full bg-[var(--bg-soft)] text-[var(--text-secondary)] inline-flex items-center justify-center active:opacity-60 transition-opacity"
            >
              {theme === 'light' ? (
                <Moon className="w-[16px] h-[16px]" />
              ) : (
                <Sun className="w-[16px] h-[16px] text-[#FF9F0A]" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main
        className="flex-1 w-full max-w-3xl mx-auto pt-2 pb-6"
        style={{
          paddingLeft: 'max(16px, env(safe-area-inset-left, 0px))',
          paddingRight: 'max(16px, env(safe-area-inset-right, 0px))',
        }}
      >
        {children}
      </main>

      {/* Subtle Native iOS Grouped Footer */}
      {!isPracticeImmersive && (
        <footer className="max-w-3xl w-full mx-auto px-4 pt-2 pb-6 text-center text-[12px] text-[var(--text-muted)]">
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

      {/* Authentic Full-Width iOS Translucent Bottom UITabBar (5 Native Tabs — hidden when unauthenticated on public pages) */}
      {showBottomTabs && (
      <nav
        aria-label="主导航"
        className="fixed bottom-0 left-0 right-0 z-40 ios-tab-glass"
        style={{
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
          paddingLeft: 'env(safe-area-inset-left, 0px)',
          paddingRight: 'env(safe-area-inset-right, 0px)',
        }}
      >
        <div className="max-w-xl mx-auto h-[50px] grid grid-cols-5 items-center">
          <NavLink
            to="/"
            end
            onClick={() => coachOpen && closeCoach()}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-[2px] h-full transition-colors ${
                isActive && !coachOpen ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
              }`
            }
          >
            <Music2 className="w-[22px] h-[22px] stroke-[1.9]" />
            <span className="text-[10px] font-medium leading-none">{t('曲谱', 'Library')}</span>
          </NavLink>

          <NavLink
            to="/training"
            onClick={() => coachOpen && closeCoach()}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-[2px] h-full transition-colors ${
                isActive && !coachOpen ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
              }`
            }
          >
            <Flame className="w-[22px] h-[22px] stroke-[1.9]" />
            <span className="text-[10px] font-medium leading-none">{t('练习', 'Practice')}</span>
          </NavLink>

          <NavLink
            to="/tools"
            onClick={() => coachOpen && closeCoach()}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-[2px] h-full transition-colors ${
                isActive && !coachOpen ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
              }`
            }
          >
            <SlidersHorizontal className="w-[22px] h-[22px] stroke-[1.9]" />
            <span className="text-[10px] font-medium leading-none">{t('工具', 'Tools')}</span>
          </NavLink>

          <button
            type="button"
            onClick={() => (coachOpen ? closeCoach() : openCoach({ page: location.pathname }))}
            className={`flex flex-col items-center justify-center gap-[2px] h-full transition-colors ${
              coachOpen ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
            }`}
          >
            <Sparkles className="w-[22px] h-[22px] stroke-[1.9]" />
            <span className="text-[10px] font-medium leading-none">{t('AI 陪练', 'AI Coach')}</span>
          </button>

          <NavLink
            to="/auth"
            onClick={() => coachOpen && closeCoach()}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-[2px] h-full transition-colors ${
                isActive && !coachOpen ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
              }`
            }
          >
            <UserCircle2 className="w-[22px] h-[22px] stroke-[1.9]" />
            <span className="text-[10px] font-medium leading-none">{t('我的', 'Account')}</span>
          </NavLink>
        </div>
      </nav>
      )}
    </div>
  );
};
