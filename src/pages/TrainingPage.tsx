import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Sparkles, Award, X } from 'lucide-react';
import { useApp } from '../services/appState';
import { ALL_DRILLS, DRILL_CATEGORIES, type DrillItem } from '../data/drills';
import { DrillWorkspace } from '../components/DrillWorkspaces';
import { IosListRow } from '../components/IosPrimitives';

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
      {/* Native iOS Large Title */}
      <div className="flex items-end justify-between gap-2 pt-0.5">
        <h1 className="ios-large-title">{t('系统练习', 'Practice')}</h1>
        <button
          type="button"
          onClick={() => setPosterOpen(true)}
          className="inline-flex items-center gap-1 text-[14px] font-medium text-[var(--accent)] pb-1 active:opacity-50"
        >
          <Award className="w-4 h-4" />
          <span>{t('战报', 'Card')}</span>
        </button>
      </div>

      {/* Apple Fitness-Style 4-Ring Summary Card */}
      <section className="ios-group p-4 space-y-4">
        <div className="flex items-baseline justify-between">
          <div>
            <div className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {t('本周训练活跃度', 'WEEKLY ACTIVITY')}
            </div>
            <div className="text-[22px] font-bold tracking-tight text-[var(--text-primary)] mt-0.5">
              {t(`${stats.sessionsThisWeek} 次练习`, `${stats.sessionsThisWeek} Sessions`)}
              <span className="ml-2 text-[14px] font-medium text-[var(--text-muted)] tabular-nums">
                {totalMins.toFixed(0)} min
              </span>
            </div>
          </div>
          {openCat !== 'all' && (
            <button
              type="button"
              onClick={() => setOpenCat('all')}
              className="text-[13px] font-medium text-[var(--accent)]"
            >
              {t('全部显示', 'Show All')}
            </button>
          )}
        </div>

        <div className="grid grid-cols-4 gap-2">
          {DRILL_CATEGORIES.map((cat) => {
            const mins = stats.minutesByCategory[cat.id];
            const pct = Math.min(100, Math.round((mins / 20) * 100));
            const r = 22;
            const circ = 2 * Math.PI * r;
            const dash = circ * (1 - pct / 100);
            const selected = openCat === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setOpenCat((prev) => (prev === cat.id ? 'all' : cat.id))}
                className={`flex flex-col items-center py-2.5 px-1 rounded-[12px] transition-colors ${
                  selected ? 'bg-[var(--accent-soft)]' : 'bg-[var(--bg-soft)]/70'
                }`}
              >
                <div className="relative w-[52px] h-[52px] flex items-center justify-center">
                  <svg className="w-[52px] h-[52px] -rotate-90" width="52" height="52" viewBox="0 0 56 56">
                    <circle
                      cx="28"
                      cy="28"
                      r={r}
                      fill="none"
                      strokeWidth="5.5"
                      stroke="var(--ios-fill)"
                    />
                    <circle
                      cx="28"
                      cy="28"
                      r={r}
                      fill="none"
                      stroke={cat.color}
                      strokeWidth="5.5"
                      strokeLinecap="round"
                      strokeDasharray={circ}
                      strokeDashoffset={dash}
                    />
                  </svg>
                  <span className="absolute text-[11px] font-semibold text-[var(--text-primary)] tabular-nums">
                    {Math.round(mins)}m
                  </span>
                </div>
                <span className="mt-1.5 text-[12px] font-medium text-[var(--text-primary)] truncate">
                  {lang === 'zh' ? cat.nameZh : cat.nameEn}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Interactive Drill Card */}
      {activeDrill && (
        <section className="ios-group p-4 sm:p-5 space-y-4 ring-1 ring-[var(--accent)]/35">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[12px] font-semibold text-[var(--accent)]">
                {lang === 'zh'
                  ? DRILL_CATEGORIES.find((c) => c.id === activeDrill.category)?.nameZh
                  : DRILL_CATEGORIES.find((c) => c.id === activeDrill.category)?.nameEn}
                {' · '}
                {'★'.repeat(activeDrill.stars)}
              </div>
              <h2 className="text-[19px] font-bold tracking-tight text-[var(--text-primary)] mt-0.5">
                {lang === 'zh' ? activeDrill.nameZh : activeDrill.nameEn}
              </h2>
            </div>
            <button
              type="button"
              onClick={closeDrill}
              aria-label="关闭训练"
              className="w-8 h-8 rounded-full bg-[var(--bg-soft)] text-[var(--text-secondary)] inline-flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-3.5 py-2.5 rounded-[11px] bg-[var(--bg-soft)] text-[13px] text-[var(--text-secondary)] flex items-start gap-2">
            <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-[#FF9500]" />
            <span>{lang === 'zh' ? activeDrill.aiTipZh : activeDrill.aiTipEn}</span>
          </div>

          <DrillWorkspace drill={activeDrill} />
        </section>
      )}

      {/* 4 Native iOS Inset Grouped Drill Lists */}
      {DRILL_CATEGORIES.filter((c) => openCat === 'all' || openCat === c.id).map((cat) => {
        const items = ALL_DRILLS.filter((d) => d.category === cat.id);
        return (
          <div key={cat.id}>
            <div className="ios-section-header flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: cat.color }} />
                {lang === 'zh' ? cat.nameZh : cat.nameEn}
              </span>
              <span>
                {items.length} {t('项', 'drills')}
              </span>
            </div>
            <section className="ios-group overflow-hidden">
              {items.map((drill, idx) => {
                const isActive = activeDrill?.id === drill.id;
                return (
                  <IosListRow
                    key={drill.id}
                    title={lang === 'zh' ? drill.nameZh : drill.nameEn}
                    subtitle={lang === 'zh' ? drill.descZh : drill.descEn}
                    value={
                      isActive ? (
                        <span className="text-[12px] font-semibold text-[var(--accent)]">
                          {t('进行中', 'Active')}
                        </span>
                      ) : (
                        <span className="text-[12px] text-[#FF9500]">
                          {'★'.repeat(drill.stars)}
                        </span>
                      )
                    }
                    onClick={() => selectDrill(drill)}
                    chevron
                    isLast={idx === items.length - 1}
                  />
                );
              })}
            </section>
          </div>
        );
      })}
    </div>
  );
};
