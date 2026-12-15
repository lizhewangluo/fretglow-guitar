import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Volume2, ChevronDown, ArrowRight, Bookmark } from 'lucide-react';
import { useApp } from '../../services/appState';
import { THEORY_GROUPS, THEORY_LESSONS, type TheoryLesson } from '../../data/theoryLessons';
import { findChordByName } from '../../data/chords';
import { guitarSynth } from '../../audio/guitarSynth';

export const TheoryPage: React.FC = () => {
  const { lang, t, stats, toggleLessonMastered } = useApp();
  const [activeLesson, setActiveLesson] = useState<TheoryLesson | null>(THEORY_LESSONS[0]);
  const [openGroup, setOpenGroup] = useState<string>('symbols');
  const readerRef = useRef<HTMLElement | null>(null);

  // Strictly count only the 15 theory lessons (never mix 42 curriculum lesson IDs)
  const masteredCount = THEORY_LESSONS.filter((l) =>
    stats.masteredLessons.includes(l.id)
  ).length;
  const pct = Math.round((masteredCount / THEORY_LESSONS.length) * 100);
  const quickStart = THEORY_LESSONS.filter((l) => l.quickStartOrder).sort(
    (a, b) => (a.quickStartOrder ?? 9) - (b.quickStartOrder ?? 9)
  );

  const selectLesson = (lesson: TheoryLesson, scrollToReader = false) => {
    setActiveLesson(lesson);
    setOpenGroup(lesson.groupId);
    if (scrollToReader) {
      requestAnimationFrame(() => {
        readerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  };

  return (
    <div className="space-y-4">
      {/* Mastery Progress + 5-Minute Starter Trail */}
      <section className="surface-card rounded-[20px] p-5 space-y-4">
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <h1 className="text-[19px] font-bold tracking-tight text-[var(--text-primary)]">
              {t('互动乐理百科 · 15 课发声记忆', 'Interactive Theory · 15 Playable Lessons')}
            </h1>
            <span className="shrink-0 text-[12px] font-bold font-readout text-[var(--accent)]">
              {masteredCount}/{THEORY_LESSONS.length} · {pct}%
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[var(--bg-soft)] overflow-hidden">
            <div
              className="h-full bg-[var(--accent)] rounded-full transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* 5-Minute Starter Path */}
        <div className="space-y-2">
          <div className="text-[12px] font-semibold text-[var(--text-muted)]">
            {t('5 分钟入门推荐路径', '5-Minute Quickstart Path')}
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {quickStart.map((lesson, idx) => {
              const done = stats.masteredLessons.includes(lesson.id);
              const selected = activeLesson?.id === lesson.id;
              return (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => selectLesson(lesson)}
                  className={`shrink-0 px-3 py-1.5 rounded-full text-[12px] font-semibold border flex items-center gap-1.5 transition ${
                    selected
                      ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                      : done
                        ? 'bg-[var(--color-ok-soft)] border-[var(--color-ok)]/25 text-[var(--color-ok)]'
                        : 'bg-[var(--bg-soft)] border-transparent text-[var(--text-primary)]'
                  }`}
                >
                  <span className="opacity-70 font-readout">{idx + 1}.</span>
                  <span>
                    {lang === 'zh' ? lesson.titleZh.split('：')[0] : lesson.titleEn.split(':')[0]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Interactive Lesson Reader */}
      {activeLesson && (
        <section
          ref={readerRef}
          className="surface-card rounded-[20px] p-5 sm:p-6 space-y-4 scroll-mt-16 border border-[var(--accent)]/30"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <span className="text-[11px] font-semibold font-readout px-2 py-0.5 rounded-full bg-[var(--bg-soft)] text-[var(--text-secondary)]">
                {activeLesson.epRef}
              </span>
              <h2 className="mt-1.5 text-[18px] sm:text-[19px] font-bold tracking-tight text-[var(--text-primary)]">
                {lang === 'zh' ? activeLesson.titleZh : activeLesson.titleEn}
              </h2>
              <p className="text-[13px] text-[var(--text-secondary)] mt-1 leading-relaxed">
                {lang === 'zh' ? activeLesson.summaryZh : activeLesson.summaryEn}
              </p>
            </div>
            <button
              type="button"
              onClick={() => toggleLessonMastered(activeLesson.id)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 h-9 rounded-full text-[12px] font-semibold border transition ${
                stats.masteredLessons.includes(activeLesson.id)
                  ? 'bg-[var(--color-ok)] text-white border-transparent'
                  : 'bg-[var(--bg-soft)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:border-[var(--accent)]'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {stats.masteredLessons.includes(activeLesson.id)
                ? t('已掌握', 'Mastered')
                : t('标记已掌握', 'Mark Mastered')}
            </button>
          </div>

          {/* Memory Hack Box */}
          <div className="p-3.5 rounded-[12px] bg-[var(--color-warn-soft)] border border-[var(--color-warn)]/20 text-[13px] font-medium text-[var(--text-primary)] flex items-start gap-2">
            <Bookmark className="w-4 h-4 text-[var(--color-warn)] shrink-0 mt-0.5" />
            <span>
              <strong className="text-[var(--color-warn)]">{t('秒记口诀', 'Memory Hack')}：</strong>
              {lang === 'zh' ? activeLesson.hackZh : activeLesson.hackEn}
            </span>
          </div>

          {/* Bullet Points */}
          <ul className="space-y-1.5 text-[13px] text-[var(--text-secondary)] leading-relaxed">
            {(lang === 'zh' ? activeLesson.pointsZh : activeLesson.pointsEn).map((pt, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="text-[var(--accent)] font-bold">•</span>
                <span>{pt}</span>
              </li>
            ))}
          </ul>

          {/* Playable Real-Audio Chord Demos */}
          <div className="space-y-2 pt-1">
            <div className="text-[12px] font-semibold text-[var(--text-muted)]">
              {t('听觉对比示范（点击即刻发声）', 'Hear It Live (Tap to Strum)')}
            </div>
            <div className="flex flex-wrap gap-2">
              {activeLesson.demoChords.map((dc) => (
                <button
                  key={dc.label}
                  type="button"
                  onClick={() =>
                    guitarSynth.strumChord(findChordByName(dc.chord).frets, { volume: 0.58 })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-full bg-[var(--bg-soft)] hover:bg-[var(--accent)] hover:text-white text-[12.5px] font-semibold transition active:scale-95"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  {dc.label}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2.5 border-t border-[var(--border-subtle)] flex justify-end">
            <Link
              to={activeLesson.relatedToolPath}
              className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--accent)] hover:underline"
            >
              {lang === 'zh' ? activeLesson.relatedToolLabelZh : activeLesson.relatedToolLabelEn}
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </section>
      )}

      {/* 6 Collapsible Topic Groups */}
      <div className="space-y-2.5">
        {THEORY_GROUPS.map((grp) => {
          const items = THEORY_LESSONS.filter((l) => l.groupId === grp.id);
          const isOpen = openGroup === grp.id;
          return (
            <div key={grp.id} className="surface-card rounded-[16px] overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenGroup(isOpen ? '' : grp.id)}
                className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-[var(--bg-soft)]/50 transition"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: grp.color }} />
                  <span className="font-bold text-[14px] text-[var(--text-primary)]">
                    {lang === 'zh' ? grp.nameZh : grp.nameEn}
                  </span>
                  <span className="text-[12px] font-semibold font-readout text-[var(--text-muted)]">
                    ({items.length})
                  </span>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-[var(--text-muted)] transition-transform ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {isOpen && (
                <div className="px-4 pb-3.5 space-y-1.5">
                  {items.map((lesson) => {
                    const done = stats.masteredLessons.includes(lesson.id);
                    const isSel = activeLesson?.id === lesson.id;
                    return (
                      <button
                        key={lesson.id}
                        type="button"
                        onClick={() => selectLesson(lesson, true)}
                        className={`w-full text-left px-3 py-2.5 rounded-[11px] flex items-center justify-between gap-2 text-[12.5px] font-semibold border transition ${
                          isSel
                            ? 'bg-[var(--accent-soft)] border-[var(--accent)]/40 text-[var(--accent)]'
                            : 'bg-[var(--bg-soft)] border-transparent text-[var(--text-primary)] hover:bg-[var(--ios-fill)]'
                        }`}
                      >
                        <span className="truncate">
                          {lang === 'zh' ? lesson.titleZh : lesson.titleEn}
                        </span>
                        {done && (
                          <CheckCircle2 className="w-4 h-4 text-[var(--color-ok)] shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
