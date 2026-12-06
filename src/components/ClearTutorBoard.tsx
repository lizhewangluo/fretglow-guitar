import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  Bookmark,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Clapperboard,
  Eye,
  HelpCircle,
  Lightbulb,
  ListChecks,
  Loader2,
  Scale,
  Sparkles,
  Target,
  Volume2,
} from 'lucide-react';
import { ALL_CHORDS } from '../data/chords';
import { guitarSynth } from '../audio/guitarSynth';
import { ChordDiagram } from './ChordDiagram';
import { InteractiveTheaterFrame } from './InteractiveTheaterFrame';
import type { BoardLesson, VisualDiagramSpec } from '../types/boardLesson';

interface ClearTutorBoardProps {
  lesson: BoardLesson;
  onAskSimpler?: () => void;
  onRegenerate?: () => void;
  busy?: boolean;
}

const BAR_COLORS: Record<string, { bar: string; badge: string }> = {
  blue: { bar: 'from-[#007AFF] to-[#38BDF8]', badge: 'bg-[#007AFF]/12 text-[#007AFF]' },
  orange: { bar: 'from-[#FF9500] to-[#FF6B00]', badge: 'bg-[#FF9500]/14 text-[#C96B00] dark:text-[#FBBF24]' },
  green: { bar: 'from-[#34C759] to-[#10B981]', badge: 'bg-[#34C759]/14 text-[#15803D] dark:text-[#34D399]' },
  purple: { bar: 'from-[#AF52DE] to-[#6366F1]', badge: 'bg-[#AF52DE]/14 text-[#7E22CE] dark:text-[#C084FC]' },
  red: { bar: 'from-[#FF3B30] to-[#F43F5E]', badge: 'bg-[#FF3B30]/14 text-[#DC2626] dark:text-[#FB7185]' },
};

const FLOW_TONES: Record<string, string> = {
  blue: 'bg-[#007AFF]/10 border-[#007AFF]/25 text-[#007AFF]',
  orange: 'bg-[#FF9500]/10 border-[#FF9500]/25 text-[#D97706] dark:text-[#FBBF24]',
  green: 'bg-[#34C759]/12 border-[#34C759]/25 text-[#15803D] dark:text-[#34D399]',
  purple: 'bg-[#AF52DE]/10 border-[#AF52DE]/25 text-[#7E22CE] dark:text-[#C084FC]',
};

