import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  GraduationCap,
  Headphones,
  Play,
  Target,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useApp } from '../services/appState';
import { findChordByName } from '../data/chords';
import { ChordDiagram } from './ChordDiagram';
import { IosSegmentedControl } from './IosPrimitives';
import { LessonPracticeStage } from './LessonPracticeStage';
import { CourseIntroTheater } from './CourseIntroTheater';
import {
  CURRICULUM_LESSONS,
  CURRICULUM_TRACKS,
  findCurriculumLessonById,
  getLessonsByStage,
  getLessonsByTrack,
  getStagesByTrack,
  type CurriculumLesson,
  type CurriculumTrackId,
} from '../data/curriculum';

interface CurriculumViewProps {
  /** Optional lesson id from URL (/curriculum/:lessonId or /training?lesson=xxx) */
  initialLessonId?: string;
  /** Optional callback whenever the active lesson opens/closes so parent URL can sync */
  onLessonChange?: (lessonId: string | null) => void;
  /** When user clicks a /training?drill=... action link inside a lesson while already on /training */
  onOpenDrill?: (drillId: string) => void;
}

export const CurriculumView: React.FC<CurriculumViewProps> = ({
  initialLessonId,
  onLessonChange,
  onOpenDrill,
}) => {
  const navigate = useNavigate();
  const { lang, t, stats, toggleLessonMastered, logPractice, openCoach } = useApp();

  const initialLesson = useMemo(() => findCurriculumLessonById(initialLessonId), [initialLessonId]);
  const [trackId, setTrackId] = useState<CurriculumTrackId>(initialLesson?.trackId ?? 'acoustic');
  const [activeLessonId, setActiveLessonId] = useState<string | null>(initialLesson?.id ?? null);
  const [expandedStageId, setExpandedStageId] = useState<string>('');
  const [speaking, setSpeaking] = useState(false);
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});
  const [completionBanner, setCompletionBanner] = useState<string | null>(null);

  const masteredSet = useMemo(() => new Set(stats.masteredLessons), [stats.masteredLessons]);
  const trackLessons = useMemo(() => getLessonsByTrack(trackId), [trackId]);
  const trackStages = useMemo(() => getStagesByTrack(trackId), [trackId]);
  const activeTrack = useMemo(
    () => CURRICULUM_TRACKS.find((tr) => tr.id === trackId) || CURRICULUM_TRACKS[0],
    [trackId]
  );

  // Sync when URL lesson prop changes externally (including Browser Back clearing lessonId)
  useEffect(() => {
    if (initialLessonId) {
      const hit = findCurriculumLessonById(initialLessonId);
      if (hit) {
        setTrackId(hit.trackId);
        setActiveLessonId(hit.id);
        setExpandedStageId(hit.stageId);
      }
    } else if (initialLessonId === undefined) {
      setActiveLessonId(null);
    }
  }, [initialLessonId]);

  const activeLesson: CurriculumLesson | null = useMemo(
    () => findCurriculumLessonById(activeLessonId ?? undefined) ?? null,
    [activeLessonId]
  );

  // Determine the single recommended "next lesson" for the current track
  const nextRecommendedLesson = useMemo(() => {
    return trackLessons.find((l) => !masteredSet.has(l.id)) || trackLessons[0];
  }, [trackLessons, masteredSet]);

  // Expand only the active stage on mount / track switch — never re-open after user collapses it
  const lastExpandedTrackRef = useRef<string>('');
  useEffect(() => {
    if (lastExpandedTrackRef.current !== trackId) {
      lastExpandedTrackRef.current = trackId;
      setExpandedStageId(nextRecommendedLesson?.stageId || trackStages[0]?.id || '');
    }
  }, [trackId, trackStages, nextRecommendedLesson]);

  const stopSpeech = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        /* ignore */
      }
    }
    setSpeaking(false);
  };

  useEffect(() => {
    return () => stopSpeech();
  }, []);

  useEffect(() => {
    stopSpeech();
    setCheckedSteps({});
  }, [activeLesson?.id]);

  const toggleReadAloud = () => {
    if (!activeLesson) return;
    if (speaking) {
      stopSpeech();
      return;
    }
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const isEn = lang === 'en';
      const script = isEn
        ? [
            `Lesson ${activeLesson.lessonNumber}, ${activeLesson.shortTitleEn}.`,
            `Goal: ${activeLesson.goalEn}.`,
            `Memory cue: ${activeLesson.memoryHackEn}.`,
            ...activeLesson.steps.map((s, idx) => `Step ${idx + 1}: ${s.titleEn}. ${s.bodyEn}`),
            `Watch out: ${activeLesson.commonMistakeEn}`,
          ].join(' ')
        : [
            `第${activeLesson.lessonNumber}关，${activeLesson.shortTitleZh}。`,
            `本课目标：${activeLesson.goalZh}`,
            `记住口诀：${activeLesson.memoryHackZh}`,
            ...activeLesson.steps.map((s, idx) => `第${idx + 1}步，${s.titleZh}。${s.bodyZh}`),
            `注意避坑：${activeLesson.commonMistakeZh}`,
          ].join(' ');
      const u = new SpeechSynthesisUtterance(script);
      u.lang = isEn ? 'en-US' : 'zh-CN';
      u.rate = 1.0;
      const voices = window.speechSynthesis.getVoices();
      const matchedVoice = isEn
        ? voices.find((v) => /en[-_]?US/i.test(v.lang)) || voices.find((v) => /^en/i.test(v.lang))
        : voices.find(
            (v) =>
              /zh[-_]?CN/i.test(v.lang) &&
              /Xiaoxiao|Tingting|Yunxi|Meijia|Natural|Google/i.test(v.name)
          ) || voices.find((v) => /zh/i.test(v.lang));
      if (matchedVoice) u.voice = matchedVoice;
      u.onend = () => setSpeaking(false);
      u.onerror = () => setSpeaking(false);
      setSpeaking(true);
      window.speechSynthesis.speak(u);
    } catch {
      setSpeaking(false);
    }
  };

  const openLesson = (lesson: CurriculumLesson, preserveBanner = false) => {
    setTrackId(lesson.trackId);
    setActiveLessonId(lesson.id);
    setExpandedStageId(lesson.stageId);
    if (!preserveBanner) setCompletionBanner(null);
    onLessonChange?.(lesson.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const closeLesson = () => {
    stopSpeech();
    setActiveLessonId(null);
    onLessonChange?.(null);
  };

  const handleActionNavigate = (to: string) => {
    stopSpeech();
    if (onOpenDrill && to.startsWith('/training?drill=')) {
      const drillId = to.replace('/training?drill=', '');
      if (drillId) {
        onOpenDrill(drillId);
        return;
      }
    }
    navigate(to);
  };

  const handleCompleteAndNext = (lesson: CurriculumLesson) => {
    const alreadyDone = masteredSet.has(lesson.id);
    if (!alreadyDone) {
      toggleLessonMastered(lesson.id);
      logPractice(lesson.practiceCategory, Math.min(15, lesson.durationMin));
    }
    const list = getLessonsByTrack(lesson.trackId);
    const idx = list.findIndex((l) => l.id === lesson.id);
    const next = idx >= 0 && idx + 1 < list.length ? list[idx + 1] : null;
    if (next) {
      setCompletionBanner(
        t(
          `第 ${lesson.lessonNumber} 关已通关，已为你开启第 ${next.lessonNumber} 关`,
          `Lesson ${lesson.lessonNumber} complete — advancing to Lesson ${next.lessonNumber}`
        )
      );
      openLesson(next, true);
    } else {
      setCompletionBanner(
        t('恭喜！你已完成本路线全部关卡，可以切换进阶路线或打卡战报啦！', 'Track completed! Amazing work!')
      );
      closeLesson();
    }
  };

  const trackMasteredCount = trackLessons.filter((l) => masteredSet.has(l.id)).length;
  const trackPct = Math.round((trackMasteredCount / Math.max(1, trackLessons.length)) * 100);
  const totalMasteredCount = CURRICULUM_LESSONS.filter((l) => masteredSet.has(l.id)).length;

  // =========================================================================
  // VIEW A: IMMERSIVE GUIDED LESSON STUDIO (WHEN A LESSON IS OPEN)
  // =========================================================================
  if (activeLesson) {
    const list = getLessonsByTrack(activeLesson.trackId);
    const curIdx = list.findIndex((l) => l.id === activeLesson.id);
    const prevLesson = curIdx > 0 ? list[curIdx - 1] : null;
    const nextLesson = curIdx >= 0 && curIdx + 1 < list.length ? list[curIdx + 1] : null;
    const isMastered = masteredSet.has(activeLesson.id);
    const stageInfo = trackStages.find((s) => s.id === activeLesson.stageId);

    return (
      <div className="space-y-4 pb-6">
        {/* Top Back & Voice Read Bar */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={closeLesson}
            className="inline-flex items-center gap-1 px-3 h-9 rounded-full bg-[var(--bg-soft)] text-[13px] font-semibold text-[var(--text-primary)] active:opacity-70"
          >
            <ChevronLeft className="w-4 h-4 -ml-0.5" />
            <span>{t('全部关卡', 'All Lessons')}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleReadAloud}
              className={`inline-flex items-center gap-1.5 px-3 h-9 rounded-full text-[12.5px] font-semibold transition-colors ${
                speaking
                  ? 'bg-[var(--accent)] text-white'
                  : 'bg-[var(--bg-soft)] text-[var(--text-primary)]'
              }`}
            >
              {speaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              <span>{speaking ? t('停止朗读', 'Stop Voice') : t('语音讲解', 'Read Aloud')}</span>
            </button>
            <button
              type="button"
              onClick={() => toggleLessonMastered(activeLesson.id)}
              className={`inline-flex items-center gap-1 px-3 h-9 rounded-full text-[12.5px] font-semibold ${
                isMastered
                  ? 'bg-[#34C759]/15 text-[#248A3D] dark:text-[#4ade80]'
                  : 'bg-[var(--bg-soft)] text-[var(--text-secondary)]'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{isMastered ? t('已通关', 'Done') : t('打卡', 'Mark')}</span>
            </button>
          </div>
        </div>

        {completionBanner && (
          <div className="rounded-[14px] px-3.5 py-2.5 bg-[#34C759]/15 text-[#1f7a36] dark:text-[#4ade80] text-[13px] font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{completionBanner}</span>
          </div>
        )}

        {/* Lesson Header & Core Memory Hack (2-column on Tablet/Desktop) */}
        <section className="ios-group p-4 sm:p-5 space-y-3.5 lg:space-y-0 lg:grid lg:grid-cols-12 lg:gap-5 lg:items-center">
          <div className="lg:col-span-7 space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="px-2.5 py-0.5 rounded-full text-[11px] font-bold text-white"
                style={{ backgroundColor: stageInfo?.accentColor || 'var(--accent)' }}
              >
                {lang === 'zh'
                  ? `${stageInfo?.badgeZh || ''} · 第 ${activeLesson.lessonNumber} 关`
                  : `${stageInfo?.badgeEn || ''} · Lesson ${activeLesson.lessonNumber}`}
              </span>
              {activeLesson.epRef && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-cyan-500/12 text-cyan-700 dark:text-cyan-300">
                  {activeLesson.epRef}
                </span>
              )}
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--bg-soft)] text-[var(--text-secondary)]">
                <Clock className="w-3 h-3" />
                {activeLesson.durationMin} {t('分钟', 'min')}
              </span>
            </div>

            <div>
              <h2 className="text-[19px] sm:text-[21px] font-bold tracking-tight text-[var(--text-primary)] leading-snug">
                {lang === 'zh' ? activeLesson.titleZh : activeLesson.titleEn}
              </h2>
              <p className="text-[13.5px] text-[var(--text-secondary)] mt-1.5 leading-relaxed">
                {lang === 'zh' ? activeLesson.goalZh : activeLesson.goalEn}
              </p>
            </div>
          </div>

          {/* 佳茵秒记口诀 */}
          <div className="lg:col-span-5 rounded-[12px] p-3.5 bg-[var(--color-warn-soft)] border border-[var(--color-warn)]/20 space-y-1">
            <div className="text-[12px] font-bold text-[var(--color-warn)] flex items-center gap-1.5">
              <Bookmark className="w-3.5 h-3.5 shrink-0" />
              <span>{t('一句话秒记口诀', 'Memory Cue')}</span>
            </div>
            <p className="text-[13.5px] font-medium text-[var(--text-primary)] leading-relaxed">
              {lang === 'zh' ? activeLesson.memoryHackZh : activeLesson.memoryHackEn}
            </p>
          </div>
        </section>

        {/* Stage Opening Anime Intro Theater (方案 2: 小音老师 8 秒动漫导学片头) */}
        <CourseIntroTheater
          stageId={activeLesson.stageId}
          lang={lang}
          t={t}
          defaultOpen={false}
        />

        {/* 4-Mode Real-Audio Interactive Practice Stage + Live Anime Teacher */}
        <LessonPracticeStage lesson={activeLesson} />

        {/* All Featured Chord Diagrams (Quick Visual Reference Card) */}
        {activeLesson.featuredChords.length > 1 && (
          <section className="ios-group p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[13.5px] font-bold text-[var(--text-primary)]">
                {t('本关和弦速查卡（点击听原声）', 'Lesson Chord Reference (Tap to Hear)')}
              </span>
              <span className="text-[11.5px] text-[var(--text-muted)]">
                {t('1青 · 2紫 · 3粉 · 4金', 'Color-Coded Fingers')}
              </span>
            </div>
            <div className="flex items-start gap-2.5 overflow-x-auto no-scrollbar pb-1">
              {activeLesson.featuredChords.map((cName) => {
                const ch = findChordByName(cName);
                return (
                  <div
                    key={cName}
                    className="shrink-0 rounded-[14px] bg-[var(--bg-soft)]/75 px-2.5 py-2 flex flex-col items-center"
                  >
                    <ChordDiagram
                      name={ch.name}
                      frets={ch.frets}
                      fingers={ch.fingers}
                      barre={ch.barre}
                      voice={activeLesson.recommendedVoice}
                      size="sm"
                      showTitle
                    />
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Step-by-Step Hands-On Checklist */}
        <section className="ios-group p-4 sm:p-5 space-y-3">
          <div className="text-[14.5px] font-bold text-[var(--text-primary)]">
            {t(`跟着做 · ${activeLesson.steps.length} 步拿下这一关`, 'Step-by-Step Guide')}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {activeLesson.steps.map((st, idx) => {
              const key = `${activeLesson.id}-${idx}`;
              const done = Boolean(checkedSteps[key]);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCheckedSteps((prev) => ({ ...prev, [key]: !prev[key] }))}
                  className={`w-full text-left rounded-[14px] p-3.5 transition-colors border ${
                    done
                      ? 'bg-[#34C759]/8 border-[#34C759]/30'
                      : 'bg-[var(--bg-soft)]/70 border-transparent'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`w-6 h-6 rounded-full shrink-0 mt-0.5 text-[12px] font-extrabold inline-flex items-center justify-center ${
                        done
                          ? 'bg-[#34C759] text-white'
                          : 'bg-[var(--accent)] text-white'
                      }`}
                    >
                      {done ? '✓' : idx + 1}
                    </span>
                    <div className="min-w-0 space-y-1">
                      <div
                        className={`text-[14px] font-bold ${
                          done ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {lang === 'zh' ? st.titleZh : st.titleEn}
                      </div>
                      <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
                        {lang === 'zh' ? st.bodyZh : st.bodyEn}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {/* Common Mistake Callout */}
            <div className="rounded-[12px] p-3 bg-rose-500/8 border border-rose-500/20 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
              <div className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
                <strong className="text-rose-600 dark:text-rose-400">{t('新手避坑：', 'Watch Out: ')}</strong>
                {lang === 'zh' ? activeLesson.commonMistakeZh : activeLesson.commonMistakeEn}
              </div>
            </div>

            {/* Quantified Pass Goal */}
            <div className="rounded-[12px] p-3 bg-emerald-500/10 border border-emerald-500/25 flex items-start gap-2.5">
              <Target className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
                <strong className="text-emerald-700 dark:text-emerald-300">{t('过关标准：', 'Pass Target: ')}</strong>
                {lang === 'zh' ? activeLesson.practiceTargetZh : activeLesson.practiceTargetEn}
              </div>
            </div>
          </div>
        </section>

        {/* Matched Practice Tools / Drills / Songs + AI Coach */}
        <section className="ios-group p-4 space-y-2.5">
          <div className="text-[13.5px] font-bold text-[var(--text-primary)]">
            {t('本关直达实操工具 & 陪练', 'Hands-On Practice & Tools')}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {activeLesson.actions.map((act) => (
              <button
                key={act.to + act.labelZh}
                type="button"
                onClick={() => handleActionNavigate(act.to)}
                className="h-11 px-3.5 rounded-[12px] bg-[var(--bg-soft)] text-[var(--text-primary)] text-[13px] font-bold flex items-center justify-between gap-2 active:opacity-75"
              >
                <span className="truncate">{lang === 'zh' ? act.labelZh : act.labelEn}</span>
                <ArrowRight className="w-4 h-4 text-[var(--accent)] shrink-0" />
              </button>
            ))}
            <button
              type="button"
              onClick={() =>
                openCoach({ page: '/curriculum', detail: activeLesson.titleZh }, activeLesson.aiCoachPromptZh)
              }
              className="h-11 px-3.5 rounded-[12px] bg-[var(--accent-soft)] text-[var(--accent)] text-[13px] font-bold flex items-center justify-between gap-2 active:opacity-75"
            >
              <span className="inline-flex items-center gap-1.5 truncate">
                <Headphones className="w-4 h-4 shrink-0" />
                <span className="truncate">{t('问 AI 老师这关怎么练', 'Ask AI Coach')}</span>
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </section>

        {/* Bottom Pass & Next Bar */}
        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={() => handleCompleteAndNext(activeLesson)}
            className="w-full h-12 rounded-[14px] bg-[#34C759] text-white text-[15px] font-bold inline-flex items-center justify-center gap-2 shadow-sm active:opacity-85"
          >
            <CheckCircle2 className="w-5 h-5" />
            <span>
              {nextLesson
                ? isMastered
                  ? t(`进入下一关：第 ${nextLesson.lessonNumber} 关`, `Next: Lesson ${nextLesson.lessonNumber}`)
                  : t(`我学会了 · 进入第 ${nextLesson.lessonNumber} 关`, `Complete & Next (Lesson ${nextLesson.lessonNumber})`)
                : t('完成本路线最后一关！', 'Complete Final Lesson!')}
            </span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={!prevLesson}
              onClick={() => prevLesson && openLesson(prevLesson)}
              className="h-10 rounded-[12px] bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[13px] font-semibold text-[var(--text-primary)] inline-flex items-center justify-center gap-1 disabled:opacity-35"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>{prevLesson ? t(`上一关 (${prevLesson.lessonNumber})`, `Prev (${prevLesson.lessonNumber})`) : t('已是第 1 关', 'First')}</span>
            </button>
            <button
              type="button"
              disabled={!nextLesson}
              onClick={() => nextLesson && openLesson(nextLesson)}
              className="h-10 rounded-[12px] bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[13px] font-semibold text-[var(--text-primary)] inline-flex items-center justify-center gap-1 disabled:opacity-35"
            >
              <span>{nextLesson ? t(`跳过看第 ${nextLesson.lessonNumber} 关`, `Skip to ${nextLesson.lessonNumber}`) : t('已是最后一关', 'Last')}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW B: ZERO-TO-FLUENT STEP-BY-STEP ROADMAP (SIMPLE, CALM, GUIDED)
  // =========================================================================
  const nextStage = trackStages.find((s) => s.id === nextRecommendedLesson?.stageId);

  return (
    <div className="space-y-4">
      {/* Track Switcher: Acoustic 4-Set System vs Electric Band System */}
      <IosSegmentedControl<CurriculumTrackId>
        size="sm"
        value={trackId}
        onChange={(next) => {
          setTrackId(next);
          setCompletionBanner(null);
        }}
        options={CURRICULUM_TRACKS.map((tr) => ({
          value: tr.id,
          label: lang === 'zh' ? tr.shortLabelZh : tr.shortLabelEn,
        }))}
      />

      {completionBanner && (
        <div className="rounded-[14px] px-3.5 py-2.5 bg-[#34C759]/15 text-[#1f7a36] dark:text-[#4ade80] text-[13px] font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{completionBanner}</span>
        </div>
      )}

      {/* Single-Focus "Next Lesson" Hero Card — Apple Music Station / Fitness+ Ring Craft */}
      {nextRecommendedLesson && (
        <section
          className="rounded-[24px] p-4 sm:p-5 text-white relative overflow-hidden space-y-4"
          style={{
            background: activeTrack.gradient,
            boxShadow: '0 16px 34px -10px rgba(15, 23, 42, 0.34), inset 0 1px 0 rgba(255,255,255,0.24)',
          }}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 -right-8 w-44 h-44 rounded-full bg-white/15 blur-2xl"
          />

          <div className="relative space-y-2.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 backdrop-blur-md text-[10.5px] font-bold uppercase tracking-wider text-white/95">
              <GraduationCap className="w-3.5 h-3.5 shrink-0" />
              <span>
                {trackMasteredCount === 0
                  ? t('小音老师带练 · 零基础直接弹响', 'XIAOYIN LIVE · ZERO-BASIS')
                  : t(`小音老师推荐 · ${nextStage?.badgeZh || ''}`, `UP NEXT · ${nextStage?.badgeEn || ''}`)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3">
              <img
                src="/teacher/xiaoyin-avatar.webp"
                alt="小音老师"
                onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                className="w-14 h-14 sm:w-16 sm:h-16 rounded-full object-cover border-2 border-white/85 shadow-lg shrink-0"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <h2 className="text-[18.5px] sm:text-[21px] font-extrabold tracking-tight leading-snug">
                  {t(`第 ${nextRecommendedLesson.lessonNumber} 关：`, `Lesson ${nextRecommendedLesson.lessonNumber}: `)}
                  {lang === 'zh' ? nextRecommendedLesson.shortTitleZh : nextRecommendedLesson.shortTitleEn}
                </h2>
                <p className="text-[12px] text-white/85 leading-relaxed line-clamp-2">
                  {lang === 'zh' ? nextRecommendedLesson.goalZh : nextRecommendedLesson.goalEn}
                </p>
              </div>

              {/* Apple Fitness-Style Circular Completion Ring */}
              <div className="relative w-[64px] h-[64px] shrink-0 flex items-center justify-center">
                <svg viewBox="0 0 68 68" className="w-full h-full -rotate-90">
                  <circle cx="34" cy="34" r="28" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="5.5" />
                  <circle
                    cx="34"
                    cy="34"
                    r="28"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="5.5"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 28}
                    strokeDashoffset={2 * Math.PI * 28 * (1 - Math.max(0.04, trackPct / 100))}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                  <span className="text-[13.5px] font-black font-readout">{trackPct}%</span>
                  <span className="text-[9px] text-white/80 font-semibold mt-0.5">
                    {trackMasteredCount}/{trackLessons.length}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openLesson(nextRecommendedLesson)}
            className="relative w-full md:w-auto md:px-7 h-11 rounded-[13px] bg-white text-slate-900 text-[14.5px] font-bold inline-flex items-center justify-center gap-2 shadow-md active:scale-[0.98] transition"
          >
            <Play className="w-4 h-4 fill-current text-[var(--accent)]" />
            <span>
              {trackMasteredCount === 0
                ? t(
                    `开始第 1 关（${nextRecommendedLesson.durationMin} 分钟学会）`,
                    `Start Lesson 1 (${nextRecommendedLesson.durationMin} min)`
                  )
                : t(`继续学习第 ${nextRecommendedLesson.lessonNumber} 关`, `Continue Lesson ${nextRecommendedLesson.lessonNumber}`)}
            </span>
          </button>
        </section>
      )}

      {/* Stage Opening Anime Intro Theater on Roadmap (方案 2) */}
      {nextRecommendedLesson && (
        <CourseIntroTheater
          stageId={nextRecommendedLesson.stageId}
          lang={lang}
          t={t}
          defaultOpen={false}
          onStartPractice={() => openLesson(nextRecommendedLesson)}
        />
      )}

      {/* Calm Guided Stage Accordions — Only Active Stage Expanded by Default */}
      <div className="space-y-3">
        {trackStages.map((stage) => {
          const lessons = getLessonsByStage(stage.id);
          const doneCount = lessons.filter((l) => masteredSet.has(l.id)).length;
          const isOpen = expandedStageId === stage.id;
          const stageComplete = doneCount === lessons.length && lessons.length > 0;

          return (
            <section key={stage.id} className="ios-group overflow-hidden">
              <button
                type="button"
                onClick={() => setExpandedStageId(isOpen ? '' : stage.id)}
                className="w-full p-4 flex items-center justify-between gap-3 text-left active:bg-[var(--ios-fill)] transition-colors"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span
                      className="px-2 py-0.5 rounded-md text-[11px] font-bold text-white shrink-0"
                      style={{ backgroundColor: stageComplete ? '#34C759' : stage.accentColor }}
                    >
                      {lang === 'zh' ? stage.badgeZh : stage.badgeEn}
                    </span>
                    <h3 className="text-[15px] font-bold text-[var(--text-primary)] truncate">
                      {lang === 'zh' ? stage.titleZh : stage.titleEn}
                    </h3>
                  </div>
                  <p className="text-[12px] text-[var(--text-muted)] line-clamp-1">
                    {lang === 'zh' ? stage.summaryZh : stage.summaryEn}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-[12px] font-bold tabular-nums ${
                      stageComplete ? 'text-[#34C759]' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {doneCount}/{lessons.length}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[var(--text-muted)] transition-transform ${isOpen ? 'rotate-180' : ''}`}
                  />
                </div>
              </button>

              {isOpen && (
                <div className="border-t border-[var(--ios-separator)] grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 divide-[var(--ios-separator)]">
                  {lessons.map((lesson) => {
                    const done = masteredSet.has(lesson.id);
                    const isNext = nextRecommendedLesson?.id === lesson.id;
                    return (
                      <button
                        key={lesson.id}
                        type="button"
                        onClick={() => openLesson(lesson)}
                        className={`w-full px-4 py-3.5 flex items-center gap-3 text-left transition-colors active:bg-[var(--ios-fill)] md:border-b md:odd:border-r md:border-[var(--ios-separator)] ${
                          isNext ? 'bg-[var(--accent-soft)]/45' : ''
                        }`}
                      >
                        {/* Lesson Step Circle */}
                        <span
                          className={`w-8 h-8 rounded-full shrink-0 text-[13px] font-extrabold inline-flex items-center justify-center ${
                            done
                              ? 'bg-[#34C759] text-white'
                              : isNext
                                ? 'bg-[var(--accent)] text-white shadow-xs'
                                : 'bg-[var(--bg-soft)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {done ? '✓' : lesson.lessonNumber}
                        </span>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`text-[14.5px] font-semibold truncate ${
                                done ? 'text-[var(--text-secondary)]' : 'text-[var(--text-primary)]'
                              }`}
                            >
                              {lang === 'zh' ? lesson.shortTitleZh : lesson.shortTitleEn}
                            </span>
                            {isNext && (
                              <span className="px-1.5 py-0.5 rounded-md bg-[var(--accent)] text-white text-[10px] font-bold shrink-0">
                                {t('推荐', 'NEXT')}
                              </span>
                            )}
                          </div>
                          <div className="text-[12px] text-[var(--text-muted)] truncate mt-0.5">
                            {lang === 'zh' ? lesson.badgeTagZh : lesson.badgeTagEn}
                            {` · ${lesson.durationMin}${t('分钟', 'm')}`}
                          </div>
                        </div>

                        <ChevronRight className="w-4 h-4 text-[var(--ios-chevron)] shrink-0" />
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Overall Summary Footnote */}
      <div className="ios-group px-4 py-3 flex items-center justify-between gap-2 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-1.5">
          <BookOpen className="w-4 h-4 text-[var(--accent)] shrink-0" />
          <span>
            {t(
              `佳茵原创系统教研 · 共 ${CURRICULUM_LESSONS.length} 关已通关 ${totalMasteredCount} 关`,
              `Jiayin ${CURRICULUM_LESSONS.length}-Lesson System · ${totalMasteredCount} Done`
            )}
          </span>
        </span>
        <span className="text-[11.5px] font-semibold text-[var(--text-muted)] shrink-0">
          {t('离线真琴', 'Offline Synth')}
        </span>
      </div>
    </div>
  );
};
