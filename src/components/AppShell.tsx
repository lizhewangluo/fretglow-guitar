import React from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import {
  Music2,
  Dumbbell,
  Wrench,
  Sun,
  Moon,
  Sparkles,
  User,
  X,
  Guitar,
  MapPin,
  Award,
} from 'lucide-react';
import { useApp } from '../services/appState';
import type { GuitarVoice } from '../audio/guitarSynth';

const VOICES: { id: GuitarVoice; zh: string; en: string }[] = [
  { id: 'acoustic', zh: '民谣', en: 'Acoustic' },
  { id: 'classical', zh: '古典', en: 'Classical' },
  { id: 'electric', zh: '电吉', en: 'Electric' },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    theme,
    toggleTheme,
    lang,
    toggleLang,
    t,
    voice,
    setVoice,
    user,
    guestBannerDismissed,
    dismissGuestBanner,
    openCoach,
    setPosterOpen,
    setStoreModalOpen,
  } = useApp();

  const location = useLocation();
  const isPracticeImmersive = location.pathname.startsWith('/practice/') || location.pathname.endsWith('/live');

  return (
    <div className="min-h-screen flex flex-col pb-24">
      {/* Dismissible Guest Top Banner (Exact Guitar123 Conversion Pattern) */}
      {!user.loggedIn && !guestBannerDismissed && !isPracticeImmersive && (
        <div className="bg-gradient-to-r from-[#FF2D55] via-[#FF4D6D] to-[#FF7A59] text-white text-xs sm:text-sm px-3 py-2">
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-2">
            <span className="truncate font-medium">
              {t(
                '登录后解锁拍谱识和弦、云端练琴记录与佳茵学员专属作业',
                'Log in to unlock AI photo chart scan, cloud history & synced student homework'
              )}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                to="/auth"
                className="px-2.5 py-1 rounded-full bg-white text-[#FF2D55] font-bold text-xs shadow-sm hover:opacity-95"
              >
                {t('去登录', 'Sign up')}
              </Link>
              <button
                onClick={dismissGuestBanner}
                aria-label="关闭提示"
                className="p-0.5 rounded-full hover:bg-white/20"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Global Top Bar */}
      <header className="sticky top-0 z-30 glass-bar border-x-0 border-t-0">
        <div className="max-w-5xl mx-auto px-3 sm:px-5 h-14 flex items-center justify-between gap-2">
          {/* Brand Logo */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#FF2D55] to-[#FF8A5B] flex items-center justify-center shadow-sm">
              <Guitar className="w-4.5 h-4.5 text-white" />
            </div>
            <div className="leading-tight">
              <div className="font-extrabold text-sm sm:text-base tracking-tight text-[var(--text-primary)] flex items-center gap-1.5">
                {t('指板光', 'FretGlow')}
                <span className="hidden sm:inline text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-[var(--accent-soft)] text-[var(--accent)]">
                  V4.5
                </span>
              </div>
              <div className="text-[10px] text-[var(--text-muted)] hidden sm:block">
                {t('智能吉他视觉练习助手', 'Visual Smart Guitar Coach')}
              </div>
            </div>
          </Link>

          {/* 3-Guitar Voice Switcher (Acoustic / Classical / Electric) */}
          <div className="hidden md:flex items-center p-0.5 rounded-full bg-[var(--bg-soft)] border border-[var(--border-subtle)] text-xs">
            {VOICES.map((v) => (
              <button
                key={v.id}
                onClick={() => setVoice(v.id)}
                className={`px-2.5 py-1 rounded-full font-semibold transition-all ${
                  voice === v.id
                    ? 'bg-[var(--bg-card)] text-[var(--accent)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {lang === 'zh' ? v.zh : v.en}
              </button>
            ))}
          </div>

          {/* Right Utility Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Compact Voice Cycle on Mobile */}
            <button
              onClick={() => {
                const idx = VOICES.findIndex((v) => v.id === voice);
                setVoice(VOICES[(idx + 1) % VOICES.length].id);
              }}
              className="md:hidden shrink-0 whitespace-nowrap px-2 py-1 rounded-full bg-[var(--bg-soft)] text-[11px] font-semibold text-[var(--text-secondary)] border border-[var(--border-subtle)]"
              title={t('切换民谣/古典/电吉他音色', 'Switch guitar timbre')}
            >
              🎸{lang === 'zh' ? VOICES.find((v) => v.id === voice)?.zh : (voice === 'acoustic' ? 'Folk' : voice === 'classical' ? 'Nylon' : 'Elec')}
            </button>

            <button
              onClick={() => setPosterOpen(true)}
              className="shrink-0 p-1.5 sm:p-2 rounded-full hover:bg-[var(--bg-soft)] text-[var(--text-secondary)] transition-colors"
              title={t('生成今日练琴打卡战报', 'Create Daily Practice Card')}
            >
              <Award className="w-4 h-4 text-amber-500" />
            </button>

            <button
              onClick={toggleLang}
              className="shrink-0 px-2 py-1 rounded-full text-xs font-bold bg-[var(--bg-soft)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]"
              title="切换中英文 / Toggle Language"
            >
              {lang === 'zh' ? 'EN' : '中'}
            </button>

            <button
              onClick={toggleTheme}
              className="shrink-0 p-1.5 sm:p-2 rounded-full hover:bg-[var(--bg-soft)] text-[var(--text-secondary)] transition-colors"
              title={t('切换浅色 / V4.5 极光深色模式', 'Toggle Light / V4.5 Aurora Dark')}
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4 text-amber-400" />}
            </button>

            <Link
              to="/auth"
              className="shrink-0 whitespace-nowrap flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-bold bg-[var(--text-primary)] text-[var(--bg-card)] hover:opacity-90 transition-opacity"
            >
              <User className="w-3.5 h-3.5 shrink-0" />
              <span className="max-w-[68px] truncate">
                {user.loggedIn ? user.displayName : t('登录', 'Sign in')}
              </span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-3 sm:px-5 pt-4 pb-8">
        {children}
      </main>

      {/* Subtle Brand & Local-Care Footer (National Brand First, Gentle Jiayin Signature) */}
      {!isPracticeImmersive && (
        <footer className="max-w-5xl w-full mx-auto px-4 pt-4 pb-10 text-center text-xs text-[var(--text-muted)] space-y-2">
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            <span>© 2026 指板光 FretGlow</span>
            <span>·</span>
            <button
              onClick={() => setStoreModalOpen(true)}
              className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--accent)] font-medium transition-colors"
            >
              <MapPin className="w-3 h-3 text-[var(--accent)]" />
              {t('佳茵乐器教研出品 · 河北临城免费验琴/试听', 'Crafted by Jiayin Music · Local Care')}
            </button>
          </div>
        </footer>
      )}

      {/* Floating Bottom 3-Tab Pill Navigation + AI Coach FAB */}
      <div className="fixed bottom-4 left-0 right-0 z-40 px-4 pointer-events-none">
        <div className="max-w-md mx-auto flex items-center justify-between gap-2.5">
          <nav
            aria-label="主导航"
            className="pointer-events-auto flex-1 glass-bar rounded-full p-1.5 shadow-lg flex items-center justify-around"
          >
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs sm:text-sm font-bold transition-all ${
                  isActive
                    ? 'bg-[var(--accent)] text-white shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`
              }
            >
              <Music2 className="w-4 h-4" />
              <span>{t('曲谱库', 'Library')}</span>
            </NavLink>

            <NavLink
              to="/training"
              className={({ isActive }) =>
                `flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs sm:text-sm font-bold transition-all ${
                  isActive
                    ? 'bg-[var(--accent)] text-white shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`
              }
            >
              <Dumbbell className="w-4 h-4" />
              <span>{t('练习', 'Training')}</span>
            </NavLink>

            <NavLink
              to="/tools"
              className={({ isActive }) =>
                `flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs sm:text-sm font-bold transition-all ${
                  isActive
                    ? 'bg-[var(--accent)] text-white shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`
              }
            >
              <Wrench className="w-4 h-4" />
              <span>{t('工具', 'Tools')}</span>
            </NavLink>
          </nav>

          {/* Persistent Floating AI Guitar Coach Button */}
          <button
            onClick={() => openCoach({ page: location.pathname })}
            aria-label={t('打开 AI 陪练', 'Open AI Coach')}
            className="pointer-events-auto shrink-0 h-12 px-3.5 rounded-full bg-gradient-to-tr from-slate-900 via-slate-800 to-indigo-900 dark:from-[#FF2D55] dark:to-amber-500 text-white shadow-lg flex items-center gap-1.5 font-bold text-xs hover:scale-105 active:scale-95 transition-transform"
          >
            <Sparkles className="w-4 h-4 text-amber-300 dark:text-white" />
            <span className="hidden xs:inline sm:inline">{t('AI 陪练', 'AI')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
