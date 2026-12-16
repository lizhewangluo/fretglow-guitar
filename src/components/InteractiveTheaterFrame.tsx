import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  Lightbulb,
  CheckCircle2,
  Bookmark,
  HelpCircle,
  Eye,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { guitarSynth } from '../audio/guitarSynth';
import type { BoardLesson } from '../types/boardLesson';
import { registerBackInterceptor } from '../utils/navHistory';

interface InteractiveTheaterFrameProps {
  lesson: BoardLesson;
  onRegenerate?: () => void;
  regenerating?: boolean;
}

function buildEmergencyFallbackHtml(lesson: BoardLesson): string {
  const safeTitle = (lesson.title || '互动微剧场').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const safeInsight = (lesson.keyInsight || lesson.problemStatement || '').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const safeAnswer = (lesson.finalAnswer || '').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<style>body{margin:0;height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;background:#0D1526;color:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC',sans-serif;text-align:center;}
h2{margin:0;font-size:20px;color:#7DD3FC;}p{margin:0;font-size:15px;line-height:1.6;max-width:460px;color:#E2E8F0;}.ans{padding:10px 18px;border-radius:12px;background:rgba(52,211,153,0.16);border:1px solid rgba(52,211,153,0.45);color:#6EE7B7;font-weight:700;}</style>
</head><body><h2>${safeTitle}</h2><p>${safeInsight}</p><div class="ans">${safeAnswer}</div></body></html>`;
}

export const InteractiveTheaterFrame: React.FC<InteractiveTheaterFrameProps> = ({
  lesson,
  onRegenerate,
  regenerating = false,
}) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [showAnswer, setShowAnswer] = useState(false);

  const theaterHtml = useMemo(
    () => (lesson.htmlCode && lesson.htmlCode.length > 100 ? lesson.htmlCode : buildEmergencyFallbackHtml(lesson)),
    [lesson]
  );

  // Stop any residual speech synthesis and reset quiz state when switching lessons
  useEffect(() => {
    setShowHint(false);
    setShowAnswer(false);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        /* ignore */
      }
    }
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          /* ignore */
        }
      }
    };
  }, [lesson.id, lesson.title]);

  // Lock body scroll and bind Escape key + edge-swipe back while fullscreen
  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    const unregisterBack = registerBackInterceptor({
      labelZh: '退出全屏',
      labelEn: 'Exit Fullscreen',
      onBack: () => setIsFullscreen(false),
    });
    return () => {
      unregisterBack();
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen]);

  // Bridge sandboxed iframe audio messages to real FretGlow acoustic guitar synth
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!iframeRef.current || event.source !== iframeRef.current.contentWindow) return;
      const data = event.data as { type?: string; notes?: unknown; midi?: unknown } | null;
      if (!data || typeof data !== 'object') return;

      if (data.type === 'fretglow:playChord' && Array.isArray(data.notes)) {
        const cleanNotes = data.notes
          .filter((n): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 36 && n <= 88)
          .slice(0, 8);
        if (cleanNotes.length > 0) {
          guitarSynth.unlock();
          cleanNotes.forEach((midi, idx) => {
            guitarSynth.playNote(midi, { delaySec: idx * 0.045, volume: 0.72 });
          });
        }
      } else if (
        data.type === 'fretglow:playNote' &&
        typeof data.midi === 'number' &&
        Number.isFinite(data.midi) &&
        data.midi >= 36 &&
        data.midi <= 88
      ) {
        guitarSynth.unlock();
        guitarSynth.playNote(data.midi, { volume: 0.78 });
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  return (
    <div className="space-y-3">
      {/* Main Cinema Stage Shell — toggles fullscreen purely via CSS so animation & slider state never resets! */}
      <div
        className={
          isFullscreen
            ? 'fixed inset-0 z-[100] bg-[#0B1220] flex flex-col'
            : 'rounded-[20px] overflow-hidden border border-[var(--border-subtle)] bg-[#0D1526] shadow-[0_12px_36px_rgba(15,23,42,0.14)] flex flex-col'
        }
      >
        {/* Sleek Top Theater Chrome Bar (outside iframe so it NEVER blocks iframe dots or canvas!) */}
        <div
          className={`flex items-center justify-between gap-2 px-3.5 py-2 border-b border-white/10 bg-[#0A101D] text-white/90 shrink-0 ${
            isFullscreen ? 'pt-[max(0.65rem,env(safe-area-inset-top))]' : ''
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-[#34D399] shrink-0" />
            <span className="text-[12px] font-semibold text-white/85 truncate">
              {lesson.subject} · {lesson.title}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setReloadNonce((n) => n + 1)}
              title="重置剧场动画"
              className="h-7 px-2.5 rounded-full bg-white/10 hover:bg-white/15 text-white/85 text-[11.5px] font-medium inline-flex items-center gap-1 active:opacity-75"
            >
              <RotateCcw className="w-3 h-3" />
              <span className="hidden sm:inline">重来</span>
            </button>

            {onRegenerate && (
              <button
                type="button"
                onClick={onRegenerate}
                disabled={regenerating}
                className="h-7 px-2.5 rounded-full bg-[#FA2D48]/20 hover:bg-[#FA2D48]/30 text-[#FF8598] text-[11.5px] font-semibold inline-flex items-center gap-1 active:opacity-75 disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${regenerating ? 'animate-spin' : ''}`} />
                <span>{regenerating ? '导演中…' : '换一版导演'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsFullscreen((v) => !v)}
              aria-label={isFullscreen ? '退出全屏' : '全屏观看'}
              className="h-7 px-2.5 rounded-full bg-white/12 hover:bg-white/20 text-white text-[11.5px] font-semibold inline-flex items-center gap-1 active:opacity-75"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span>{isFullscreen ? '退出全屏' : '全屏'}</span>
            </button>
          </div>
        </div>

        {/* Sandboxed 60fps Living Interactive Theater Iframe */}
        <div className={isFullscreen ? 'flex-1 min-h-0 w-full' : 'w-full h-[500px] sm:h-[550px]'}>
          <iframe
            key={`${lesson.id || lesson.title}-${reloadNonce}`}
            ref={iframeRef}
            title={lesson.title}
            sandbox="allow-scripts"
            srcDoc={theaterHtml}
            className="w-full h-full border-0 block bg-transparent"
          />
        </div>
      </div>

      {/* Clean Minimal Pedagogy Strip: 破题第一反应 + 结论 + 口诀 */}
      <div className="ios-group p-3.5 sm:p-4 space-y-2.5">
        {lesson.keyInsight && (
          <div className="flex items-start gap-2.5 rounded-[12px] bg-[#FF9500]/10 border border-[#FF9500]/20 px-3 py-2.5">
            <Lightbulb className="w-4 h-4 text-[#FF9500] shrink-0 mt-0.5" />
            <div className="text-[13px] leading-snug text-[var(--text-primary)]">
              <span className="font-bold text-[#D97706] dark:text-[#FBBF24] mr-1">破题第一反应：</span>
              {lesson.keyInsight}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {lesson.finalAnswer && (
            <div className="flex items-start gap-2 rounded-[12px] bg-[#34C759]/10 border border-[#34C759]/20 px-3 py-2">
              <CheckCircle2 className="w-4 h-4 text-[#34C759] shrink-0 mt-0.5" />
              <div className="text-[12.5px] leading-snug text-[var(--text-primary)]">
                <span className="font-bold text-[#059669] dark:text-[#34D399] mr-1">结论：</span>
                {lesson.finalAnswer}
              </div>
            </div>
          )}

          {lesson.memoryTip && (
            <div className="flex items-start gap-2 rounded-[12px] bg-[#007AFF]/8 border border-[#007AFF]/18 px-3 py-2">
              <Bookmark className="w-4 h-4 text-[#007AFF] shrink-0 mt-0.5" />
              <div className="text-[12.5px] leading-snug text-[var(--text-primary)]">
                <span className="font-bold text-[#0284C7] dark:text-[#38BDF8] mr-1">秒记：</span>
                {lesson.memoryTip}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Interactive "先猜再掀纸片" Quick Check Card */}
      {lesson.quickCheck && (
        <div className="ios-group p-3.5 sm:p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[var(--text-primary)] whitespace-nowrap">
              <HelpCircle className="w-4 h-4 text-[var(--accent)] shrink-0" />
              <span>举一反三 · 猜一猜</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {!showAnswer && lesson.quickCheck.hint && (
                <button
                  type="button"
                  onClick={() => setShowHint((v) => !v)}
                  className="h-7 px-2.5 rounded-full bg-[var(--bg-muted)] text-[var(--text-secondary)] text-[11.5px] font-semibold whitespace-nowrap active:opacity-75"
                >
                  {showHint ? '收起提示' : '看提示'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowAnswer((v) => !v)}
                className="h-7 px-3 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11.5px] font-semibold inline-flex items-center gap-1 whitespace-nowrap active:opacity-75"
              >
                <Eye className="w-3.5 h-3.5" />
                {showAnswer ? '盖上答案' : '掀开答案'}
              </button>
            </div>
          </div>

          <p className="text-[13.5px] leading-relaxed text-[var(--text-primary)] font-medium">
            {lesson.quickCheck.question}
          </p>

          {showHint && !showAnswer && lesson.quickCheck.hint && (
            <div className="rounded-[10px] bg-[#FF9500]/10 px-3 py-2 text-[12.5px] text-[#D97706] dark:text-[#FBBF24]">
              💡 提示：{lesson.quickCheck.hint}
            </div>
          )}

          {showAnswer && (
            <div className="rounded-[10px] bg-[#34C759]/12 border border-[#34C759]/25 px-3 py-2 text-[13px] font-semibold text-[#059669] dark:text-[#34D399]">
              ✓ {lesson.quickCheck.answer}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
