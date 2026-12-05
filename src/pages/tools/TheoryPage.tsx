import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Volume2, ChevronDown, Sparkles, ArrowRight } from 'lucide-react';
import { useApp } from '../../services/appState';
import { THEORY_GROUPS, THEORY_LESSONS, type TheoryLesson } from '../../data/theoryLessons';
import { findChordByName } from '../../data/chords';
import { guitarSynth } from '../../audio/guitarSynth';

export const TheoryPage: React.FC = () => {
  const navigate = useNavigate();
  const { lang, t, stats, toggleLessonMastered } = useApp();
  const [activeLesson, setActiveLesson] = useState<TheoryLesson | null>(THEORY_LESSONS[0]);
  const [openGroup, setOpenGroup] = useState<string>('symbols');

  const masteredCount = stats.masteredLessons.length;
  const pct = Math.round((masteredCount / THEORY_LESSONS.length) * 100);
  const quickStart = THEORY_LESSONS.filter((l) => l.quickStartOrder).sort(
    (a, b) => (a.quickStartOrder ?? 9) - (b.quickStartOrder ?? 9)
  );

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <button onClick={() => navigate('/tools')} className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--text-secondary)]">
          <ArrowLeft className="w-4 h-4" />
          {t('工具箱', 'Tools')}
        </button>
        <span className="text-xs font-extrabold text-[var(--accent)]">
          {t(`乐理掌握度 ${masteredCount}/${THEORY_LESSONS.length} · ${pct}%`, `Mastery ${masteredCount}/${THEORY_LESSONS.length} · ${pct}%`)}
        </span>
      </div>

      {/* Mastery Progress + 5-Minute Recommended Starter Trail */}
      <section className="surface-card rounded-3xl p-5 space-y-4">
        <div>
          <h1 className="text-xl font-extrabold text-[var(--text-primary)]">
            {t('互动乐理百科 · 15 课可发声记忆法', 'Interactive Theory Hub · 15 Playable Lessons')}
          </h1>
          <div className="mt-2.5 h-2 w-full rounded-full bg-[var(--bg-soft)] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#FF2D55] via-amber-400 to-emerald-400 transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* 5-Minute Starter Path */}
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-600 dark:text-amber-300">
            <Sparkles className="w-3.5 h-3.5" />
            {t('5 分钟乐理入门 · 推荐学习路径', '5-Minute Theory Quickstart Path')}
          </div>
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {quickStart.map((lesson, idx) => {
              const done = stats.masteredLessons.includes(lesson.id);
              const selected = activeLesson?.id === lesson.id;
              return (
                <button
                  key={lesson.id}
                  onClick={() => {
                    setActiveLesson(lesson);
                    setOpenGroup(lesson.groupId);
                  }}
                  className={`shrink-0 px-3 py-2 rounded-2xl text-xs font-bold border flex items-center gap-1.5 transition-all ${
                    selected
                      ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                      : done
                        ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                        : 'bg-[var(--bg-soft)] border-transparent text-[var(--text-primary)]'
                  }`}
                >
                  <span className="opacity-70">{idx + 1}.</span>
                  <span>{lang === 'zh' ? lesson.titleZh.split('：')[0] : lesson.titleEn.split(':')[0]}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Interactive Lesson Reader */}
      {activeLesson && (
        <section className="surface-card rounded-3xl p-5 sm:p-6 space-y-4 border-2 border-[var(--accent)]/30">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-700 dark:text-cyan-300">
                {activeLesson.epRef}
              </span>
              <h2 className="mt-1.5 text-lg sm:text-xl font-extrabold text-[var(--text-primary)]">
                {lang === 'zh' ? activeLesson.titleZh : activeLesson.titleEn}
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
                {lang === 'zh' ? activeLesson.summaryZh : activeLesson.summaryEn}
              </p>
            </div>
            <button
              onClick={() => toggleLessonMastered(activeLesson.id)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-extrabold border ${
                stats.masteredLessons.includes(activeLesson.id)
                  ? 'bg-emerald-500 text-white border-emerald-500'
                  : 'bg-[var(--bg-soft)] text-[var(--text-primary)] border-[var(--border-subtle)]'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              {stats.masteredLessons.includes(activeLesson.id) ? t('已掌握', 'Mastered') : t('标记已掌握', 'Mark Mastered')}
            </button>
          </div>

          {/* Memory Hack Box */}
          <div className="p-3.5 rounded-2xl bg-amber-500/12 border border-amber-500/25 text-xs sm:text-sm font-bold text-amber-900 dark:text-amber-200">
            🧠 {t('秒记口诀', 'Memory Hack')}：{lang === 'zh' ? activeLesson.hackZh : activeLesson.hackEn}
          </div>

          {/* Bullet Points */}
          <ul className="space-y-1.5 text-xs sm:text-sm text-[var(--text-secondary)]">
            {(lang === 'zh' ? activeLesson.pointsZh : activeLesson.pointsEn).map((pt, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="text-[var(--accent)] font-black">•</span>
                <span>{pt}</span>
              </li>
            ))}
          </ul>

          {/* Playable Real-Audio Chord Demos */}
          <div className="space-y-2 pt-1">
            <div className="text-xs font-bold text-[var(--text-muted)]">
              {t('亲耳听对比（点击即刻发声）', 'Hear It Live (Tap to Strum)')}
            </div>
            <div className="flex flex-wrap gap-2">
              {activeLesson.demoChords.map((dc) => (
                <button
                  key={dc.label}
                  onClick={() => guitarSynth.strumChord(findChordByName(dc.chord).frets, { volume: 0.58 })}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[var(--bg-soft)] hover:bg-[var(--accent)] hover:text-white text-xs font-extrabold transition-colors"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  {dc.label}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-[var(--border-subtle)] flex justify-end">
            <Link
              to={activeLesson.relatedToolPath}
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--accent)] hover:underline"
            >
              {lang === 'zh' ? activeLesson.relatedToolLabelZh : activeLesson.relatedToolLabelEn}
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </section>
      )}

      {/* 6 Collapsible Topic Groups (15 Lessons Total) */}
      <div className="space-y-2.5">
        {THEORY_GROUPS.map((grp) => {
          const items = THEORY_LESSONS.filter((l) => l.groupId === grp.id);
          const isOpen = openGroup === grp.id;
          return (
            <div key={grp.id} className="surface-card rounded-2xl overflow-hidden">
              <button
                onClick={() => setOpenGroup(isOpen ? '' : grp.id)}
                className="w-full px-4 py-3.5 flex items-center justify-between text-left"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: grp.color }} />
                  <span className="font-extrabold text-sm text-[var(--text-primary)]">
                    {lang === 'zh' ? grp.nameZh : grp.nameEn}
                  </span>
                  <span className="text-xs font-bold text-[var(--text-muted)]">({items.length})</span>
                </div>
                <ChevronDown className={`w-4 h-4 text-[var(--text-muted)] transition-transform ${isOpen ? 'rotate-180' : ''}`} />
              </button>

              {isOpen && (
                <div className="px-4 pb-3.5 space-y-2">
                  {items.map((lesson) => {
                    const done = stats.masteredLessons.includes(lesson.id);
                    const isSel = activeLesson?.id === lesson.id;
                    return (
                      <button
                        key={lesson.id}
                        onClick={() => {
                          setActiveLesson(lesson);
                          window.scrollTo({ top: 120, behavior: 'smooth' });
                        }}
                        className={`w-full text-left p-3 rounded-xl flex items-center justify-between gap-2 text-xs font-bold border ${
                          isSel
                            ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]'
                            : 'bg-[var(--bg-soft)] border-transparent text-[var(--text-primary)]'
                        }`}
                      >
                        <span className="truncate">{lang === 'zh' ? lesson.titleZh : lesson.titleEn}</span>
                        {done && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />}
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
