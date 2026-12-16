import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Bookmark, Award, X, ChevronLeft } from 'lucide-react';
import { useApp } from '../services/appState';
import { ALL_DRILLS, DRILL_CATEGORIES, type DrillItem } from '../data/drills';
import { DrillWorkspace } from '../components/DrillWorkspaces';
import { IosListRow, IosSegmentedControl } from '../components/IosPrimitives';
import { CurriculumView } from '../components/CurriculumView';
import { getPreviousNavEntry } from '../utils/navHistory';

type TrainingTab = 'roadmap' | 'drills';

export const TrainingPage: React.FC = () => {
  const navigate = useNavigate();
  const { lang, t, stats, setPosterOpen } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlDrillId = searchParams.get('drill');
  const urlLessonId = searchParams.get('lesson') || undefined;
  const urlTab = searchParams.get('tab');

  const [modeTab, setModeTab] = useState<TrainingTab>(() =>
    urlDrillId || urlTab === 'drills' ? 'drills' : 'roadmap'
  );
  const [activeDrill, setActiveDrill] = useState<DrillItem | null>(() =>
    urlDrillId ? ALL_DRILLS.find((d) => d.id === urlDrillId) || null : null
  );
  const [openCat, setOpenCat] = useState<string>('all');
  const [returnLessonId, setReturnLessonId] = useState<string | null>(null);

  useEffect(() => {
    if (urlDrillId) {
      const hit = ALL_DRILLS.find((d) => d.id === urlDrillId);
      if (hit) {
        setActiveDrill(hit);
        setModeTab('drills');
      }
      return;
    }
    if (urlTab === 'drills') {
      setModeTab('drills');
      setActiveDrill(null);
    } else if (urlLessonId) {
      setModeTab('roadmap');
      setActiveDrill(null);
    } else {
      setActiveDrill(null);
    }
  }, [urlDrillId, urlTab, urlLessonId]);

  const selectDrill = (drill: DrillItem, fromLessonId?: string) => {
    setActiveDrill(drill);
    setModeTab('drills');
    if (fromLessonId) setReturnLessonId(fromLessonId);
    setSearchParams({ drill: drill.id });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const closeDrill = () => {
    setActiveDrill(null);
    const prev = getPreviousNavEntry();
    if (prev && prev.pathname === '/training' && !prev.search.includes('drill=')) {
      navigate(-1);
    } else {
      setSearchParams(modeTab === 'drills' ? { tab: 'drills' } : {}, { replace: true });
    }
  };

  const handleOpenDrillFromLesson = (drillId: string) => {
    const hit = ALL_DRILLS.find((d) => d.id === drillId);
    if (hit) {
      selectDrill(hit, urlLessonId || undefined);
    }
  };

  const handleBackToRoadmap = () => {
    setActiveDrill(null);
    setModeTab('roadmap');
    if (returnLessonId) {
      setSearchParams({ lesson: returnLessonId }, { replace: true });
      setReturnLessonId(null);
    } else {
      setSearchParams({}, { replace: true });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const totalMins = Object.values(stats.minutesByCategory).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-4">
      {/* Studio Title Header */}
      <div className="flex items-end justify-between gap-2 pt-0.5">
        <h1 className="ios-large-title">
          {modeTab === 'roadmap' ? t('从零学琴', 'Learn Guitar') : t('专项自由练', 'Free Drills')}
        </h1>
        <button
          type="button"
          onClick={() => setPosterOpen(true)}
          className="inline-flex items-center gap-1 text-[13.5px] font-medium text-[var(--accent)] pb-1 active:opacity-55"
        >
          <Award className="w-4 h-4" />
          <span>{t('战报', 'Card')}</span>
        </button>
      </div>

      {/* Mode Switcher (Spring Sliding Segmented Control, Zero Emoji) */}
      <IosSegmentedControl<TrainingTab>
        value={modeTab}
        onChange={(next) => {
          setModeTab(next);
          if (next === 'roadmap') {
            setActiveDrill(null);
            setSearchParams({}, { replace: true });
          } else {
            setSearchParams({ tab: 'drills' }, { replace: true });
          }
        }}
        options={[
          { value: 'roadmap', label: t('系统闯关课（42 关）', 'Step-by-Step (42)') },
          { value: 'drills', label: t('专项自由练（21 项）', 'Free Drills (21)') },
        ]}
      />

      {modeTab === 'roadmap' && (
        <CurriculumView
          initialLessonId={urlLessonId}
          onLessonChange={(lessonId) => {
            if (lessonId) {
              setSearchParams({ lesson: lessonId });
            } else {
              const prev = getPreviousNavEntry();
              if (prev && prev.pathname === '/training' && !prev.search.includes('lesson=')) {
                navigate(-1);
              } else {
                setSearchParams({}, { replace: true });
              }
            }
          }}
          onOpenDrill={handleOpenDrillFromLesson}
        />
      )}

      {modeTab === 'drills' && (
        <div className="space-y-4">
          {returnLessonId && (
            <button
              type="button"
              onClick={handleBackToRoadmap}
              className="inline-flex items-center gap-1 px-3.5 h-9 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[13px] font-semibold active:opacity-75"
            >
              <ChevronLeft className="w-4 h-4 -ml-0.5" />
              <span>{t('回到刚才的闯关课', 'Back to Lesson')}</span>
            </button>
          )}

          {/* Active Interactive Drill Card */}
          {activeDrill && (
            <section className="ios-group p-4 sm:p-5 space-y-4 border border-[var(--accent)]/30">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[12px] font-semibold font-readout text-[var(--accent)]">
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
                  aria-label={t('关闭训练', 'Close drill')}
                  className="w-8 h-8 rounded-full bg-[var(--bg-soft)] text-[var(--text-secondary)] inline-flex items-center justify-center hover:text-[var(--text-primary)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="px-3.5 py-2.5 rounded-[11px] bg-[var(--bg-soft)] text-[13px] text-[var(--text-secondary)] flex items-start gap-2">
                <Bookmark className="w-4 h-4 shrink-0 mt-0.5 text-[var(--color-warn)]" />
                <span>{lang === 'zh' ? activeDrill.aiTipZh : activeDrill.aiTipEn}</span>
              </div>

              <DrillWorkspace drill={activeDrill} />
            </section>
          )}

          {/* 4-Ring Activity Summary */}
          <section className="ios-group p-4 space-y-4">
            <div className="flex items-baseline justify-between">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {t('本周专项训练活跃度', 'WEEKLY DRILL ACTIVITY')}
                </div>
                <div className="text-[21px] font-bold tracking-tight text-[var(--text-primary)] mt-0.5 font-readout">
                  {t(`${stats.sessionsThisWeek} 次练习`, `${stats.sessionsThisWeek} Sessions`)}
                  <span className="ml-2 text-[13.5px] font-medium text-[var(--text-muted)]">
                    {totalMins.toFixed(0)} min
                  </span>
                </div>
              </div>
              {openCat !== 'all' && (
                <button
                  type="button"
                  onClick={() => setOpenCat('all')}
                  className="text-[12.5px] font-semibold text-[var(--accent)]"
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
                    aria-pressed={selected}
                    onClick={() => setOpenCat((prev) => (prev === cat.id ? 'all' : cat.id))}
                    className={`flex flex-col items-center py-2.5 px-1 rounded-[12px] transition-colors ${
                      selected ? 'bg-[var(--accent-soft)]' : 'bg-[var(--bg-soft)]/70 hover:bg-[var(--bg-soft)]'
                    }`}
                  >
                    <div className="relative w-[52px] h-[52px] flex items-center justify-center">
                      <svg className="w-[52px] h-[52px] -rotate-90" width="52" height="52" viewBox="0 0 56 56">
                        <circle
                          cx="28"
                          cy="28"
                          r={r}
                          fill="none"
                          strokeWidth="5"
                          stroke="var(--ios-fill)"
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
                      <span className="absolute text-[11px] font-semibold font-readout text-[var(--text-primary)]">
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

          {/* Grouped Drill Lists */}
          <div className="space-y-4">
            {DRILL_CATEGORIES.filter((c) => openCat === 'all' || openCat === c.id).map((cat) => {
              const items = ALL_DRILLS.filter((d) => d.category === cat.id);
              return (
                <div key={cat.id}>
                  <div className="ios-section-header flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: cat.color }} />
                      {lang === 'zh' ? cat.nameZh : cat.nameEn}
                    </span>
                    <span className="font-readout">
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
                              <span className="text-[12px] text-[var(--color-warn)]">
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
        </div>
      )}
    </div>
  );
};