const VisualDiagramCard: React.FC<{ visual: VisualDiagramSpec }> = ({ visual }) => {
  if (visual.kind === 'bar_model') {
    const maxVal = Math.max(...visual.bars.map((b) => Math.max(0.01, b.value)), 1);
    return (
      <div className="rounded-[16px] bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-4 space-y-3">
        <div className="text-[13px] font-bold text-[var(--text-primary)] flex items-center gap-1.5">
          <span>📊</span>
          <span>{visual.caption}</span>
        </div>
        <div className="space-y-2.5">
          {visual.bars.map((bar, idx) => {
            const pct = Math.max(18, Math.min(100, Math.round((bar.value / maxVal) * 100)));
            const palette = BAR_COLORS[bar.color || 'blue'] || BAR_COLORS.blue;
            return (
              <div key={`${bar.label}-${idx}`} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="font-bold text-[var(--text-primary)]">{bar.label}</span>
                  <div className="flex items-center gap-1.5">
                    {bar.note && (
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${palette.badge}`}>
                        {bar.note}
                      </span>
                    )}
                    <span className="font-mono font-bold text-[var(--text-primary)]">{bar.display}</span>
                  </div>
                </div>
                <div className="h-7 rounded-[10px] bg-[var(--bg-card)] border border-[var(--border-subtle)] overflow-hidden p-1">
                  <div
                    className={`h-full rounded-[7px] bg-gradient-to-r ${palette.bar} transition-all duration-500 flex items-center justify-end pr-2`}
                    style={{ width: `${pct}%` }}
                  >
                    <span className="text-[11px] font-bold text-white drop-shadow-sm truncate">{bar.display}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        {visual.footerNote && (
          <div className="pt-1 border-t border-[var(--border-subtle)] text-[12.5px] font-semibold text-[var(--text-secondary)] text-right">
            {visual.footerNote}
          </div>
        )}
      </div>
    );
  }

  if (visual.kind === 'balance') {
    return (
      <div className="rounded-[16px] bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-4 space-y-3">
        <div className="text-[13px] font-bold text-[var(--text-primary)] flex items-center gap-1.5">
          <Scale className="w-4 h-4 text-[#007AFF]" />
          <span>{visual.caption}</span>
        </div>
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <div className="rounded-[12px] bg-[var(--bg-card)] border-2 border-[#007AFF]/35 p-3 text-center">
            <div className="text-[11px] font-semibold text-[#007AFF] mb-1">天平左盘</div>
            <div className="text-[14px] font-bold text-[var(--text-primary)] break-words">{visual.leftText}</div>
          </div>
          <div className="w-9 h-9 rounded-full bg-[#007AFF] text-white font-black text-[18px] flex items-center justify-center shadow-sm">
            =
          </div>
          <div className="rounded-[12px] bg-[var(--bg-card)] border-2 border-[#FF9500]/40 p-3 text-center">
            <div className="text-[11px] font-semibold text-[#FF9500] mb-1">天平右盘</div>
            <div className="text-[14px] font-bold text-[var(--text-primary)] break-words">{visual.rightText}</div>
          </div>
        </div>
        <div className="flex flex-col items-center gap-2">
          <div className="px-3 py-1.5 rounded-full bg-[#FF9500]/14 text-[#C96B00] dark:text-[#FBBF24] text-[12.5px] font-bold">
            👇 {visual.actionHint}
          </div>
          {visual.resultText && (
            <div className="w-full rounded-[12px] bg-[#34C759]/12 border border-[#34C759]/30 px-3.5 py-2 text-center text-[14px] font-bold text-[#15803D] dark:text-[#34D399]">
              {visual.resultText}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (visual.kind === 'geometry') {
    return (
      <div className="rounded-[16px] bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-4 space-y-2.5">
        <div className="text-[13px] font-bold text-[var(--text-primary)] flex items-center gap-1.5">
          <span>📐</span>
          <span>{visual.caption}</span>
        </div>
        <div className="rounded-[14px] bg-[var(--bg-card)] border border-[var(--border-subtle)] p-3 flex justify-center">
          {visual.shape === 'rect' ? (
            <svg viewBox="0 0 360 175" className="w-full max-w-[340px] h-auto">
              <rect
                x="76"
                y="38"
                width="208"
                height="98"
                rx="6"
                fill="rgba(0,122,255,0.12)"
                stroke="#007AFF"
                strokeWidth="3"
              />
              <text x="180" y="25" textAnchor="middle" fill="#007AFF" fontSize="14" fontWeight="700">
                {visual.aLabel}
              </text>
              <text x="296" y="92" textAnchor="start" fill="#FF9500" fontSize="14" fontWeight="700">
                {visual.bLabel}
              </text>
              <text x="180" y="94" textAnchor="middle" fill="currentColor" fontSize="13" fontWeight="700" opacity="0.85">
                面积 = 长 × 宽
              </text>
            </svg>
          ) : (
            <svg viewBox="0 0 360 190" className="w-full max-w-[340px] h-auto">
              <polygon
                points="74,152 286,152 74,34"
                fill="rgba(0,122,255,0.12)"
                stroke="#007AFF"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <polyline points="74,134 92,134 92,152" fill="none" stroke="#007AFF" strokeWidth="2.5" />
              {visual.hLabel && (
                <>
                  <line
                    x1="74"
                    y1="152"
                    x2="136"
                    y2="68"
                    stroke="#FA2D48"
                    strokeWidth="2.5"
                    strokeDasharray="6 4"
                  />
                  <text x="122" y="122" fill="#FA2D48" fontSize="13" fontWeight="700">
                    {visual.hLabel}
                  </text>
                </>
              )}
              <text x="58" y="98" textAnchor="end" fill="#007AFF" fontSize="13.5" fontWeight="700">
                {visual.aLabel}
              </text>
              <text x="180" y="176" textAnchor="middle" fill="#FF9500" fontSize="13.5" fontWeight="700">
                {visual.bLabel}
              </text>
              {visual.cLabel && (
                <text x="206" y="80" textAnchor="start" fill="#34C759" fontSize="13.5" fontWeight="700">
                  {visual.cLabel}
                </text>
              )}
            </svg>
          )}
        </div>
        {visual.highlightFormula && (
          <div className="rounded-[12px] bg-[#007AFF]/10 border border-[#007AFF]/20 px-3 py-2 text-center text-[14px] font-bold text-[#007AFF]">
            {visual.highlightFormula}
          </div>
        )}
      </div>
    );
  }

  if (visual.kind === 'guitar_chords') {
    const resolved = visual.chords.map((c) => {
      const normalized = c.name.replace(/和弦|大调|小调/g, '').trim();
      const match =
        ALL_CHORDS.find((ch) => ch.name.toLowerCase() === normalized.toLowerCase()) ||
        ALL_CHORDS.find((ch) => ch.name.toLowerCase().startsWith(normalized.toLowerCase()));
      return { raw: c, match };
    });

    return (
      <div className="rounded-[16px] bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-4 space-y-3">
        <div className="text-[13px] font-bold text-[var(--text-primary)] flex items-center gap-1.5">
          <span>🎸</span>
          <span>{visual.caption}（点和弦听真琴原声）</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {resolved.map(({ raw, match }, idx) => (
            <div
              key={`${raw.name}-${idx}`}
              className="rounded-[14px] bg-[var(--bg-card)] border border-[var(--border-subtle)] p-2.5 flex flex-col items-center gap-1.5 text-center"
            >
              {match ? (
                <>
                  <ChordDiagram
                    name={match.name}
                    frets={match.frets}
                    fingers={match.fingers}
                    barre={match.barre}
                    size="sm"
                    interactive
                    showTitle
                  />
                  <button
                    type="button"
                    onClick={() => {
                      guitarSynth.unlock();
                      guitarSynth.strumChord(match.frets, { volume: 0.78 });
                    }}
                    className="px-2.5 py-1 rounded-full bg-[#007AFF]/12 text-[#007AFF] text-[11px] font-bold inline-flex items-center gap-1 active:scale-95"
                  >
                    <Volume2 className="w-3 h-3" /> 听 {match.name}
                  </button>
                </>
              ) : (
                <div className="py-5 text-[18px] font-black text-[#007AFF]">{raw.name}</div>
              )}
              {raw.tip && <p className="text-[11.5px] text-[var(--text-secondary)] leading-snug">{raw.tip}</p>}
            </div>
          ))}
        </div>
        {visual.practiceTip && (
          <div className="rounded-[12px] bg-[#34C759]/10 px-3 py-2 text-[12.5px] font-semibold text-[#15803D] dark:text-[#34D399]">
            🎯 练习要点：{visual.practiceTip}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-[16px] bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-4 space-y-2.5">
      <div className="text-[13px] font-bold text-[var(--text-primary)] flex items-center gap-1.5">
        <span>🗺️</span>
        <span>{visual.caption}</span>
      </div>
      <div className="space-y-1.5">
        {visual.nodes.map((node, idx) => (
          <React.Fragment key={`${node.badge}-${idx}`}>
            <div
              className={`rounded-[12px] border px-3.5 py-2.5 flex items-center gap-2.5 ${
                FLOW_TONES[node.tone || 'blue'] || FLOW_TONES.blue
              }`}
            >
              <span className="px-2 py-0.5 rounded-full bg-white/80 dark:bg-black/25 text-[11px] font-bold shrink-0">
                {node.badge}
              </span>
              <span className="text-[13.5px] font-semibold text-[var(--text-primary)] leading-snug">{node.text}</span>
            </div>
            {idx < visual.nodes.length - 1 && (
              <div className="flex justify-center text-[var(--text-muted)]">
                <ArrowDown className="w-4 h-4" />
              </div>
            )}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
};

export const ClearTutorBoard: React.FC<ClearTutorBoardProps> = ({
  lesson,
  onAskSimpler,
  onRegenerate,
  busy = false,
}) => {
  const hasTheater = Boolean(lesson.htmlCode && lesson.htmlCode.length > 200);
  const hasGuide = Boolean(lesson.tutorGuide && lesson.tutorGuide.steps && lesson.tutorGuide.steps.length > 0);

  const [viewMode, setViewMode] = useState<'whiteboard' | 'theater'>(hasGuide ? 'whiteboard' : 'theater');
  const [stepByStep, setStepByStep] = useState(false);
  const [revealedCount, setRevealedCount] = useState(1);
  const [showHint, setShowHint] = useState(false);
  const [showAnswer, setShowAnswer] = useState(false);

  useEffect(() => {
    setViewMode(hasGuide ? 'whiteboard' : 'theater');
    setStepByStep(false);
    setRevealedCount(1);
    setShowHint(false);
    setShowAnswer(false);
  }, [lesson.id, lesson.title, hasGuide]);

  if (!hasGuide || viewMode === 'theater') {
    return (
      <div className="space-y-3">
        {hasGuide && hasTheater && (
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex p-1 rounded-full bg-[var(--bg-muted)] border border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => setViewMode('whiteboard')}
                className="px-3.5 py-1.5 rounded-full text-[12.5px] font-bold text-[var(--text-secondary)] inline-flex items-center gap-1"
              >
                <BookOpen className="w-3.5 h-3.5" /> 清晰分步板书
              </button>
              <button
                type="button"
                onClick={() => setViewMode('theater')}
                className="px-3.5 py-1.5 rounded-full bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm text-[12.5px] font-bold inline-flex items-center gap-1"
              >
                <Clapperboard className="w-3.5 h-3.5 text-[#FA2D48]" /> 动手互动动画
              </button>
            </div>
          </div>
        )}
        <InteractiveTheaterFrame lesson={lesson} onRegenerate={onRegenerate} regenerating={busy} />
      </div>
    );
  }

  const guide = lesson.tutorGuide!;
  const visibleSteps = stepByStep ? guide.steps.slice(0, revealedCount) : guide.steps;
  const hasMoreSteps = stepByStep && revealedCount < guide.steps.length;

  return (
    <div className="space-y-3.5">
      {/* Top Toolbar */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="px-2.5 py-1 rounded-full bg-[#007AFF] text-white text-[11.5px] font-bold shrink-0">
              {lesson.subject}
            </span>
            {lesson.simplerVersion && (
              <span className="px-2.5 py-1 rounded-full bg-[#34C759]/15 text-[#15803D] dark:text-[#34D399] text-[11.5px] font-bold shrink-0">
                🧒 超级通俗版
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {hasTheater && (
              <button
                type="button"
                onClick={() => setViewMode('theater')}
                className="h-8 px-3 rounded-full bg-[#FA2D48]/12 text-[#FA2D48] text-[12px] font-bold inline-flex items-center gap-1 active:scale-95"
              >
                <Clapperboard className="w-3.5 h-3.5" /> 看互动动画
              </button>
            )}
            {onAskSimpler && (
              <button
                type="button"
                disabled={busy}
                onClick={onAskSimpler}
                className="h-8 px-3 rounded-full bg-[#FF9500]/14 text-[#C96B00] dark:text-[#FBBF24] text-[12px] font-bold inline-flex items-center gap-1 active:scale-95 disabled:opacity-50"
              >
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>{busy ? '重新讲题中…' : '🧒 讲得再简单点'}</span>
              </button>
            )}
          </div>
        </div>
        <h2 className="text-[18px] sm:text-[20px] font-bold leading-snug text-[var(--text-primary)]">
          {lesson.title}
        </h2>
      </div>

      {/* SECTION 1: 审题划重点 */}
      <section className="ios-group p-4 space-y-3">
        <div className="text-[12.5px] font-bold text-[#007AFF] flex items-center gap-1.5">
          <Target className="w-4 h-4" />
          <span>一、先把题看懂（划出已知条件）</span>
        </div>

        <p className="text-[15px] leading-relaxed font-semibold text-[var(--text-primary)] bg-[var(--bg-muted)] rounded-[14px] px-3.5 py-3">
          {lesson.problemStatement}
        </p>

        {guide.givenItems.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {guide.givenItems.map((item, i) => (
              <div
                key={`${item.label}-${i}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#007AFF]/10 border border-[#007AFF]/20 text-[13px]"
              >
                <span className="text-[var(--text-secondary)] font-medium">{item.label}：</span>
                <span className="font-bold text-[#007AFF]">{item.value}</span>
              </div>
            ))}
          </div>
        )}

        <div className="rounded-[12px] bg-[#34C759]/10 border border-[#34C759]/25 px-3.5 py-2 text-[13.5px] font-bold text-[#15803D] dark:text-[#34D399]">
          🎯 这道题要我们求：{guide.targetGoal}
        </div>
      </section>

      {/* SECTION 2: 大白话思路 + 零重叠图解 */}
      <section className="ios-group p-4 space-y-3">
        <div className="text-[12.5px] font-bold text-[#D97706] dark:text-[#FBBF24] flex items-center gap-1.5">
          <Lightbulb className="w-4 h-4 text-[#FF9500]" />
          <span>二、老师一句话大白话讲透思路</span>
        </div>

        <div className="rounded-[14px] bg-[#FF9500]/10 border border-[#FF9500]/25 px-4 py-3 text-[15px] leading-relaxed font-semibold text-[var(--text-primary)]">
          💬 {guide.metaphor}
        </div>

        {guide.visual && <VisualDiagramCard visual={guide.visual} />}
      </section>

      {/* SECTION 3: 1-2-3-4 步白纸黑字板书 */}
      <section className="ios-group p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="text-[12.5px] font-bold text-[#007AFF] flex items-center gap-1.5">
            <ListChecks className="w-4 h-4" />
            <span>三、像黑板板书一样一步步算（共 {guide.steps.length} 步）</span>
          </div>
          <button
            type="button"
            onClick={() => {
              const next = !stepByStep;
              setStepByStep(next);
              if (next) setRevealedCount(1);
            }}
            className="px-3 py-1 rounded-full bg-[var(--bg-muted)] text-[var(--text-secondary)] text-[11.5px] font-semibold active:opacity-70"
          >
            {stepByStep ? '📖 全部展开看' : '👆 改成一步步带娃讲'}
          </button>
        </div>

        <div className="space-y-3">
          {visibleSteps.map((step, idx) => (
            <div
              key={step.stepNo || idx}
              className="rounded-[16px] bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-3.5 sm:p-4 space-y-2"
            >
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[#007AFF] text-white text-[13px] font-black flex items-center justify-center shrink-0">
                  {idx + 1}
                </span>
                <h3 className="text-[15px] font-bold text-[var(--text-primary)]">{step.title}</h3>
              </div>

              {step.formula && (
                <div className="rounded-[12px] bg-[var(--bg-card)] border-l-4 border-[#007AFF] px-3.5 py-2.5 font-mono text-[16px] sm:text-[17px] font-extrabold text-[var(--text-primary)] tracking-tight overflow-x-auto">
                  {step.formula}
                </div>
              )}

              <p className="text-[14.5px] leading-relaxed text-[var(--text-primary)]">{step.plainExplain}</p>

              {step.why && (
                <div className="text-[12.5px] leading-snug text-[#0284C7] dark:text-[#38BDF8] bg-[#007AFF]/8 rounded-[10px] px-3 py-1.5 font-medium">
                  💡 为什么这样算：{step.why}
                </div>
              )}
            </div>
          ))}
        </div>

        {hasMoreSteps && (
          <button
            type="button"
            onClick={() => setRevealedCount((c) => Math.min(guide.steps.length, c + 1))}
            className="w-full py-3 rounded-full bg-[#007AFF] text-white text-[14.5px] font-bold inline-flex items-center justify-center gap-1 shadow-sm active:scale-[0.98]"
          >
            <span>👉 看下一步（第 {revealedCount + 1} 步）</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </section>

      {/* SECTION 4: 最终结论 + 当场验算 + 避坑红灯 + 口诀 */}
      {(!stepByStep || !hasMoreSteps) && (
        <section className="ios-group p-4 space-y-2.5">
          <div className="rounded-[14px] bg-[#34C759]/12 border border-[#34C759]/30 p-3.5 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#15803D] dark:text-[#34D399]">
              <CheckCircle2 className="w-4 h-4" />
              <span>最终答案</span>
            </div>
            <div className="text-[17px] font-black text-[var(--text-primary)]">{lesson.finalAnswer}</div>
            {guide.verifyCheck && (
              <div className="text-[13px] leading-relaxed text-[#15803D] dark:text-[#34D399] pt-1 border-t border-[#34C759]/20">
                ✅ 验算核对：{guide.verifyCheck}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {guide.commonPitfall && (
              <div className="rounded-[12px] bg-[#FF3B30]/8 border border-[#FF3B30]/20 px-3.5 py-2.5 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-[#FF3B30] shrink-0 mt-0.5" />
                <div className="text-[13px] leading-snug text-[var(--text-primary)]">
                  <span className="font-bold text-[#DC2626] dark:text-[#FB7185]">避坑提醒：</span>
                  {guide.commonPitfall}
                </div>
              </div>
            )}

            {lesson.memoryTip && (
              <div className="rounded-[12px] bg-[#007AFF]/8 border border-[#007AFF]/20 px-3.5 py-2.5 flex items-start gap-2">
                <Bookmark className="w-4 h-4 text-[#007AFF] shrink-0 mt-0.5" />
                <div className="text-[13px] leading-snug text-[var(--text-primary)]">
                  <span className="font-bold text-[#007AFF]">秒记口诀：</span>
                  {lesson.memoryTip}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* SECTION 5: 举一反三互动小测 */}
      {lesson.quickCheck && (
        <section className="ios-group p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[var(--text-primary)]">
              <HelpCircle className="w-4 h-4 text-[#007AFF]" />
              <span>举一反三 · 让孩子自己试试</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {!showAnswer && lesson.quickCheck.hint && (
                <button
                  type="button"
                  onClick={() => setShowHint((v) => !v)}
                  className="h-7 px-2.5 rounded-full bg-[var(--bg-muted)] text-[var(--text-secondary)] text-[11.5px] font-semibold"
                >
                  {showHint ? '收起提示' : '看提示'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowAnswer((v) => !v)}
                className="h-7 px-3 rounded-full bg-[#007AFF]/12 text-[#007AFF] text-[11.5px] font-bold inline-flex items-center gap-1"
              >
                <Eye className="w-3.5 h-3.5" />
                {showAnswer ? '盖上答案' : '掀开答案'}
              </button>
            </div>
          </div>

          <p className="text-[14.5px] leading-relaxed font-semibold text-[var(--text-primary)]">
            {lesson.quickCheck.question}
          </p>

          {showHint && !showAnswer && lesson.quickCheck.hint && (
            <div className="rounded-[10px] bg-[#FF9500]/10 px-3 py-2 text-[13px] text-[#C96B00] dark:text-[#FBBF24]">
              💡 提示：{lesson.quickCheck.hint}
            </div>
          )}

          {showAnswer && (
            <div className="rounded-[12px] bg-[#34C759]/12 border border-[#34C759]/25 px-3.5 py-2.5 text-[13.5px] font-bold text-[#15803D] dark:text-[#34D399]">
              ✅ 参考答案：{lesson.quickCheck.answer}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
