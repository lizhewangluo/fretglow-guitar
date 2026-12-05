import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronDown, ChevronUp, Sparkles, Award, X } from 'lucide-react';
import { useApp } from '../services/appState';
import { ALL_DRILLS, DRILL_CATEGORIES, type DrillItem } from '../data/drills';
import { DrillWorkspace } from '../components/DrillWorkspaces';

export const TrainingPage: React.FC = () => {
  const { lang, t, stats, setPosterOpen } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeDrill, setActiveDrill] = useState<DrillItem | null>(null);
  const [openCat, setOpenCat] = useState<string>('all');

  useEffect(() => {
    const drillId = searchParams.get('drill');
    if (drillId) {
      const hit = ALL_DRILLS.find((d) => d.id === drillId);
      if (hit) setActiveDrill(hit);
    }
  }, [searchParams]);

  const selectDrill = (drill: DrillItem) => {
    setActiveDrill(drill);
    setSearchParams({ drill: drill.id }, { replace: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const closeDrill = () => {
    setActiveDrill(null);
    setSearchParams({}, { replace: true });
  };

  const totalMins = Object.values(stats.minutesByCategory).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-5">
      {/* Weekly 4-Ring Practice Dashboard (Matches Guitar123 4-Ring Chart) */}
      <section className="surface-card rounded-3xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
              {t('系统训练营 · 21 项分级专项', 'TRAINING CENTER · 21 DRILLS')}
            </div>
            <h1 className="text-xl font-extrabold text-[var(--text-primary)] mt-0.5">
              {t(`本周练习 ${stats.sessionsThisWeek} 次`, `${stats.sessionsThisWeek} sessions this week`)}
              <span className="ml-2 text-sm font-semibold text-[var(--text-muted)]">
                ({totalMins.toFixed(0)} min)
              </span>
            </h1>
          </div>
          <button
            onClick={() => setPosterOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-bold border border-amber-500/25"
          >
            <Award className="w-4 h-4" />
            {t('生成打卡战报', 'Practice Poster')}
          </button>
        </div>

        {/* 4 Category Progress Rings */}
        <div className="mt-4 grid grid-cols-4 gap-2 sm:gap-4">
          {DRILL_CATEGORIES.map((cat) => {
            const mins = stats.minutesByCategory[cat.id];
            const pct = Math.min(100, Math.round((mins / 20) * 100));
            const r = 22;
            const circ = 2 * Math.PI * r;
            const dash = circ * (1 - pct / 100);
            return (
              <button
                key={cat.id}
                onClick={() => setOpenCat((prev) => (prev === cat.id ? 'all' : cat.id))}
                className={`flex flex-col items-center p-2.5 rounded-2xl transition-all border ${
                  openCat === cat.id
                    ? 'bg-[var(--bg-soft)] border-[var(--accent)]/50'
                    : 'bg-[var(--bg-soft)]/60 border-transparent hover:border-[var(--border-subtle)]'
                }`}
              >
                <div className="relative w-14 h-14 flex items-center justify-center">
                  <svg className="w-14 h-14 -rotate-90" viewBox="0 0 56 56">
                    <circle
                      cx="28"
                      cy="28"
                      r={r}
                      fill="none"
                      strokeWidth="5"
                      className="stroke-slate-200 dark:stroke-slate-700"
                    />
                    <circle
                      cx="28"
                      cy="28"
                      r={r}
                      fill="none"
                      stroke={cat.color}
                      strokeWidth="5"
                      strokeLinecap="round"
                      strokeDasharray={circ}
                      strokeDashoffset={dash}
                    />
                  </svg>
                  <span className="absolute text-[11px] font-extrabold text-[var(--text-primary)] tabular-nums">
                    {Math.round(mins)}m
                  </span>
                </div>
                <span className="mt-1 text-xs font-bold text-[var(--text-primary)]">
                  {lang === 'zh' ? cat.nameZh : cat.nameEn}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Interactive Drill Workspace (Rendered Inline at Top When Selected) */}
      {activeDrill && (
        <section className="surface-card rounded-3xl p-4 sm:p-6 border-2 border-[var(--accent)]/40 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                  {'★'.repeat(activeDrill.stars)}
                  {'☆'.repeat(3 - activeDrill.stars)}
                </span>
                <span className="text-xs font-semibold text-[var(--text-muted)]">
                  {lang === 'zh'
                    ? DRILL_CATEGORIES.find((c) => c.id === activeDrill.category)?.nameZh
                    : DRILL_CATEGORIES.find((c) => c.id === activeDrill.category)?.nameEn}
                </span>
              </div>
              <h2 className="mt-1 text-lg sm:text-xl font-extrabold text-[var(--text-primary)]">
                {lang === 'zh' ? activeDrill.nameZh : activeDrill.nameEn}
              </h2>
            </div>
            <button
              onClick={closeDrill}
              className="p-2 rounded-full bg-[var(--bg-soft)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              aria-label="关闭训练"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Collapsible AI Practice Tip */}
          <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
            <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
            <div>
              <strong>{t('AI 练习提示', 'AI Tip')}：</strong>
              {lang === 'zh' ? activeDrill.aiTipZh : activeDrill.aiTipEn}
            </div>
          </div>

          <DrillWorkspace drill={activeDrill} />
        </section>
      )}

      {/* 4 Category Drill Lists (All 21 Drills) */}
      <div className="space-y-4">
        {DRILL_CATEGORIES.filter((c) => openCat === 'all' || openCat === c.id).map((cat) => {
          const items = ALL_DRILLS.filter((d) => d.category === cat.id);
          return (
            <section key={cat.id} className="surface-card rounded-3xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: cat.color }}
                  />
                  <h2 className="text-base font-extrabold text-[var(--text-primary)]">
                    {lang === 'zh' ? cat.nameZh : cat.nameEn}
                  </h2>
                  <span className="text-xs font-bold text-[var(--text-muted)]">
                    {items.length} {t('项', 'drills')}
                  </span>
                </div>
                {openCat !== 'all' && (
                  <button
                    onClick={() => setOpenCat('all')}
                    className="text-xs font-bold text-[var(--accent)] inline-flex items-center gap-0.5"
                  >
                    {t('显示全部', 'Show all')}
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {items.map((drill) => {
                  const isActive = activeDrill?.id === drill.id;
                  return (
                    <button
                      key={drill.id}
                      onClick={() => selectDrill(drill)}
                      className={`text-left p-3.5 rounded-2xl border transition-all flex flex-col justify-between gap-2 ${
                        isActive
                          ? 'bg-[var(--accent-soft)] border-[var(--accent)]'
                          : 'bg-[var(--bg-soft)] border-transparent hover:border-[var(--accent)]/40'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-extrabold text-sm text-[var(--text-primary)]">
                            {lang === 'zh' ? drill.nameZh : drill.nameEn}
                          </span>
                          <span className="text-[11px] font-bold text-amber-500 shrink-0">
                            {'★'.repeat(drill.stars)}
                            {'☆'.repeat(3 - drill.stars)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                          {lang === 'zh' ? drill.descZh : drill.descEn}
                        </p>
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-bold text-[var(--accent)]">
                        <span>{isActive ? t('训练进行中', 'Active') : t('点击开始', 'Start Drill')}</span>
                        <ChevronUp className={`w-3.5 h-3.5 transition-transform ${isActive ? '' : 'rotate-90'}`} />
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
